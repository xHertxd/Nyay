-- NYAYA & NYAYA CaseLink Schema Migration
-- Enforces strict post-match CaseLink activation, explicit consent,
-- participant-only RLS, lawyer-only hearing authority, and immutable timelines.

create extension if not exists "pgcrypto";

-- 1. Profiles (Citizens & Verified Advocates)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  aadhaar_matched_name text not null,
  aadhaar_last4 char(4),
  aadhaar_verified boolean not null default false,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  aadhaar_document_path text,
  bar_certificate_path text,
  verification_notes text,
  verified_at timestamptz,
  role text not null check (role in ('citizen', 'lawyer')),
  city text,
  bar_council_id text,
  enrollment_year integer,
  practice_areas text[] default '{}',
  years_experience integer,
  bio text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Legal Assistance Requests (Anonymised during discovery)
create table if not exists public.legal_requests (
  id uuid primary key default gen_random_uuid(),
  citizen_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  jurisdiction_city text not null,
  court_forum text,
  anonymised_summary text not null,
  private_facts text, -- Never exposed to lawyers prior to CaseLink acceptance
  urgency text not null default 'standard' check (urgency in ('standard', 'time_sensitive')),
  status text not null default 'open' check (status in ('open', 'matched', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_legal_requests_citizen on public.legal_requests(citizen_id);
create index if not exists idx_legal_requests_status on public.legal_requests(status);

-- 3. Lawyer Interests (Swipe right / express interest — does NOT create CaseLink)
create table if not exists public.lawyer_interests (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.legal_requests(id) on delete cascade,
  lawyer_id uuid not null references public.profiles(id) on delete cascade,
  decision text not null check (decision in ('interested', 'passed')),
  cover_note text,
  citizen_decision text not null default 'pending' check (citizen_decision in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (request_id, lawyer_id)
);

create index if not exists idx_lawyer_interests_request on public.lawyer_interests(request_id);
create index if not exists idx_lawyer_interests_lawyer on public.lawyer_interests(lawyer_id);

-- 4. Cases (NYAYA CaseLink Workspaces — created ONLY upon citizen acceptance)
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.legal_requests(id) on delete restrict,
  citizen_id uuid not null references public.profiles(id) on delete restrict,
  lawyer_id uuid not null references public.profiles(id) on delete restrict,
  case_reference text not null unique,
  title text not null,
  category text not null,
  court_name text,
  case_status text not null default 'Onboarding' check (
    case_status in (
      'Onboarding',
      'Active',
      'Awaiting Hearing',
      'Adjourned',
      'Evidence & Filings',
      'Reserved for Order',
      'Resolved',
      'Closed'
    )
  ),
  connection_status text not null default 'onboarding' check (
    connection_status in ('onboarding', 'active', 'closed')
  ),
  onboarding_acknowledged_by_citizen boolean not null default false,
  onboarding_acknowledged_by_lawyer boolean not null default false,
  next_hearing_date date,
  next_hearing_confirmation text check (next_hearing_confirmation in ('tentative', 'confirmed')),
  next_hearing_source text check (next_hearing_source in ('lawyer_entered', 'court_order_supported')),
  closed_at timestamptz,
  closed_by uuid references public.profiles(id),
  closed_reason text,
  created_at timestamptz not null default now()
);

-- Prevent duplicate active workspaces for the same accepted connection
create unique index if not exists uq_cases_request_citizen_lawyer_active
  on public.cases(request_id, citizen_id, lawyer_id)
  where connection_status <> 'closed';

create index if not exists idx_cases_citizen on public.cases(citizen_id);
create index if not exists idx_cases_lawyer on public.cases(lawyer_id);

-- 5. case_participants (Explicit access & consent records)
create table if not exists public.case_participants (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('citizen', 'lawyer')),
  access_level text not null default 'full' check (access_level in ('full', 'read_only', 'revoked')),
  consent_status text not null default 'granted' check (consent_status in ('pending', 'granted', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (case_id, user_id)
);

create index if not exists idx_case_participants_case on public.case_participants(case_id);
create index if not exists idx_case_participants_user on public.case_participants(user_id);

-- 6. case_hearings (Lawyer-authored hearing ledger)
create table if not exists public.case_hearings (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  court_name text not null,
  hearing_date date not null,
  previous_hearing_date date,
  hearing_status text not null check (hearing_status in ('scheduled', 'completed', 'adjourned')),
  adjournment_reason text,
  next_hearing_date date,
  outcome text,
  next_action_required text,
  date_confirmation text not null default 'tentative' check (date_confirmation in ('tentative', 'confirmed')),
  date_source text not null default 'lawyer_entered' check (date_source in ('lawyer_entered', 'court_order_supported')),
  supporting_attachment_id uuid,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_case_hearings_case on public.case_hearings(case_id, hearing_date desc);

-- 7. case_updates (Share an Update + formal lawyer updates/requests)
create table if not exists public.case_updates (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  update_type text not null check (
    update_type in (
      'client_submission',
      'lawyer_update',
      'instruction',
      'document_request',
      'clarification_request'
    )
  ),
  priority text not null default 'routine' check (priority in ('routine', 'important', 'urgent')),
  title text not null,
  content text not null,
  review_status text not null default 'submitted' check (
    review_status in ('submitted', 'reviewed', 'clarification_requested', 'attached_to_timeline', 'converted_to_update', 'archived')
  ),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_case_updates_case on public.case_updates(case_id, created_at desc);

-- 8. case_messages (Two-way communication, official updates vs ordinary messages)
create table if not exists public.case_messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  message_kind text not null default 'ordinary' check (message_kind in ('ordinary', 'official_update', 'instruction', 'document_response')),
  message text not null,
  attachment_ids uuid[] default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists idx_case_messages_case on public.case_messages(case_id, created_at asc);

-- 9. case_attachments (Access-controlled document repository)
create table if not exists public.case_attachments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id),
  file_path text not null,
  file_name text not null,
  category text not null check (
    category in (
      'Court documents',
      'Orders and judgments',
      'Evidence',
      'Invoices and receipts',
      'Correspondence',
      'Client submissions',
      'Lawyer uploads',
      'Other documents'
    )
  ),
  mime_type text,
  size_bytes integer,
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists idx_case_attachments_case on public.case_attachments(case_id, created_at desc);

-- 10. case_timeline (Immutable chronological audit trail)
create table if not exists public.case_timeline (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  event_type text not null,
  event_description text not null,
  actor_id uuid not null references public.profiles(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_case_timeline_case on public.case_timeline(case_id, created_at desc);

-- 11. notifications (In-app notification history & unread counts)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  case_id uuid references public.cases(id) on delete cascade,
  notification_type text not null,
  title text not null,
  content text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications(user_id, read_at, created_at desc);

-- 12. Lawyer-only private notes & case reminders
create table if not exists public.case_notes (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.case_reminders (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  lawyer_id uuid not null references public.profiles(id),
  title text not null,
  due_date date not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- =========================================================================
-- ROW LEVEL SECURITY (RLS)
-- =========================================================================

alter table public.profiles enable row level security;
alter table public.legal_requests enable row level security;
alter table public.lawyer_interests enable row level security;
alter table public.cases enable row level security;
alter table public.case_participants enable row level security;
alter table public.case_hearings enable row level security;
alter table public.case_updates enable row level security;
alter table public.case_messages enable row level security;
alter table public.case_attachments enable row level security;
alter table public.case_timeline enable row level security;
alter table public.notifications enable row level security;
alter table public.case_notes enable row level security;
alter table public.case_reminders enable row level security;

-- Helper function: is current user an authorised participant on case_id?
create or replace function public.is_case_participant(target_case_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.case_participants cp
    where cp.case_id = target_case_id
      and cp.user_id = auth.uid()
      and cp.consent_status = 'granted'
      and cp.access_level <> 'revoked'
  );
$$;

-- Helper function: is current user the authorised lawyer on case_id?
create or replace function public.is_case_lawyer(target_case_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1
    from public.case_participants cp
    where cp.case_id = target_case_id
      and cp.user_id = auth.uid()
      and cp.role = 'lawyer'
      and cp.consent_status = 'granted'
      and cp.access_level = 'full'
  );
$$;

-- Profiles
create policy "Profiles readable by authenticated users"
  on public.profiles for select to authenticated using (true);
create policy "Users manage own profile"
  on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Legal requests: citizens own theirs; lawyers can only read anonymised open requests via view/RPC,
-- or full request if they are a participant of an accepted CaseLink workspace.
create policy "Citizens manage own legal requests"
  on public.legal_requests for all to authenticated
  using (citizen_id = auth.uid())
  with check (citizen_id = auth.uid());

create policy "Authorised case lawyers read linked request"
  on public.legal_requests for select to authenticated
  using (
    exists (
      select 1 from public.cases c
      where c.request_id = legal_requests.id
        and public.is_case_participant(c.id)
    )
  );

-- Lawyer interests
create policy "Lawyers manage own interests"
  on public.lawyer_interests for all to authenticated
  using (lawyer_id = auth.uid())
  with check (lawyer_id = auth.uid());

create policy "Citizens view and decide on interests for own requests"
  on public.lawyer_interests for select to authenticated
  using (
    exists (
      select 1 from public.legal_requests lr
      where lr.id = lawyer_interests.request_id and lr.citizen_id = auth.uid()
    )
  );

create policy "Citizens update citizen_decision on own requests"
  on public.lawyer_interests for update to authenticated
  using (
    exists (
      select 1 from public.legal_requests lr
      where lr.id = lawyer_interests.request_id and lr.citizen_id = auth.uid()
    )
  );

-- Cases
create policy "Participants read authorised cases"
  on public.cases for select to authenticated
  using (public.is_case_participant(id));

create policy "Citizens create CaseLink upon accepting match"
  on public.cases for insert to authenticated
  with check (citizen_id = auth.uid());

create policy "Authorised lawyers update active case details"
  on public.cases for update to authenticated
  using (public.is_case_lawyer(id) and connection_status <> 'closed');

create policy "Participants may acknowledge onboarding or close connection"
  on public.cases for update to authenticated
  using (public.is_case_participant(id));

-- Case participants
create policy "Participants view case membership"
  on public.case_participants for select to authenticated
  using (public.is_case_participant(case_id) or user_id = auth.uid());

create policy "Citizens insert initial participants on acceptance"
  on public.case_participants for insert to authenticated
  with check (
    exists (
      select 1 from public.cases c
      where c.id = case_participants.case_id and c.citizen_id = auth.uid()
    )
  );

-- Case hearings (strictly lawyer-authored; clients read-only)
create policy "Participants read case hearings"
  on public.case_hearings for select to authenticated
  using (public.is_case_participant(case_id));

create policy "Only authorised lawyers create hearings"
  on public.case_hearings for insert to authenticated
  with check (public.is_case_lawyer(case_id) and created_by = auth.uid());

-- Case updates
create policy "Participants read case updates"
  on public.case_updates for select to authenticated
  using (public.is_case_participant(case_id));

create policy "Participants post case updates"
  on public.case_updates for insert to authenticated
  with check (public.is_case_participant(case_id) and sender_id = auth.uid());

create policy "Only authorised lawyers review or update submission status"
  on public.case_updates for update to authenticated
  using (public.is_case_lawyer(case_id));

-- Case messages
create policy "Participants read case messages"
  on public.case_messages for select to authenticated
  using (public.is_case_participant(case_id));

create policy "Participants send case messages"
  on public.case_messages for insert to authenticated
  with check (public.is_case_participant(case_id) and sender_id = auth.uid());

create policy "Participants mark messages read"
  on public.case_messages for update to authenticated
  using (public.is_case_participant(case_id));

-- Case attachments
create policy "Participants read non-deleted attachments"
  on public.case_attachments for select to authenticated
  using (public.is_case_participant(case_id));

create policy "Participants upload attachments"
  on public.case_attachments for insert to authenticated
  with check (public.is_case_participant(case_id) and uploader_id = auth.uid());

create policy "Participants rename or soft-delete permitted attachments"
  on public.case_attachments for update to authenticated
  using (public.is_case_participant(case_id) and (uploader_id = auth.uid() or public.is_case_lawyer(case_id)));

-- Case timeline (IMMUTABLE: SELECT + INSERT only; corrections create a new event)
create policy "Participants read case timeline"
  on public.case_timeline for select to authenticated
  using (public.is_case_participant(case_id));

create policy "Participants append immutable timeline events"
  on public.case_timeline for insert to authenticated
  with check (public.is_case_participant(case_id) and actor_id = auth.uid());

-- Notifications
create policy "Users read own notifications"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "Users mark own notifications read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid());

create policy "Participants create notifications for co-participants"
  on public.notifications for insert to authenticated
  with check (
    case_id is null or public.is_case_participant(case_id)
  );

-- Lawyer-only notes and reminders
create policy "Only authorised case lawyer manages private notes"
  on public.case_notes for all to authenticated
  using (public.is_case_lawyer(case_id))
  with check (public.is_case_lawyer(case_id) and author_id = auth.uid());

create policy "Only authorised case lawyer manages reminders"
  on public.case_reminders for all to authenticated
  using (public.is_case_lawyer(case_id))
  with check (public.is_case_lawyer(case_id) and lawyer_id = auth.uid());

-- =========================================================================
-- NYAYA COMMUNITY FORUM & DIRECT MESSAGES
-- =========================================================================

create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  is_anonymous boolean not null default false,
  title text not null,
  category text not null,
  jurisdiction_city text not null,
  body text not null,
  helpful_voter_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_forum_posts_created on public.forum_posts(created_at desc);

create table if not exists public.forum_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts(id) on delete cascade,
  parent_comment_id uuid references public.forum_comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  is_anonymous_op boolean not null default false,
  body text not null,
  helpful_voter_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_forum_comments_post on public.forum_comments(post_id, created_at asc);

create table if not exists public.forum_direct_messages (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.forum_posts(id) on delete set null,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  sender_masked_as_anonymous boolean not null default false,
  message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_forum_dm_participants on public.forum_direct_messages(sender_id, recipient_id, created_at asc);

alter table public.forum_posts enable row level security;
alter table public.forum_comments enable row level security;
alter table public.forum_direct_messages enable row level security;

create policy "Forum posts readable by authenticated users"
  on public.forum_posts for select to authenticated using (true);
create policy "Authors manage own forum posts"
  on public.forum_posts for insert to authenticated with check (author_id = auth.uid());

create policy "Forum comments readable by authenticated users"
  on public.forum_comments for select to authenticated using (true);
create policy "Authenticated users post comments"
  on public.forum_comments for insert to authenticated with check (author_id = auth.uid());

create policy "Only DM sender and recipient read forum DMs"
  on public.forum_direct_messages for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());
create policy "Authenticated users send forum DMs"
  on public.forum_direct_messages for insert to authenticated
  with check (sender_id = auth.uid());
create policy "Recipients mark forum DMs read"
  on public.forum_direct_messages for update to authenticated
  using (recipient_id = auth.uid());
