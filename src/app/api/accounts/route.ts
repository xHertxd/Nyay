import { NextResponse } from "next/server";
import { getDbPool, persistUploadFileToVolume } from "@/lib/db";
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
    const usersRes = await pool.query(`
      select id, full_name, aadhaar_matched_name, aadhaar_last4, aadhaar_verified,
             verification_status, verification_rejection_reason, role, city,
             state_bar_council, bar_council_id, enrollment_year, enrollment_date,
             practice_areas, years_experience, bio, verified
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

    await pool.query(`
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
      )
    `);

    const staffRes = await pool.query(`
      select id, employee_name, designation, access_code, assigned_citizen_id,
             permissions, is_main_admin, is_active, created_by, created_at
      from staff_access_grants
      order by is_main_admin desc, created_at asc
    `);

    const logsRes = await pool.query(`
      select id, action, created_at
      from admin_audit_logs
      order by created_at desc
      limit 50
    `);

    const profiles: UserProfile[] = usersRes.rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      aadhaarMatchedName: r.aadhaar_matched_name,
      aadhaarLast4: String(r.aadhaar_last4).trim(),
      aadhaarVerified: r.aadhaar_verified,
      verificationStatus: r.verification_status,
      verificationRejectionReason: r.verification_rejection_reason ?? undefined,
      role: r.role,
      city: r.city,
      stateBarCouncil: r.state_bar_council ?? undefined,
      barCouncilId: r.bar_council_id ?? undefined,
      enrollmentYear: r.enrollment_year ?? undefined,
      enrollmentDate: r.enrollment_date ?? undefined,
      practiceAreas: r.practice_areas ?? [],
      yearsExperience: r.years_experience ?? undefined,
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

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false, reason: "no_database_url" });
  }

  try {
    const body = (await request.json()) as {
      profile: UserProfile;
      submission: VerificationSubmission;
    };

    const { profile, submission } = body;
    const aadhaarUploadId = `upl-${submission.id}-aadhaar`;
    const barUploadId = submission.barCertificateDocument
      ? `upl-${submission.id}-bar`
      : null;

    const aadhaarDiskPath = await persistUploadFileToVolume({
      fileId: aadhaarUploadId,
      fileName: submission.aadhaarDocument.fileName,
      dataUrl: submission.aadhaarDocument.dataUrl,
      previewText: submission.aadhaarDocument.previewText,
    });

    const barDiskPath =
      barUploadId && submission.barCertificateDocument
        ? await persistUploadFileToVolume({
            fileId: barUploadId,
            fileName: submission.barCertificateDocument.fileName,
            dataUrl: submission.barCertificateDocument.dataUrl,
            previewText: submission.barCertificateDocument.previewText,
          })
        : null;

    await pool.query("begin");
    try {
      await pool.query(
        `insert into registered_users (
          id, full_name, aadhaar_matched_name, aadhaar_last4, aadhaar_verified,
          verification_status, role, city, state_bar_council, bar_council_id,
          enrollment_year, enrollment_date, practice_areas, years_experience, bio, verified
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        on conflict (id) do nothing`,
        [
          profile.id,
          profile.fullName,
          profile.aadhaarMatchedName,
          profile.aadhaarLast4,
          false,
          "pending",
          profile.role,
          profile.city,
          profile.stateBarCouncil ?? null,
          profile.barCouncilId ?? null,
          profile.enrollmentYear ?? null,
          profile.enrollmentDate ?? null,
          profile.practiceAreas ?? [],
          profile.yearsExperience ?? null,
          profile.bio ?? null,
          false,
        ]
      );

      await pool.query(
        `insert into uploaded_files (
          id, owner_user_id, purpose, file_name, mime_type, size_bytes, storage_path, preview_text, data_url
        ) values ($1,$2,'aadhaar_copy',$3,$4,$5,$6,$7,$8)`,
        [
          aadhaarUploadId,
          profile.id,
          submission.aadhaarDocument.fileName,
          submission.aadhaarDocument.mimeType,
          submission.aadhaarDocument.sizeBytes,
          aadhaarDiskPath,
          submission.aadhaarDocument.previewText ?? null,
          submission.aadhaarDocument.dataUrl ?? null,
        ]
      );

      if (barUploadId && submission.barCertificateDocument) {
        await pool.query(
          `insert into uploaded_files (
            id, owner_user_id, purpose, file_name, mime_type, size_bytes, storage_path, preview_text, data_url
          ) values ($1,$2,'bar_certificate',$3,$4,$5,$6,$7,$8)`,
          [
            barUploadId,
            profile.id,
            submission.barCertificateDocument.fileName,
            submission.barCertificateDocument.mimeType,
            submission.barCertificateDocument.sizeBytes,
            barDiskPath,
            submission.barCertificateDocument.previewText ?? null,
            submission.barCertificateDocument.dataUrl ?? null,
          ]
        );
      }

      await pool.query(
        `insert into verification_submissions (
          id, user_id, role, entered_aadhaar_name, entered_aadhaar_last4, city,
          state_bar_council, bar_council_id, enrollment_date, practice_areas,
          aadhaar_upload_id, bar_cert_upload_id, status, submitted_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending',$13)`,
        [
          submission.id,
          profile.id,
          submission.role,
          submission.enteredAadhaarName,
          submission.enteredAadhaarLast4,
          submission.city,
          submission.stateBarCouncil ?? null,
          submission.barCouncilId ?? null,
          submission.enrollmentDate ?? null,
          submission.practiceAreas ?? [],
          aadhaarUploadId,
          barUploadId,
          submission.submittedAt,
        ]
      );

      await pool.query(
        `insert into admin_audit_logs (id, action) values ($1, $2)`,
        [
          `log-${Date.now()}`,
          `${
            submission.role === "lawyer" ? "Advocate" : "Member"
          } account application submitted by ${submission.enteredAadhaarName} (Aadhaar XXXX ${
            submission.enteredAadhaarLast4
          }).`,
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

export async function PATCH(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false });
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
