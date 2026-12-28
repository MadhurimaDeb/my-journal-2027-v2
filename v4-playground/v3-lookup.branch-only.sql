-- Branch-only proposal. Do not apply to V3 during preview.
-- Provision a high-entropy token named journal_v4_lookup in Supabase Vault first.
begin;
create or replace function public.journal_v4_lookup(address text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare expected text; supplied text; result jsonb;
begin
 select decrypted_secret into expected from vault.decrypted_secrets where name='journal_v4_lookup';
 supplied := current_setting('request.headers', true)::jsonb->>'x-journal-lookup';
 if expected is null or length(expected)<40 or supplied is distinct from expected then
   raise exception 'Unauthorized' using errcode='42501';
 end if;
 select jsonb_build_object('plan',a.plan,'ends',a.ends,'revoked',a.revoked is not null)
 into result from journal_private.approved a where a.email=lower(trim(address));
 return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function public.journal_v4_lookup(text) from public,anon,authenticated;
grant execute on function public.journal_v4_lookup(text) to anon;
commit;
