-- NYAY Docker PostgreSQL Database Schema
-- Stores registered users (Aadhaar-matched names), verification submissions,
-- uploaded Aadhaar/Bar/case documents, and administrative audit logs.

create table if not exists registered_users (
  id text primary key,
  full_name text not null,
  aadhaar_matched_name text not null,
  aadhaar_last4 char(4) not null,
  aadhaar_verified boolean not null default false,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'approved', 'rejected')),
  verification_rejection_reason text,
  role text not null check (role in ('citizen', 'lawyer')),
  city text not null,
  state_bar_council text,
  bar_council_id text,
  enrollment_year integer,
  enrollment_date text,
  practice_areas text[] not null default '{}',
  years_experience integer,
  bio text,
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists uploaded_files (
  id text primary key,
  owner_user_id text references registered_users(id) on delete set null,
  case_id text,
  purpose text not null check (purpose in ('aadhaar_copy', 'bar_certificate', 'case_attachment')),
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

create index if not exists idx_uploaded_files_owner on uploaded_files(owner_user_id);
create index if not exists idx_uploaded_files_case on uploaded_files(case_id);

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

create index if not exists idx_verification_status on verification_submissions(status, submitted_at desc);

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
  assigned_citizen_id text not null default 'any',
  permissions text[] not null default '{}',
  is_main_admin boolean not null default false,
  is_active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default now()
);

-- Seed verified baseline accounts & pending inspection records
insert into registered_users (
  id, full_name, aadhaar_matched_name, aadhaar_last4, aadhaar_verified, verification_status,
  role, city, state_bar_council, bar_council_id, enrollment_year, enrollment_date,
  practice_areas, years_experience, bio, verified
) values
  (
    'citizen-ananya', 'Ananya Sharma', 'Ananya Sharma', '4821', true, 'approved',
    'citizen', 'New Delhi', null, null, null, null, '{}', null, null, true
  ),
  (
    'lawyer-vikram', 'Adv. Vikramaditya Rao', 'Vikramaditya Rao', '7390', true, 'approved',
    'lawyer', 'New Delhi', 'Bar Council of Delhi', 'D/2847/2014', 2014, '2014-07-18',
    array['Consumer Protection', 'Civil Recovery', 'Real Estate (RERA)'], 12,
    'Practises before the Delhi High Court, District Consumer Commissions, and UP RERA on housing delay, civil recovery, and contract matters.', true
  ),
  (
    'lawyer-meera', 'Adv. Meera Nair', 'Meera Nair', '1954', true, 'approved',
    'lawyer', 'Bengaluru', 'Karnataka State Bar Council', 'KAR/1942/2017', 2017, '2017-08-11',
    array['Tenancy & Property', 'Employment Disputes', 'Commercial Contracts'], 9,
    'Civil and employment counsel focusing on commercial leases, gratuity claims, and MSME contract enforcement.', true
  ),
  (
    'lawyer-siddharth-pending', 'Adv. Siddharth Kulkarni', 'Siddharth Kulkarni', '6109', false, 'pending',
    'lawyer', 'Mumbai', 'Bar Council of Maharashtra & Goa', 'MAH/3188/2016', 2016, '2016-09-05',
    array['Civil Recovery', 'Commercial Contracts'], 10,
    'Civil and commercial litigation counsel in Mumbai.', false
  ),
  (
    'citizen-rohan-pending', 'Rohan Malhotra', 'Rohan Malhotra', '9245', false, 'pending',
    'citizen', 'Chandigarh', null, null, null, null, '{}', null, null, false
  )
on conflict (id) do nothing;

