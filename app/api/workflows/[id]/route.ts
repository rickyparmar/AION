import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextRequest, NextResponse } from 'next/server';

export async function DELETE(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const supabase = await createClient();
        const { data: { user }, error: authErr } = await supabase.auth.getUser();

        if (authErr || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        // Verify the workflow belongs to this user
        const { data: workflow, error: fetchErr } = await supabase
            .from('workflows')
            .select('id, user_id')
            .eq('id', id)
            .single();

        if (fetchErr || !workflow) {
            return NextResponse.json({ error: 'Workflow not found' }, { status: 404 });
        }

        if (workflow.user_id !== user.id) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }

        // Use admin client to bypass RLS for cascading deletes
        // The creator owns the workflow but NOT the consumer_instances (buyers do),
        // so RLS would block the creator from deleting them with a normal client.
        const admin = createAdminClient();

        // 1. Find all marketplace_listings for this workflow
        const { data: listings } = await admin
            .from('marketplace_listings')
            .select('id')
            .eq('workflow_id', id);

        const listingIds = (listings || []).map(l => l.id);

        // 2. Delete consumer_instances that reference these listings or this workflow
        if (listingIds.length > 0) {
            const { error: instErr } = await admin
                .from('consumer_instances')
                .delete()
                .in('listing_id', listingIds);

            if (instErr) {
                console.error('[Delete Workflow] Error deleting consumer_instances by listing:', instErr.message);
            }
        }

        // Also delete any consumer_instances referencing workflow_id directly
        const { error: instByWfErr } = await admin
            .from('consumer_instances')
            .delete()
            .eq('workflow_id', id);

        if (instByWfErr) {
            console.error('[Delete Workflow] Error deleting consumer_instances by workflow:', instByWfErr.message);
        }

        // 3. Delete marketplace_listings
        if (listingIds.length > 0) {
            const { error: listingsErr } = await admin
                .from('marketplace_listings')
                .delete()
                .eq('workflow_id', id);

            if (listingsErr) {
                console.error('[Delete Workflow] Error deleting listings:', listingsErr.message);
                return NextResponse.json({ error: listingsErr.message }, { status: 500 });
            }
        }

        // 4. Delete the workflow itself (nodes, edges, runs cascade automatically)
        const { error: deleteErr } = await admin
            .from('workflows')
            .delete()
            .eq('id', id);

        if (deleteErr) {
            console.error('[Delete Workflow] Error deleting workflow:', deleteErr.message);
            return NextResponse.json({ error: deleteErr.message }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error: unknown) {
        console.error('[Delete Workflow] Unexpected error:', error);
        const msg = error instanceof Error ? error.message : 'Failed to delete workflow';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
