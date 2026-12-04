-- Add an internal owner to the business-service catalogue.
-- Reversible, additive, and local-first: apply with `bunx supabase db reset`.
alter table public.business_service
  add column if not exists owner_name text;

comment on column public.business_service.owner_name is
  'Internal accountable owner of the business service. Not a supplier contact.';
