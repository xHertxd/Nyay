import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import { getActiveSessionFromCookies } from "@/lib/server/auth";
import type {
  AdminAuditEntry,
  StaffAccessGrant,
  UserProfile,
  VerificationSubmission,
} from "@/types/nyaya";

export async function GET() {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      profiles: [],
      verificationSubmissions: [],
      adminAuditLogs: [],
      staffAccessGrants: [],
    });
  }

  try {
    await ensureDatabaseSchema(pool);
    const session = await getActiveSessionFromCookies();
    const isAdmin = session?.kind === "admin";

    const usersRes = await pool.query(`
      select id, unique_code, full_name, aadhaar_matched_name, aadhaar_last4,
             email, phone, email_verified, phone_verified,
             aadhaar_verified, verification_status, verification_rejection_reason,
             role, city, jurisdiction, state_bar_council, bar_council_id,
             enrollment_year, enrollment_date, lawyer_category,
             civil_specialties, criminal_specialties, practice_areas,
             qualifications, years_experience, fee_min, fee_max,
             public_contact_email, public_contact_phone,
             cases_won, cases_lost, outcome_definition_note, bio, verified
      from registered_users
      order by created_at asc
    `);

    const subsRes = await pool.query(`
      select vs.id, vs.user_id, vs.role, vs.entered_aadhaar_name, vs.entered_aadhaar_last4,
             vs.city, vs.state_bar_council, vs.bar_council_id, vs.enrollment_date,
             vs.practice_areas, vs.status, vs.admin_note, vs.reviewed_at, vs.submitted_at,
             af.file_name as aadhaar_file_name, af.mime_type as aadhaar_mime_type,
             af.size_bytes as aadhaar_size_bytes, af.preview_text as aadhaar_preview_text,
             af.data_url as aadhaar_data_url,
             bf.file_name as bar_file_name, bf.mime_type as bar_mime_type,
             bf.size_bytes as bar_size_bytes, bf.preview_text as bar_preview_text,
             bf.data_url as bar_data_url
      from verification_submissions vs
      join uploaded_files af on af.id = vs.aadhaar_upload_id
      left join uploaded_files bf on bf.id = vs.bar_cert_upload_id
      order by vs.submitted_at desc
    `);

    const staffRes = isAdmin
      ? await pool.query(`
          select id, employee_name, designation, access_code, password, assigned_citizen_id,
                 permissions, is_main_admin, is_active, created_by, created_at
          from staff_access_grants
          order by is_main_admin desc, created_at asc
        `)
      : { rows: [] };

    const logsRes = await pool.query(`
      select id, action, created_at
      from admin_audit_logs
      order by created_at desc
      limit 50
    `);

    const profiles: UserProfile[] = usersRes.rows.map((r) => ({
      id: r.id,
      uniqueCode: r.unique_code ?? undefined,
      fullName: r.full_name,
      aadhaarMatchedName: r.aadhaar_matched_name,
      aadhaarLast4: String(r.aadhaar_last4 ?? "").trim(),
      email: isAdmin || session?.id === r.id ? r.email ?? undefined : undefined,
      phone: isAdmin || session?.id === r.id ? r.phone ?? undefined : undefined,
      emailVerified: Boolean(r.email_verified),
      phoneVerified: Boolean(r.phone_verified),
      aadhaarVerified: r.aadhaar_verified,
      verificationStatus: r.verification_status,
      verificationRejectionReason: r.verification_rejection_reason ?? undefined,
      role: r.role,
      city: r.city,
      jurisdiction: r.jurisdiction ?? r.city,
      stateBarCouncil: r.state_bar_council ?? undefined,
      barCouncilId: r.bar_council_id ?? undefined,
      enrollmentYear: r.enrollment_year ?? undefined,
      enrollmentDate: r.enrollment_date ?? undefined,
      lawyerCategory: r.lawyer_category ?? undefined,
      civilSpecialties: r.civil_specialties ?? [],
      criminalSpecialties: r.criminal_specialties ?? [],
      practiceAreas: r.practice_areas ?? [],
      qualifications: r.qualifications ?? undefined,
      yearsExperience: r.years_experience ?? undefined,
      feeMin: typeof r.fee_min === "number" ? r.fee_min : undefined,
      feeMax: typeof r.fee_max === "number" ? r.fee_max : undefined,
      publicContactEmail: r.public_contact_email ?? undefined,
      publicContactPhone: r.public_contact_phone ?? undefined,
      casesWon: typeof r.cases_won === "number" ? r.cases_won : undefined,
      casesLost: typeof r.cases_lost === "number" ? r.cases_lost : undefined,
      outcomeDefinitionNote: r.outcome_definition_note ?? undefined,
      bio: r.bio ?? undefined,
      verified: r.verified,
    }));

    const verificationSubmissions: VerificationSubmission[] = subsRes.rows.map(
      (r) => ({
        id: r.id,
        userId: r.user_id,
        role: r.role,
        enteredAadhaarName: r.entered_aadhaar_name,
        enteredAadhaarLast4: String(r.entered_aadhaar_last4).trim(),
        city: r.city,
        stateBarCouncil: r.state_bar_council ?? undefined,
        barCouncilId: r.bar_council_id ?? undefined,
        enrollmentDate: r.enrollment_date ?? undefined,
        practiceAreas: r.practice_areas ?? [],
        aadhaarDocument: {
          fileName: r.aadhaar_file_name,
          mimeType: r.aadhaar_mime_type,
          sizeBytes: r.aadhaar_size_bytes,
          previewText: r.aadhaar_preview_text ?? undefined,
          dataUrl: r.aadhaar_data_url ?? undefined,
        },
        barCertificateDocument: r.bar_file_name
          ? {
              fileName: r.bar_file_name,
              mimeType: r.bar_mime_type,
              sizeBytes: r.bar_size_bytes,
              previewText: r.bar_preview_text ?? undefined,
              dataUrl: r.bar_data_url ?? undefined,
            }
          : undefined,
        status: r.status,
        adminNote: r.admin_note ?? undefined,
        reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : undefined,
        submittedAt: new Date(r.submitted_at).toISOString(),
      })
    );

    const adminAuditLogs: AdminAuditEntry[] = logsRes.rows.map((r) => ({
      id: r.id,
      action: r.action,
      timestamp: new Date(r.created_at).toISOString(),
    }));

    const staffAccessGrants: StaffAccessGrant[] = staffRes.rows.map((r) => ({
      id: r.id,
      employeeName: r.employee_name,
      designation: r.designation,
      accessCode: r.access_code,
      password: r.password ?? "NyayStaff@2026",
      assignedCitizenId: r.assigned_citizen_id,
      permissions: r.permissions ?? [],
      isMainAdmin: Boolean(r.is_main_admin),
      isActive: Boolean(r.is_active),
      createdBy: r.created_by,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    return NextResponse.json({
      connected: true,
      profiles,
      verificationSubmissions,
      adminAuditLogs,
      staffAccessGrants,
    });
  } catch {
    return NextResponse.json({
      connected: false,
      profiles: [],
      verificationSubmissions: [],
      adminAuditLogs: [],
      staffAccessGrants: [],
    });
  }
}

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "Account registration must go through /api/auth/register with verified Email and Mobile OTPs.",
    },
    { status: 403 }
  );
}

