-- Preparation only. No cohorts, seats, credentials or grants are created.
-- 012 is reserved by main's caller-pay migration. Never run studio DDL on production yet.
alter table workshop_studio_seats add column if not exists registration_source text not null default 'ghl_calendar';
alter table workshop_studio_seats alter column ghl_calendar_id drop not null;
alter table workshop_studio_seats alter column ghl_registration_id drop not null;
alter table workshop_studio_seats drop constraint if exists workshop_studio_seat_source;
alter table workshop_studio_seats add constraint workshop_studio_seat_source check (
  (registration_source = 'ghl_calendar' and ghl_calendar_id is not null and ghl_registration_id is not null)
  or (registration_source = 'stripe_checkout' and ghl_calendar_id is null and ghl_registration_id is null)
);

create table if not exists workshop_studio_stripe_bindings (
  seat_id uuid not null unique,
  cohort_id uuid not null references workshop_studio_cohorts(id),
  account_id text not null check (account_id ~ '^acct_[A-Za-z0-9_-]{1,120}$'),
  livemode boolean not null,
  checkout_session_id text not null,
  payment_intent_id text not null check (payment_intent_id ~ '^pi_[A-Za-z0-9_-]{1,120}$'),
  charge_id text not null check (charge_id ~ '^ch_[A-Za-z0-9_-]{1,120}$'),
  customer_id text not null check (customer_id ~ '^cus_[A-Za-z0-9_-]{1,120}$'),
  purchaser_contact_id text not null check (length(purchaser_contact_id) between 1 and 128),
  workshop_slug text not null,
  session_starts_at timestamptz not null,
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9_-]{1,120}$'),
  product_id text not null check (product_id ~ '^prod_[A-Za-z0-9_-]{1,120}$'),
  veteran_promotion_id text,
  veteran_coupon_id text,
  paid_amount_cents integer not null check (paid_amount_cents in (2900,4900,9900)),
  bound_at timestamptz not null,
  primary key (account_id,livemode,checkout_session_id),
  unique (account_id,livemode,payment_intent_id),
  unique (account_id,livemode,charge_id),
  foreign key (seat_id,cohort_id) references workshop_studio_seats(id,cohort_id),
  check ((livemode and checkout_session_id ~ '^cs_live_[A-Za-z0-9_-]{1,120}$')
    or (not livemode and checkout_session_id ~ '^cs_test_[A-Za-z0-9_-]{1,120}$'))
);
-- Shared identity fence for bound Stripe seats AND legacy calendar seats.
-- Retain every prior learner identity in this cohort, including after transfer.
-- A different paid order must not silently mint another allowance for that identity.
create table if not exists workshop_studio_stripe_owner_refs (
  cohort_id uuid not null,
  contact_id text not null,
  seat_id uuid not null,
  primary key (cohort_id,contact_id),
  foreign key (seat_id,cohort_id) references workshop_studio_seats(id,cohort_id)
);
create table if not exists workshop_studio_stripe_transfers (
  seat_id uuid not null references workshop_studio_seats(id),
  evidence_reference text not null check (length(evidence_reference) between 1 and 200),
  from_contact_id text not null,
  to_contact_id text not null,
  from_access_version integer not null,
  to_access_version integer not null,
  transferred_at timestamptz not null,
  primary key (seat_id,evidence_reference),
  check (to_access_version = from_access_version + 1 and from_access_version > 0)
);
create or replace function workshop_studio_immutable_stripe_reference() returns trigger as $$
begin
  raise exception 'Studio Stripe order and ownership references are immutable' using errcode = '23514';
end;
$$ language plpgsql;
drop trigger if exists studio_stripe_binding_immutable on workshop_studio_stripe_bindings;
create trigger studio_stripe_binding_immutable before update or delete on workshop_studio_stripe_bindings
for each row execute function workshop_studio_immutable_stripe_reference();
drop trigger if exists studio_stripe_owner_ref_immutable on workshop_studio_stripe_owner_refs;
create trigger studio_stripe_owner_ref_immutable before update or delete on workshop_studio_stripe_owner_refs
for each row execute function workshop_studio_immutable_stripe_reference();
drop trigger if exists studio_stripe_transfer_immutable on workshop_studio_stripe_transfers;
create trigger studio_stripe_transfer_immutable before update or delete on workshop_studio_stripe_transfers
for each row execute function workshop_studio_immutable_stripe_reference();

