-- Distinguish a proven-unsent claim from an uncertain paid transport attempt.
-- Historical claims are conservatively treated as attempted; never clear an
-- old unknown hold merely because this new field did not previously exist.
do $$
begin
  if not exists(select 1 from information_schema.columns where table_schema=current_schema()
    and table_name='workshop_studio_jobs' and column_name='dispatch_attempted_at') then
    alter table workshop_studio_jobs add column dispatch_attempted_at timestamptz;
    update workshop_studio_jobs set dispatch_attempted_at=submission_claimed_at where submission_claimed_at is not null;
  end if;
end;
$$;
alter table workshop_studio_jobs drop constraint if exists workshop_studio_dispatch_fence_check;
alter table workshop_studio_jobs add constraint workshop_studio_dispatch_fence_check
  check(dispatch_attempted_at is null or submission_claimed_at is not null);
