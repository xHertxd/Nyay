-- Non-destructive incremental migration for existing NYAY PostgreSQL databases
-- Preserves all genuine records and marks pre-existing unverified users as requiring verification.

create sequence if not exists seq_citizen_code start 1 increment 1 no cycle;
create sequence if not exists seq_advocate_code start 1 increment 1 no cycle;

alter table registered_users
  add column if not exists unique_code text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists email_verified boolean not null default false,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists jurisdiction text,
  add column if not exists lawyer_category text,
  add column if not exists civil_specialties text[] not null default '{}',
  add column if not exists criminal_specialties text[] not null default '{}',
  add column if not exists qualifications text,
  add column if not exists fee_min integer,
  add column if not exists fee_max integer,
  add column if not exists public_contact_email text,
  add column if not exists public_contact_phone text,
  add column if not exists cases_won integer,
  add column if not exists cases_lost integer,
  add column if not exists outcome_definition_note text,
  add column if not exists password_hash text;

-- Backfill unique_code safely ONLY for existing rows missing one, never reusing or overwriting existing codes
do $$
declare
  rec record;
  next_code text;
begin
  for rec in select id, role from registered_users where unique_code is null order by created_at asc loop
    if rec.role = 'lawyer' then
      loop
        next_code := 'AD' || lpad(nextval('seq_advocate_code')::text, 3, '0');
        exit when not exists (select 1 from registered_users where unique_code = next_code);
      end loop;
    else
      loop
        next_code := 'CA' || lpad(nextval('seq_citizen_code')::text, 4, '0');
        exit when not exists (select 1 from registered_users where unique_code = next_code);
      end loop;
    end if;
    update registered_users set unique_code = next_code where id = rec.id;
  end loop;
end $$;

create unique index if not exists uq_registered_users_unique_code on registered_users(unique_code);
create unique index if not exists uq_registered_users_email on registered_users(lower(email)) where email is not null;
create unique index if not exists uq_registered_users_phone on registered_users(phone) where phone is not null;

-- Prevent changing unique_code once assigned
create or replace function prevent_unique_code_mutation() returns trigger as $$
begin
  if old.unique_code is not null and new.unique_code is distinct from old.unique_code then
    raise exception 'unique_code is permanent and cannot be modified';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_immutable_unique_code on registered_users;
create trigger trg_immutable_unique_code
  before update on registered_users
  for each row execute function prevent_unique_code_mutation();

create table if not exists case_offer_messages (
  id text primary key,
  offer_id text not null references case_offers(id) on delete cascade,
  lawyer_id text not null references registered_users(id) on delete cascade,
  sender_id text not null references registered_users(id) on delete cascade,
  sender_role text not null check (sender_role in ('citizen', 'lawyer')),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_offer_messages_thread on case_offer_messages(offer_id, lawyer_id, created_at asc);