create or replace function workshop_studio_claim_stripe_owner(c uuid, contact text, s uuid) returns void as $$
declare previous_seat uuid;
begin
  insert into workshop_studio_stripe_owner_refs(cohort_id,contact_id,seat_id) values(c,contact,s) on conflict do nothing;
  select seat_id into previous_seat from workshop_studio_stripe_owner_refs where cohort_id=c and contact_id=contact;
  if previous_seat <> s then raise exception 'Learner identity already belongs to a studio seat' using errcode='23505'; end if;
end;
$$ language plpgsql;
create or replace function workshop_studio_check_stripe_binding() returns trigger as $$
declare current_record record;
begin
  select s.registration_source,s.ghl_contact_id,c.workshop_slug,c.session_starts_at into current_record
    from workshop_studio_seats s join workshop_studio_cohorts c on c.id=s.cohort_id
    where s.id=new.seat_id and s.cohort_id=new.cohort_id;
  if not found or current_record.registration_source <> 'stripe_checkout'
    or current_record.ghl_contact_id <> new.purchaser_contact_id
    or current_record.workshop_slug <> new.workshop_slug or current_record.session_starts_at <> new.session_starts_at
    then raise exception 'Stripe order does not match this original seat/cohort' using errcode='23514'; end if;
  perform workshop_studio_claim_stripe_owner(new.cohort_id,new.purchaser_contact_id,new.seat_id);
  return new;
end;
$$ language plpgsql;
drop trigger if exists studio_stripe_binding_source on workshop_studio_stripe_bindings;
create trigger studio_stripe_binding_source before insert on workshop_studio_stripe_bindings
for each row execute function workshop_studio_check_stripe_binding();

create or replace function workshop_studio_guard_seat_source() returns trigger as $$
begin
  if new.registration_source <> old.registration_source then
    raise exception 'A studio seat cannot change registration source' using errcode='23514';
  end if;
  if new.registration_source = 'ghl_calendar' then
    -- Preserve the departing identity as well as the replacement. This also
    -- fences contact-only legacy updates, not just registration-ID changes.
    perform workshop_studio_claim_stripe_owner(old.cohort_id,old.ghl_contact_id,old.id);
    perform workshop_studio_claim_stripe_owner(new.cohort_id,new.ghl_contact_id,new.id);
  end if;
  if new.registration_source = 'stripe_checkout' then
    if new.access_version < old.access_version or
      (new.ghl_contact_id <> old.ghl_contact_id and new.access_version <> old.access_version+1) then
      raise exception 'Stripe owner changes require a new monotonic access version' using errcode='23514';
    end if;
    if new.ghl_contact_id <> old.ghl_contact_id and exists(select 1 from workshop_studio_stripe_bindings where seat_id=new.id) then
      perform workshop_studio_claim_stripe_owner(new.cohort_id,new.ghl_contact_id,new.id);
    end if;
  end if;
  return new;
end;
$$ language plpgsql;
drop trigger if exists studio_stripe_seat_source on workshop_studio_seats;
create trigger studio_stripe_seat_source before update on workshop_studio_seats
for each row execute function workshop_studio_guard_seat_source();

-- Keep legacy history behavior, but never invent appointment IDs for Stripe seats.
create or replace function workshop_studio_remember_registration() returns trigger as $$
declare existing_seat uuid;
begin
  if new.registration_source = 'stripe_checkout' then return new; end if;
  insert into workshop_studio_registration_refs(calendar_id,registration_id,seat_id)
    values(new.ghl_calendar_id,new.ghl_registration_id,new.id) on conflict do nothing;
  select seat_id into existing_seat from workshop_studio_registration_refs
    where calendar_id=new.ghl_calendar_id and registration_id=new.ghl_registration_id;
  if existing_seat <> new.id then raise exception 'Registration already belongs to a studio seat' using errcode='23505'; end if;
  perform workshop_studio_claim_stripe_owner(new.cohort_id,new.ghl_contact_id,new.id);
  return new;
end;
$$ language plpgsql;

-- Existing legacy records must establish the same shared fence. Fail closed on
-- ambiguous current ownership; never silently merge/delete seats or reset usage.
do $$
declare current_record record;
begin
  for current_record in select id,cohort_id,ghl_contact_id from workshop_studio_seats
    where registration_source='ghl_calendar' order by id loop
    perform workshop_studio_claim_stripe_owner(current_record.cohort_id,current_record.ghl_contact_id,current_record.id);
  end loop;
end;
$$;
