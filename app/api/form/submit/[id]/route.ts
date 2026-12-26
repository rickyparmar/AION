import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { InstanceRunner } from '@/lib/workflow/instance-runner';

interface RawNode {
    id: string;
    config?: Record<string, unknown>;
    data?: { config?: Record<string, unknown> };
}

function findFormTriggerNode(instance: Record<string, unknown>): RawNode | null {
    const overrides = (instance.config_overrides || {}) as Record<string, unknown>;
    let candidateNodes: RawNode[] = [];

    const workflowNodesOverride = overrides['workflow_nodes'] ?? overrides[`${instance.id}.workflow_nodes`];
    if (workflowNodesOverride) {
        try {
            const parsed = typeof workflowNodesOverride === 'string'
                ? JSON.parse(workflowNodesOverride)
                : workflowNodesOverride;
            if (Array.isArray(parsed)) candidateNodes = parsed;
        } catch {
            // fallback to workflow.nodes
        }
    }

    if (candidateNodes.length === 0) {
        const wf = instance.workflow as { nodes?: RawNode[] } | null;
        candidateNodes = wf?.nodes || [];
    }

    return candidateNodes.find((n) => {
        const cfg = n.data?.config || n.config;
        return cfg?.integrationId === 'form_trigger';
    }) || null;
}

/**
 * GET /api/form/submit/[id]
 * Returns public form configuration for an active instance with a form_trigger node.
 */
export async function GET(
    _request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id: instanceId } = await context.params;
    const supabase = createAdminClient();

    try {
        const { data: instance, error: instError } = await supabase
            .from('consumer_instances')
            .select(`
                id,
                status,
                config_overrides,
                workflow:workflows (
                    id,
                    nodes:workflow_nodes (*)
                )
            `)
            .eq('id', instanceId)
            .single();

        if (instError || !instance) {
            return NextResponse.json({ error: 'Form not found' }, { status: 404 });
        }
        if (instance.status === 'paused') {
            return NextResponse.json({ error: 'This form is currently inactive' }, { status: 403 });
        }

        const formNode = findFormTriggerNode(instance as unknown as Record<string, unknown>);
        if (!formNode) {
            return NextResponse.json({ error: 'This automation is not configured with a form' }, { status: 400 });
        }

        const cfg = formNode.data?.config || formNode.config || {};
        const nodeData = (cfg.data || {}) as { formTitle?: string; formDescription?: string; fields?: unknown };
        let fields: unknown[] = [];
        try {
            fields = typeof nodeData.fields === 'string' ? JSON.parse(nodeData.fields) : (Array.isArray(nodeData.fields) ? nodeData.fields : []);
        } catch {
            fields = [];
        }

        return NextResponse.json({
            title: nodeData.formTitle || 'Aion Intake Form',
            description: nodeData.formDescription || 'Please fill out the form below.',
            fields,
        });
    } catch (err) {
        console.error('[FORM GET ERROR]', err);
        return NextResponse.json({ error: 'Failed to load form configuration' }, { status: 500 });
    }
}

/**
 * POST /api/form/submit/[id]
 * Public endpoint for Aion Forms to trigger a deployed instance via InstanceRunner.
 */
export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    const { id: instanceId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const supabase = createAdminClient();

    try {
        const { data: instance, error: instError } = await supabase
            .from('consumer_instances')
            .select(`
                *,
                workflow:workflows (
                    id,
                    user_id,
                    nodes:workflow_nodes (*),
                    edges:workflow_edges (*)
                )
            `)
            .eq('id', instanceId)
            .single();

        if (instError || !instance) {
            return NextResponse.json({ error: 'Form not found or inactive' }, { status: 404 });
        }

        if (instance.status === 'paused') {
            return NextResponse.json({ error: 'Automation is paused' }, { status: 403 });
        }

        const formNode = findFormTriggerNode(instance as unknown as Record<string, unknown>);
        if (!formNode) {
            return NextResponse.json({ error: 'This automation does not support form submissions' }, { status: 400 });
        }

        const runner = new InstanceRunner(instanceId, instance.buyer_id);
        const result = await runner.run(body);

        const outputsObj = (result.outputs || {}) as Record<string, Record<string, unknown>>;
        const urls: Array<{ label: string; url: string }> = [];
        let previewText = '';
        let csvContent = '';

        for (const out of Object.values(outputsObj)) {
            if (out && typeof out.url === 'string' && out.url.startsWith('http')) {
                const label = out.url.includes('/spreadsheets/')
                    ? 'Open Google Sheet (Excel)'
                    : out.url.includes('/document/')
                        ? 'Open Google Doc'
                        : 'Open Link';
                urls.push({ label, url: out.url });
            }
            if (out && Array.isArray(out.assignments) && typeof out.text === 'string') {
                previewText = out.text;
            }
            if (out && typeof out.csvContent === 'string' && out.csvContent) {
                csvContent = out.csvContent;
            }
        }

        if (!result.success) {
            const firstErr = result.logs?.find((l) => l.status === 'failed')?.error || result.error || 'Workflow execution failed';
            return NextResponse.json({
                success: false,
                error: firstErr,
                urls,
                previewText,
                csvContent,
            }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            message: 'Submission processed successfully',
            urls,
            previewText,
            csvContent,
        });
    } catch (err) {
        console.error('[FORM SUBMIT ERROR]', err);
        return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
    }
}
