-- Incremental Supabase PostgreSQL migration building cleanly on 001_nyaya_caselink.sql
-- Adds CAXXXXX/ADXXXX unique codes, email/phone verification flags, legal classification & fee metadata,
-- OTP verification storage, Case Offers tender tables, and hashed single-use CaseLink invitations.

create sequence if not exists public.seq_citizen_code start 1 increment 1 no cycle;
create sequence if not exists public.seq_advocate_code start 1 increment 1 no cycle;

alter table public.profiles
  add column if not exists unique_code text,
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists email_verified boolean not null default false,
  add column if not exists phone_verified boolean not null default false,
  add column if not exists jurisdiction text,
  add column if not exists state_bar_council text,
  add column if not exists lawyer_category text check (lawyer_category in ('civil', 'criminal', 'both')),
  add column if not exists civil_specialties text[] not null default '{}',
  add column if not exists criminal_specialties text[] not null default '{}',
  add column if not exists qualifications text,
  add column if not exists fee_min integer,
  add column if not exists fee_max integer,
  add column if not exists public_contact_email text,
  add column if not exists public_contact_phone text,
  add column if not exists cases_won integer,
  add column if not exists cases_lost integer,
  add column if not exists outcome_definition_note text;

create unique index if not exists uq_profiles_unique_code on public.profiles(unique_code) where unique_code is not null;

alter table public.cases
  add column if not exists agreed_fee integer not null default 0;

create table if not exists public.otp_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('email', 'phone')),
  target text not null,
  purpose text not null default 'registration' check (purpose in ('registration', 'migration')),
  otp_hash text not null,
  otp_salt text not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  expires_at timestamptz not null,
  resend_available_at timestamptz not null,
  verified_at timestamptz,
  locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.case_offers (
  id uuid primary key default gen_random_uuid(),
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  case_type text not null check (case_type in ('civil', 'criminal')),
  specialty text not null,
  title text not null,
  anonymised_description text not null,
  confidential_facts text,
  jurisdiction_city text not null,
  proposed_fee integer not null check (proposed_fee >= 0),
  status text not null default 'open' check (status in ('open', 'selected', 'withdrawn', 'closed')),
  selected_lawyer_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.case_offer_responses (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.case_offers(id) on delete cascade,
  lawyer_id uuid not null references public.profiles(id) on delete cascade,
  action text not null check (action in ('accepted_price', 'declined', 'counteroffer')),
  proposed_fee integer check (proposed_fee >= 0),
  note text,
  status text not null default 'pending' check (status in ('pending', 'chosen', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (offer_id, lawyer_id)
);

create table if not exists public.case_offer_messages (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.case_offers(id) on delete cascade,
  lawyer_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('citizen', 'lawyer')),
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.case_offer_messages enable row level security;
create policy "participants view offer messages" on public.case_offer_messages
  for select using (
    auth.uid() = lawyer_id or exists (select 1 from public.case_offers o where o.id = offer_id and o.citizen_id = auth.uid())
  );
create policy "participants send offer messages" on public.case_offer_messages
  for insert with check (
    auth.uid() = sender_id and (
      auth.uid() = lawyer_id or exists (select 1 from public.case_offers o where o.id = offer_id and o.citizen_id = auth.uid())
    )
  );

create table if not exists public.caselink_invitations (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid references public.case_offers(id) on delete set null,
  lawyer_id uuid not null references public.profiles(id) on delete restrict,
  target_citizen_id uuid references public.profiles(id) on delete restrict,
  entered_citizen_name text not null,
  entered_citizen_email text not null,
  entered_citizen_phone text not null,
  entered_citizen_code text not null,
  agreed_fee integer not null default 0,
  code_hash text not null unique,
  code_hint text not null,
  failed_attempts integer not null default 0,
  max_attempts integer not null default 3,
  status text not null default 'active' check (status in ('active', 'verified', 'invalidated', 'expired')),
  expires_at timestamptz not null,
  verified_at timestamptz,
  established_case_id uuid references public.cases(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.caselink_verification_attempts (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid references public.caselink_invitations(id) on delete set null,
  actor_user_id uuid references public.profiles(id) on delete set null,
  matched boolean not null,
  failure_reason text,
  ip_hash text,
  created_at timestamptz not null default now()
);

alter table public.otp_verifications enable row level security;
alter table public.case_offers enable row level security;
alter table public.case_offer_responses enable row level security;
alter table public.caselink_invitations enable row level security;
alter table public.caselink_verification_attempts enable row level security;

create policy "citizens manage own offers" on public.case_offers
  for all using (auth.uid() = citizen_id);

create policy "verified lawyers read open offers" on public.case_offers
  for select using (status = 'open' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'lawyer'));

create policy "lawyers manage own offer responses" on public.case_offer_responses
  for all using (auth.uid() = lawyer_id);

create policy "citizens view responses to own offers" on public.case_offer_responses
  for select using (exists (select 1 from public.case_offers o where o.id = offer_id and o.citizen_id = auth.uid()));
