-- Internal preparation only; no webhook, issuer or learner flow is activated.
create table if not exists workshop_studio_revocations (
  id uuid primary key default gen_random_uuid(),
  seat_id uuid not null references workshop_studio_seats(id),
  evidence_reference text not null unique check(length(evidence_reference) between 1 and 200),
  contact_id text not null,
  from_access_version integer not null check(from_access_version > 0),
  to_access_version integer not null check(to_access_version = from_access_version + 1),
  reason text not null check(reason in ('cancelled','refunded')),
  recorded_at timestamptz not null
);
create or replace function workshop_studio_keep_revocation() returns trigger as $$
begin
  raise exception 'Studio revocation history is immutable' using errcode='23514';
end;
$$ language plpgsql;
drop trigger if exists workshop_studio_keep_revocation on workshop_studio_revocations;
create trigger workshop_studio_keep_revocation before update or delete on workshop_studio_revocations
for each row execute function workshop_studio_keep_revocation();
alter table workshop_studio_events drop constraint if exists workshop_studio_events_kind_check;
alter table workshop_studio_events add constraint workshop_studio_events_kind_check
  check(kind in ('reserved','submitted','unknown','reconciled','billing_incident','transferred','provider_status','output_stored','output_purged','registration_revoked'));