export async function PATCH(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false }, { status: 503 });
  }

  const session = await getActiveSessionFromCookies();
  if (!session || session.kind !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Forbidden: administrator authentication required." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      submissionId: string;
      decision: "approved" | "rejected";
      adminNote?: string;
    };

    const approved = body.decision === "approved";
    const subRes = await pool.query(
      `select user_id, role, entered_aadhaar_name, entered_aadhaar_last4, bar_council_id
       from verification_submissions where id = $1`,
      [body.submissionId]
    );
    const sub = subRes.rows[0];
    if (!sub) {
      return NextResponse.json({ persisted: false }, { status: 404 });
    }

    const note =
      body.adminNote?.trim() ||
      (approved
        ? "Entered details matched uploaded Aadhaar copy."
        : "Uploaded documents did not match entered details.");

    await pool.query("begin");
    try {
      await pool.query(
        `update verification_submissions
         set status = $1, admin_note = $2, reviewed_at = now()
         where id = $3`,
        [body.decision, note, body.submissionId]
      );

      await pool.query(
        `update registered_users
         set verified = $1, aadhaar_verified = $1, verification_status = $2,
             verification_rejection_reason = $3
         where id = $4`,
        [approved, body.decision, approved ? null : note, sub.user_id]
      );

      await pool.query(
        `insert into admin_audit_logs (id, action) values ($1, $2)`,
        [
          `log-${Date.now()}`,
          `Admin ${body.decision} ${
            sub.role === "lawyer" ? "Advocate" : "Member"
          } verification for ${sub.entered_aadhaar_name} (Aadhaar XXXX ${String(
            sub.entered_aadhaar_last4
          ).trim()}${sub.bar_council_id ? ` · Bar ${sub.bar_council_id}` : ""}).`,
        ]
      );

      await pool.query("commit");
    } catch (err) {
      await pool.query("rollback");
      throw err;
    }

    return NextResponse.json({ persisted: true });
  } catch {
    return NextResponse.json({ persisted: false }, { status: 500 });
  }
}