insert into uploaded_files (
  id, owner_user_id, purpose, file_name, mime_type, size_bytes, preview_text
) values
  (
    'upl-aadhaar-siddharth', 'lawyer-siddharth-pending', 'aadhaar_copy',
    'Aadhaar_Siddharth_Kulkarni_Masked.pdf', 'application/pdf', 214000,
    E'UIDAI e-Aadhaar Extract (Masked)\nName: Siddharth Kulkarni\nAadhaar Ending: XXXX XXXX 6109\nAddress: Dadar West, Mumbai, Maharashtra'
  ),
  (
    'upl-bar-siddharth', 'lawyer-siddharth-pending', 'bar_certificate',
    'BCMG_Certificate_of_Practice_MAH3188.pdf', 'application/pdf', 342000,
    E'BAR COUNCIL OF MAHARASHTRA & GOA\nCertificate of Enrolment & Practice\nAdvocate: Siddharth Kulkarni\nEnrolment No: MAH/3188/2016\nDate of Enrolment: 05 Sep 2016'
  ),
  (
    'upl-aadhaar-rohan', 'citizen-rohan-pending', 'aadhaar_copy',
    'Aadhaar_Rohan_Malhotra_Masked.pdf', 'application/pdf', 186000,
    E'UIDAI e-Aadhaar Extract (Masked)\nName: Rohan Malhotra\nAadhaar Ending: XXXX XXXX 9245\nCity: Sector 17, Chandigarh'
  )
on conflict (id) do nothing;

insert into verification_submissions (
  id, user_id, role, entered_aadhaar_name, entered_aadhaar_last4, city,
  state_bar_council, bar_council_id, enrollment_date, practice_areas,
  aadhaar_upload_id, bar_cert_upload_id, status, submitted_at
) values
  (
    'ver-pending-adv-1', 'lawyer-siddharth-pending', 'lawyer', 'Siddharth Kulkarni', '6109', 'Mumbai',
    'Bar Council of Maharashtra & Goa', 'MAH/3188/2016', '2016-09-05',
    array['Civil Recovery', 'Commercial Contracts'],
    'upl-aadhaar-siddharth', 'upl-bar-siddharth', 'pending', '2026-12-10T11:20:00Z'
  ),
  (
    'ver-pending-mem-1', 'citizen-rohan-pending', 'citizen', 'Rohan Malhotra', '9245', 'Chandigarh',
    null, null, null, '{}',
    'upl-aadhaar-rohan', null, 'pending', '2026-12-11T16:40:00Z'
  )
on conflict (id) do nothing;

insert into admin_audit_logs (id, action, created_at) values
  ('log-1', 'Verified Aadhaar (XXXX 7390) & Bar Council record D/2847/2014 for Adv. Vikramaditya Rao.', '2026-11-12T09:00:00Z'),
  ('log-2', 'Verified Aadhaar name match (XXXX 4821) for member Ananya Sharma.', '2026-11-12T09:05:00Z')
on conflict (id) do nothing;

insert into staff_access_grants (
  id, employee_name, designation, access_code, assigned_citizen_id, permissions,
  is_main_admin, is_active, created_by, created_at
) values
  (
    'staff-main-admin', 'Hemang Luthra', 'Main Big Admin', 'NYAY-MAIN-2026', 'any',
    array['aadhaar_bar_inspection', 'user_directory', 'audit_logs', 'forum_moderation', 'case_oversight', 'manage_staff_codes'],
    true, true, 'System Root', '2026-11-01T09:00:00Z'
  ),
  (
    'staff-kyc-officer', 'Kavya Iyer', 'KYC & Bar Verification Officer', 'NYAY-KYC-402', 'citizen-ananya',
    array['aadhaar_bar_inspection', 'user_directory'],
    false, true, 'Hemang Luthra (Main Big Admin)', '2026-11-15T10:30:00Z'
  ),
  (
    'staff-compliance-lead', 'Devansh Kapoor', 'Compliance & Forum Officer', 'NYAY-COMP-718', 'any',
    array['audit_logs', 'forum_moderation', 'case_oversight'],
    false, true, 'Hemang Luthra (Main Big Admin)', '2026-11-20T14:15:00Z'
  )
on conflict (id) do nothing;
