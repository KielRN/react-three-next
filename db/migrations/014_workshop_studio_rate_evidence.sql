-- Preparation only. Preserve actual provider correlation separately from a
-- locally hashed authenticated rate schedule; neither claims a provider lock.
alter table workshop_studio_quotes alter column provider_correlation_id drop not null;
alter table workshop_studio_quotes add column if not exists estimated_cost_cents integer;
alter table workshop_studio_quotes add column if not exists rate_description_sha256 text;
alter table workshop_studio_quotes drop constraint if exists workshop_studio_quotes_source_check;
alter table workshop_studio_quotes add constraint workshop_studio_quotes_source_check
  check (source in ('higgsfield_account_estimate','higgsfield_account_rate_description'));
alter table workshop_studio_quotes drop constraint if exists workshop_studio_quotes_rate_evidence_check;
alter table workshop_studio_quotes add constraint workshop_studio_quotes_rate_evidence_check check (
  (estimated_cost_cents is null or estimated_cost_cents between 1 and maximum_cost_cents) and
  ((source = 'higgsfield_account_estimate' and provider_correlation_id is not null and rate_description_sha256 is null)
   or (source = 'higgsfield_account_rate_description' and provider_correlation_id is null
       and estimated_cost_cents is not null and rate_description_sha256 is not null
       and rate_description_sha256 ~ '^[a-f0-9]{64}$' and maximum_cost_cents = 500))
);
