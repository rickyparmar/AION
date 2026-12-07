import { createClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user }, error: authErr } = await supabase.auth.getUser();

        if (authErr || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { instanceId, nodeId, property, value, updates } = await req.json();

        if (!instanceId || !nodeId || (!property && !updates)) {
            return NextResponse.json({ error: 'Missing required configuration fields' }, { status: 400 });
        }

        // 1. Fetch current instance with its overrides
        const { data: instance, error: instErr } = await supabase
            .from('consumer_instances')
            .select('id, config_overrides, buyer_id')
            .eq('id', instanceId)
            .eq('buyer_id', user.id)
            .single();

        if (instErr || !instance) {
            return NextResponse.json({ error: 'Instance not found' }, { status: 404 });
        }

        // 2. Clear old override if it's identical, or update it
        const currentOverrides = instance.config_overrides || {};
        const nextOverrides = { ...currentOverrides };

        const nodeIds = Array.isArray(nodeId) ? nodeId : [nodeId];
        const TOP_LEVEL_GRAPH_KEYS = new Set(['workflow_nodes', 'workflow_edges']);

        for (const nId of nodeIds) {
            if (updates && typeof updates === 'object') {
                Object.entries(updates).forEach(([prop, val]) => {
                    if (TOP_LEVEL_GRAPH_KEYS.has(prop)) {
                        nextOverrides[prop] = val;
                        delete nextOverrides[`${nId}.${prop}`];
                    } else {
                        nextOverrides[`${nId}.${prop}`] = val;
                    }
                });
            } else if (property) {
                if (TOP_LEVEL_GRAPH_KEYS.has(property)) {
                    nextOverrides[property] = value;
                    delete nextOverrides[`${nId}.${property}`];
                } else {
                    const key = `${nId}.${property}`;
                    nextOverrides[key] = value;
                }
            }
        }

        // 3. Save back to database
        const { error: updateErr } = await supabase
            .from('consumer_instances')
            .update({ config_overrides: nextOverrides })
            .eq('id', instanceId);

        if (updateErr) throw updateErr;

        // If file path changed, reset memory so old chat history doesn't conflict with new document
        if (property === 'filePath' || (updates && 'filePath' in updates)) {
            console.log(`🧹 [SAVE OVERRIDE] File path changed for instance ${instanceId}. Resetting memory session.`);
            await supabase.from('workflow_memory').delete().eq('instance_id', instanceId);
            await supabase.from('workflow_sessions').delete().like('session_id', `%${instanceId}%`);
        }

        return NextResponse.json({ success: true, overrides: nextOverrides });
    } catch (error: any) {
        console.error('[SANDBOX SAVE ERROR]', error);
        return NextResponse.json({ error: error.message || 'Failed to save configuration' }, { status: 500 });
    }
}
