import type { Pool, PoolClient } from "pg";

let schemaEnsured = false;

export async function ensureDatabaseSchema(pool: Pool): Promise<void> {
  if (schemaEnsured) return;

  await pool.query(`
    create sequence if not exists seq_citizen_code start 1 increment 1 no cycle;
    create sequence if not exists seq_advocate_code start 1 increment 1 no cycle;

    create table if not exists registered_users (
      id text primary key,
      unique_code text unique,
      full_name text not null,
      aadhaar_matched_name text not null,
      aadhaar_last4 char(4) not null,
      email text,
      phone text,
      email_verified boolean not null default false,
      phone_verified boolean not null default false,
      aadhaar_verified boolean not null default false,
      verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
      verification_rejection_reason text,
      role text not null check (role in ('citizen', 'lawyer')),
      city text not null,
      jurisdiction text,
      state_bar_council text,
      bar_council_id text,
      enrollment_year integer,
      enrollment_date text,
      lawyer_category text check (lawyer_category in ('civil', 'criminal', 'both')),
      civil_specialties text[] not null default '{}',
      criminal_specialties text[] not null default '{}',
      practice_areas text[] not null default '{}',
      qualifications text,
      years_experience integer,
      fee_min integer,
      fee_max integer,
      public_contact_email text,
      public_contact_phone text,
      cases_won integer,
      cases_lost integer,
      outcome_definition_note text,
      bio text,
      password_hash text,
      password text,
      verified boolean not null default false,
      created_at timestamptz not null default now()
    );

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
      add column if not exists password_hash text,
      add column if not exists password text;

    create unique index if not exists uq_registered_users_code on registered_users(unique_code) where unique_code is not null;
    create unique index if not exists uq_registered_users_email on registered_users(lower(email)) where email is not null;
    create unique index if not exists uq_registered_users_phone on registered_users(phone) where phone is not null;

    create table if not exists uploaded_files (
      id text primary key,
      owner_user_id text references registered_users(id) on delete set null,
      case_id text,
      purpose text not null check (purpose in ('aadhaar_copy', 'bar_certificate', 'case_attachment', 'offer_attachment')),
      file_name text not null,
      mime_type text not null,
      size_bytes integer not null,
      storage_path text,
      category text,
      preview_text text,
      data_url text,
      deleted_at timestamptz,
      created_at timestamptz not null default now()
    );

    create table if not exists verification_submissions (
      id text primary key,
      user_id text not null references registered_users(id) on delete cascade,
      role text not null check (role in ('citizen', 'lawyer')),
      entered_aadhaar_name text not null,
      entered_aadhaar_last4 char(4) not null,
      city text not null,
      state_bar_council text,
      bar_council_id text,
      enrollment_date text,
      practice_areas text[] not null default '{}',
      aadhaar_upload_id text not null references uploaded_files(id) on delete restrict,
      bar_cert_upload_id text references uploaded_files(id) on delete restrict,
      status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
      admin_note text,
      reviewed_at timestamptz,
      submitted_at timestamptz not null default now()
    );

    create table if not exists otp_verifications (
      id text primary key,
      user_id text references registered_users(id) on delete cascade,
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

    create table if not exists rate_limit_buckets (
      bucket_key text primary key,
      hits integer not null default 1,
      window_reset_at timestamptz not null
    );

    create table if not exists case_offers (
      id text primary key,
      citizen_id text not null references registered_users(id) on delete cascade,
      case_type text not null check (case_type in ('civil', 'criminal')),
      specialty text not null,
      title text not null,
      anonymised_description text not null,
      confidential_facts text,
      document_upload_ids text[] not null default '{}',
      jurisdiction_city text not null,
      proposed_fee integer not null check (proposed_fee >= 0),
      status text not null default 'open' check (status in ('open', 'selected', 'withdrawn', 'closed')),
      selected_lawyer_id text references registered_users(id) on delete set null,
      created_at timestamptz not null default now()
    );

    create table if not exists case_offer_responses (
      id text primary key,
      offer_id text not null references case_offers(id) on delete cascade,
      lawyer_id text not null references registered_users(id) on delete cascade,
      action text not null check (action in ('accepted_price', 'declined', 'counteroffer')),
      proposed_fee integer check (proposed_fee >= 0),
      note text,
      status text not null default 'pending' check (status in ('pending', 'chosen', 'rejected', 'withdrawn')),
      created_at timestamptz not null default now(),
      unique (offer_id, lawyer_id)
    );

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

    create table if not exists caselink_invitations (
      id text primary key,
      offer_id text references case_offers(id) on delete set null,
      lawyer_id text not null references registered_users(id) on delete restrict,
      target_citizen_id text references registered_users(id) on delete restrict,
      entered_citizen_name text not null,
      entered_citizen_email text not null,
      entered_citizen_phone text not null,
      entered_citizen_code text not null,
      agreed_fee integer not null default 0 check (agreed_fee >= 0),
      code_hash text not null unique,
      code_hint text not null,
      failed_attempts integer not null default 0,
      max_attempts integer not null default 3,
      status text not null default 'active' check (status in ('active', 'verified', 'invalidated', 'expired')),
      expires_at timestamptz not null,
      verified_at timestamptz,
      established_case_id text,
      created_at timestamptz not null default now()
    );

    create table if not exists caselink_verification_attempts (
      id text primary key,
      invitation_id text references caselink_invitations(id) on delete set null,
      actor_user_id text,
      matched boolean not null,
      failure_reason text,
      ip_hash text,
      created_at timestamptz not null default now()
    );

    create table if not exists case_workspaces (
      id text primary key,
      offer_id text references case_offers(id) on delete set null,
      invitation_id text unique references caselink_invitations(id) on delete restrict,
      citizen_id text not null references registered_users(id) on delete restrict,
      lawyer_id text not null references registered_users(id) on delete restrict,
      case_reference text not null unique,
      title text not null,
      category text not null,
      case_description text,
      court_name text not null default 'Jurisdictional Forum',
      agreed_fee integer not null default 0,
      case_status text not null default 'Onboarding',
      connection_status text not null default 'onboarding' check (connection_status in ('onboarding', 'active', 'closed')),
      onboarding_acknowledged_by_citizen boolean not null default false,
      onboarding_acknowledged_by_lawyer boolean not null default false,
      next_hearing_date text,
      next_hearing_confirmation text check (next_hearing_confirmation in ('tentative', 'confirmed')),
      next_hearing_source text check (next_hearing_source in ('lawyer_entered', 'court_order_supported')),
      closed_at timestamptz,
      closed_by text,
      closed_reason text,
      created_at timestamptz not null default now()
    );

    create table if not exists case_participants (
      id text primary key,
      case_id text not null references case_workspaces(id) on delete cascade,
      user_id text not null references registered_users(id) on delete cascade,
      role text not null check (role in ('citizen', 'lawyer')),
      access_level text not null default 'full' check (access_level in ('full', 'read_only', 'revoked')),
      consent_status text not null default 'granted' check (consent_status in ('pending', 'granted', 'withdrawn')),
      created_at timestamptz not null default now(),
      unique (case_id, user_id)
    );

    create table if not exists case_hearings (
      id text primary key,
      case_id text not null references case_workspaces(id) on delete cascade,
      court_name text not null,
      case_reference text not null,
      hearing_date text not null,
      previous_hearing_date text,
      hearing_status text not null check (hearing_status in ('scheduled', 'completed', 'adjourned')),
      adjournment_reason text,
      next_hearing_date text,
      outcome text,
      next_action_required text,
      date_confirmation text not null default 'tentative' check (date_confirmation in ('tentative', 'confirmed')),
      date_source text not null default 'lawyer_entered' check (date_source in ('lawyer_entered', 'court_order_supported')),
      supporting_attachment_id text,
      created_by text not null references registered_users(id),
      created_at timestamptz not null default now()
    );

    create table if not exists case_updates (
      id text primary key,
      case_id text not null references case_workspaces(id) on delete cascade,
      sender_id text not null references registered_users(id),
      update_type text not null,
      priority text not null default 'routine',
      title text not null,
      content text not null,
      review_status text not null default 'submitted',
      reviewed_by text references registered_users(id),
      reviewed_at timestamptz,
      created_at timestamptz not null default now()
    );

    create table if not exists case_messages (
      id text primary key,
      case_id text not null references case_workspaces(id) on delete cascade,
      sender_id text not null references registered_users(id),
      message_kind text not null default 'ordinary',
      message text not null,
      attachment_ids text[] not null default '{}',
      read_at timestamptz,
      created_at timestamptz not null default now()
    );

    create table if not exists case_timeline (
      id text primary key,
      case_id text not null references case_workspaces(id) on delete cascade,
      event_type text not null,
      event_description text not null,
      actor_id text not null references registered_users(id),
      metadata jsonb not null default '{}'::jsonb,
      created_at timestamptz not null default now()
    );

    create table if not exists notifications (
      id text primary key,
      user_id text not null references registered_users(id) on delete cascade,
      case_id text references case_workspaces(id) on delete cascade,
      notification_type text not null,
      title text not null,
      content text not null,
      read_at timestamptz,
      created_at timestamptz not null default now()
    );

    create table if not exists admin_audit_logs (
      id text primary key,
      action text not null,
      actor_label text,
      created_at timestamptz not null default now()
    );

    create table if not exists staff_access_grants (
      id text primary key,
      employee_name text not null,
      designation text not null,
      access_code text not null unique,
      password text not null,
      assigned_citizen_id text not null default 'none',
      permissions text[] not null default '{}',
      is_main_admin boolean not null default false,
      is_active boolean not null default true,
      created_by text not null,
      created_at timestamptz not null default now()
    );

    create table if not exists legal_deadlines (
      id text primary key,
      user_id text not null references registered_users(id) on delete cascade,
      case_id text references case_workspaces(id) on delete set null,
      title text not null,
      deadline_type text not null,
      due_date timestamptz not null,
      certainty text not null default 'estimate',
      status text not null default 'upcoming',
      remind_days_before integer not null default 3,
      remind_both_parties boolean not null default false,
      notes text not null default '',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists idx_legal_deadlines_user_due
      on legal_deadlines(user_id, due_date);

    create table if not exists evidence_vault_items (
      id text primary key,
      user_id text not null references registered_users(id) on delete cascade,
      case_id text references case_workspaces(id) on delete set null,
      title text not null,
      category text not null,
      description text not null default '',
      captured_at timestamptz not null,
      file_name text not null,
      mime_type text not null,
      size_bytes integer not null default 0,
      file_hash text not null,
      storage_path text not null default '',
      data_url text not null default '',
      history jsonb not null default '[]'::jsonb,
      created_at timestamptz not null default now()
    );

    create index if not exists idx_evidence_vault_user_created
      on evidence_vault_items(user_id, created_at desc);

    create table if not exists legal_aid_applications (
      id text primary key,
      user_id text not null references registered_users(id) on delete cascade,
      reference_code text not null unique,
      applicant_name text not null,
      state_ut text not null,
      district text not null default '',
      issue_category text not null,
      issue_summary text not null,
      household_income_range text not null default 'prefer_not_to_say',
      eligibility_categories text[] not null default '{}',
      target_organisation text not null,
      preferred_language text not null default 'English',
      consent_granted boolean not null default false,
      consent_timestamp timestamptz,
      status text not null default 'submitted' check (status in ('submitted', 'under_review', 'organisation_contacted', 'advocate_assigned', 'appointment_scheduled', 'assistance_received')),
      assigned_advocate_name text not null default '',
      appointment_at timestamptz,
      status_history jsonb not null default '[]'::jsonb,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists idx_legal_aid_apps_user_created
      on legal_aid_applications(user_id, created_at desc);

    create table if not exists lawyer_reviews (
      review_id text primary key,
      case_link_id text not null unique references case_workspaces(id) on delete cascade,
      lawyer_id text not null references registered_users(id) on delete cascade,
      client_id text not null references registered_users(id) on delete cascade,
      overall_rating integer not null check (overall_rating between 1 and 5),
      communication_rating integer not null check (communication_rating between 1 and 5),
      professionalism_rating integer not null check (professionalism_rating between 1 and 5),
      responsiveness_rating integer not null check (responsiveness_rating between 1 and 5),
      fee_transparency_rating integer not null check (fee_transparency_rating between 1 and 5),
      review_text text not null default '',
      show_client_name boolean not null default false,
      moderation_status text not null default 'published' check (moderation_status in ('published', 'reported', 'hidden_by_admin')),
      edited_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists idx_lawyer_reviews_lawyer
      on lawyer_reviews(lawyer_id, created_at desc);

    create table if not exists lawyer_review_reports (
      report_id text primary key,
      review_id text not null references lawyer_reviews(review_id) on delete cascade,
      reporter_user_id text not null references registered_users(id) on delete cascade,
      reason text not null,
      status text not null default 'open' check (status in ('open', 'dismissed', 'actioned')),
      reviewed_by text,
      moderator_note text not null default '',
      created_at timestamptz not null default now(),
      reviewed_at timestamptz
    );
  `);

  schemaEnsured = true;
}

export async function allocateUniqueUserCode(
  client: PoolClient,
  role: "citizen" | "lawyer"
): Promise<string> {
  const seqName = role === "lawyer" ? "seq_advocate_code" : "seq_citizen_code";
  const prefix = role === "lawyer" ? "AD" : "CA";
  const padLen = role === "lawyer" ? 3 : 4;

  // Collision-safe atomic allocation loop guarded against manually imported IDs
  for (let i = 0; i < 20; i++) {
    const seqRes = await client.query(`select nextval('${seqName}') as val`);
    const num = Number(seqRes.rows[0]?.val ?? 1);
    const candidate = `${prefix}${String(num).padStart(padLen, "0")}`;
    const existsRes = await client.query(
      `select 1 from registered_users where unique_code = $1`,
      [candidate]
    );
    if (existsRes.rowCount === 0) {
      return candidate;
    }
  }
  throw new Error("Unable to allocate unique user identification code.");
}
