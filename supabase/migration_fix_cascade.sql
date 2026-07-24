-- ============================================================
-- Fix: Add ON DELETE CASCADE to consumer_instances.workflow_id
-- The original migration_consumer_instances.sql forgot CASCADE
-- ============================================================

-- Drop the existing FK constraint (find the name first)
-- PostgreSQL auto-names it: consumer_instances_workflow_id_fkey
ALTER TABLE public.consumer_instances
    DROP CONSTRAINT IF EXISTS consumer_instances_workflow_id_fkey;

-- Re-add with ON DELETE CASCADE
ALTER TABLE public.consumer_instances
    ADD CONSTRAINT consumer_instances_workflow_id_fkey
    FOREIGN KEY (workflow_id) REFERENCES public.workflows(id) ON DELETE CASCADE;

-- Also fix listing_id FK if missing cascade
ALTER TABLE public.consumer_instances
    DROP CONSTRAINT IF EXISTS consumer_instances_listing_id_fkey;

ALTER TABLE public.consumer_instances
    ADD CONSTRAINT consumer_instances_listing_id_fkey
    FOREIGN KEY (listing_id) REFERENCES public.marketplace_listings(id) ON DELETE CASCADE;
