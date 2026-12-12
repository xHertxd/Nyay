import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getDbPool, persistUploadFileToVolume } from "@/lib/db";
import { allocateUniqueUserCode, ensureDatabaseSchema } from "@/lib/server/schema";
import {
  checkRateLimit,
  getClientIpHash,
  hashPassword,
  setSessionCookie,
} from "@/lib/server/auth";
import {
  getOtpProviderStatus,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/server/otp";
import type { VerificationDocumentUpload } from "@/types/nyaya";

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    const config = getOtpProviderStatus();
    return NextResponse.json(
      {
        ok: false,
        error:
          "Registration requires a live PostgreSQL database (`DATABASE_URL`) and verified Email/Phone OTP records.",
        missingConfig: config.missing,
      },
      { status: 503 }
    );
  }

  let body: {
    role?: "citizen" | "lawyer";
    aadhaarMatchedName?: string;
    aadhaarLast4?: string;
    email?: string;
    phone?: string;
    password?: string;
    city?: string;
    jurisdiction?: string;
    aadhaarDocument?: VerificationDocumentUpload;
    // Advocate fields
    stateBarCouncil?: string;
    barCouncilId?: string;
    enrollmentDate?: string;
    lawyerCategory?: "civil" | "criminal" | "both";
    civilSpecialties?: string[];
    criminalSpecialties?: string[];
    qualifications?: string;
    yearsExperience?: number;
    feeMin?: number;
    feeMax?: number;
    publicContactEmail?: string;
    publicContactPhone?: string;
    bio?: string;
    barCertificateDocument?: VerificationDocumentUpload;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const role = body.role === "lawyer" ? "lawyer" : "citizen";
  const cleanName = (body.aadhaarMatchedName ?? "").replace(/^Adv\.\s*/i, "").trim();
  const cleanLast4 = (body.aadhaarLast4 ?? "").replace(/\D/g, "");
  const email = normalizeEmail(body.email ?? "");
  const phone = normalizePhone(body.phone ?? "");
  const password = (body.password ?? "").trim();
  const city = (body.city ?? "").trim();

  if (!cleanName || cleanLast4.length !== 4 || !city) {
    return NextResponse.json(
      { ok: false, error: "Full Aadhaar name, 4-digit Aadhaar ending, and city are required." },
      { status: 400 }
    );
  }
  if (!isValidEmail(email) || !isValidPhone(phone)) {
    return NextResponse.json(
      { ok: false, error: "Valid email address and mobile phone number are compulsory." },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json(
      { ok: false, error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }
  if (!body.aadhaarDocument?.fileName) {
    return NextResponse.json(
      { ok: false, error: "Aadhaar card copy upload is required." },
      { status: 400 }
    );
  }

  let civilSpecs: string[] = [];
  let criminalSpecs: string[] = [];
  let lawyerCat: "civil" | "criminal" | "both" | null = null;
  let feeMin: number | null = null;
  let feeMax: number | null = null;

  if (role === "lawyer") {
    if (!body.stateBarCouncil?.trim() || !body.barCouncilId?.trim()) {
      return NextResponse.json(
        { ok: false, error: "State Bar Council and enrolment number are required for advocates." },
        { status: 400 }
      );
    }
    if (!body.barCertificateDocument?.fileName) {
      return NextResponse.json(
        { ok: false, error: "Bar Council enrolment certificate upload is required for advocates." },
        { status: 400 }
      );
    }
    lawyerCat =
      body.lawyerCategory === "civil" ||
      body.lawyerCategory === "criminal" ||
      body.lawyerCategory === "both"
        ? body.lawyerCategory
        : null;
    if (!lawyerCat) {
      return NextResponse.json(
        { ok: false, error: "Advocates must select Civil Law, Criminal Law, or Both." },
        { status: 400 }
      );
    }
    civilSpecs = Array.isArray(body.civilSpecialties)
      ? body.civilSpecialties.map((s) => s.trim()).filter(Boolean)
      : [];
    criminalSpecs = Array.isArray(body.criminalSpecialties)
      ? body.criminalSpecialties.map((s) => s.trim()).filter(Boolean)
      : [];

    if ((lawyerCat === "civil" || lawyerCat === "both") && civilSpecs.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Select at least one Civil Law specialty." },
        { status: 400 }
      );
    }
    if ((lawyerCat === "criminal" || lawyerCat === "both") && criminalSpecs.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Select at least one Criminal Law specialty." },
        { status: 400 }
      );
    }

    feeMin =
      typeof body.feeMin === "number" && body.feeMin >= 0 ? Math.round(body.feeMin) : null;
    feeMax =
      typeof body.feeMax === "number" && body.feeMax >= 0 ? Math.round(body.feeMax) : feeMin;
    if (feeMin === null || feeMax === null || feeMin > feeMax) {
      return NextResponse.json(
        { ok: false, error: "Provide a valid hearing fee range (minimum <= maximum)." },
        { status: 400 }
      );
    }
  }

  try {
    await ensureDatabaseSchema(pool);
    const ipHash = getClientIpHash(request);
    const rl = await checkRateLimit(pool, `register:${ipHash}`, 10, 600);
    if (!rl.allowed) {
      return NextResponse.json(
        { ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    // Enforce verified Email OTP AND Phone OTP before completing registration
    const emailOtpRes = await pool.query(
      `select id from otp_verifications
       where channel = 'email' and target = $1 and verified_at is not null
         and verified_at > now() - interval '60 minutes'
       order by verified_at desc limit 1`,
      [email]
    );
    const phoneOtpRes = await pool.query(
      `select id from otp_verifications
       where channel = 'phone' and target = $1 and verified_at is not null
         and verified_at > now() - interval '60 minutes'
       order by verified_at desc limit 1`,
      [phone]
    );

    if (emailOtpRes.rowCount === 0 || phoneOtpRes.rowCount === 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Registration cannot complete until BOTH Email OTP and Mobile OTP have been verified.",
          emailVerified: (emailOtpRes.rowCount ?? 0) > 0,
          phoneVerified: (phoneOtpRes.rowCount ?? 0) > 0,
        },
        { status: 403 }
      );
    }

    const dupRes = await pool.query(
      `select id from registered_users where lower(email) = lower($1) or phone = $2`,
      [email, phone]
    );
    if ((dupRes.rowCount ?? 0) > 0) {
      return NextResponse.json(
        { ok: false, error: "An account with this email or mobile number already exists." },
        { status: 409 }
      );
    }

    const userId = `${role === "lawyer" ? "lawyer" : "citizen"}-${crypto.randomUUID().slice(0, 8)}`;
    const submissionId = `ver-${crypto.randomUUID().slice(0, 8)}`;
    const aadhaarUploadId = `upl-${submissionId}-aadhaar`;
    const barUploadId = body.barCertificateDocument
      ? `upl-${submissionId}-bar`
      : null;

    const aadhaarDiskPath = await persistUploadFileToVolume({
      fileId: aadhaarUploadId,
      fileName: body.aadhaarDocument.fileName,
      dataUrl: body.aadhaarDocument.dataUrl,
      previewText: body.aadhaarDocument.previewText,
    });
    const barDiskPath =
      barUploadId && body.barCertificateDocument
        ? await persistUploadFileToVolume({
            fileId: barUploadId,
            fileName: body.barCertificateDocument.fileName,
            dataUrl: body.barCertificateDocument.dataUrl,
            previewText: body.barCertificateDocument.previewText,
          })
        : null;

    const fullName = role === "lawyer" ? `Adv. ${cleanName}` : cleanName;
    const allSpecialties = Array.from(new Set([...civilSpecs, ...criminalSpecs]));
    const passwordHash = hashPassword(password);

    const client = await pool.connect();
    let uniqueCode = "";
    try {
      await client.query("begin");
      uniqueCode = await allocateUniqueUserCode(client, role);

      await client.query(
        `insert into registered_users (
          id, unique_code, full_name, aadhaar_matched_name, aadhaar_last4,
          email, phone, email_verified, phone_verified,
          aadhaar_verified, verification_status, role, city, jurisdiction,
          state_bar_council, bar_council_id, enrollment_year, enrollment_date,
          lawyer_category, civil_specialties, criminal_specialties, practice_areas,
          qualifications, years_experience, fee_min, fee_max,
          public_contact_email, public_contact_phone, bio, password_hash, verified
        ) values (
          $1,$2,$3,$4,$5,$6,$7,true,true,false,'pending',$8,$9,$10,
          $11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,false
        )`,
        [
          userId,
          uniqueCode,
          fullName,
          cleanName,
          cleanLast4,
          email,
          phone,
          role,
          city,
          body.jurisdiction?.trim() || city,
          role === "lawyer" ? body.stateBarCouncil?.trim() ?? null : null,
          role === "lawyer" ? body.barCouncilId?.trim() ?? null : null,
          role === "lawyer" && body.enrollmentDate
            ? Number(body.enrollmentDate.slice(0, 4))
            : null,
          role === "lawyer" ? body.enrollmentDate ?? null : null,
          lawyerCat,
          civilSpecs,
          criminalSpecs,
          allSpecialties,
          role === "lawyer" ? body.qualifications?.trim() ?? null : null,
          role === "lawyer" && typeof body.yearsExperience === "number"
            ? Math.max(0, body.yearsExperience)
            : null,
          feeMin,
          feeMax,
          role === "lawyer" ? body.publicContactEmail?.trim() || email : null,
          role === "lawyer" ? body.publicContactPhone?.trim() || phone : null,
          role === "lawyer" ? body.bio?.trim() ?? null : null,
          passwordHash,
        ]
      );

      await client.query(
        `insert into uploaded_files (
          id, owner_user_id, purpose, file_name, mime_type, size_bytes, storage_path, preview_text, data_url
        ) values ($1,$2,'aadhaar_copy',$3,$4,$5,$6,$7,$8)`,
        [
          aadhaarUploadId,
          userId,
          body.aadhaarDocument.fileName,
          body.aadhaarDocument.mimeType,
          body.aadhaarDocument.sizeBytes,
          aadhaarDiskPath,
          body.aadhaarDocument.previewText ?? null,
          body.aadhaarDocument.dataUrl ?? null,
        ]
      );

      if (barUploadId && body.barCertificateDocument) {
        await client.query(
          `insert into uploaded_files (
            id, owner_user_id, purpose, file_name, mime_type, size_bytes, storage_path, preview_text, data_url
          ) values ($1,$2,'bar_certificate',$3,$4,$5,$6,$7,$8)`,
          [
            barUploadId,
            userId,
            body.barCertificateDocument.fileName,
            body.barCertificateDocument.mimeType,
            body.barCertificateDocument.sizeBytes,
            barDiskPath,
            body.barCertificateDocument.previewText ?? null,
            body.barCertificateDocument.dataUrl ?? null,
          ]
        );
      }

      await client.query(
        `insert into verification_submissions (
          id, user_id, role, entered_aadhaar_name, entered_aadhaar_last4, city,
          state_bar_council, bar_council_id, enrollment_date, practice_areas,
          aadhaar_upload_id, bar_cert_upload_id, status
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending')`,
        [
          submissionId,
          userId,
          role,
          cleanName,
          cleanLast4,
          city,
          role === "lawyer" ? body.stateBarCouncil?.trim() ?? null : null,
          role === "lawyer" ? body.barCouncilId?.trim() ?? null : null,
          role === "lawyer" ? body.enrollmentDate ?? null : null,
          allSpecialties,
          aadhaarUploadId,
          barUploadId,
        ]
      );

      await client.query(
        `insert into admin_audit_logs (id, action) values ($1, $2)`,
        [
          `log-${crypto.randomUUID().slice(0, 8)}`,
          `Registered ${role === "lawyer" ? "Advocate" : "Citizen"} ${uniqueCode} (${cleanName}) with verified email & phone OTPs — awaiting document review.`,
        ]
      );

      await client.query("commit");
    } catch (err) {
      await client.query("rollback");
      throw err;
    } finally {
      client.release();
    }

    await setSessionCookie({ kind: "user", id: userId, role });

    return NextResponse.json({
      ok: true,
      user: {
        id: userId,
        uniqueCode,
        role,
        fullName,
        email,
        phone,
        emailVerified: true,
        phoneVerified: true,
        verificationStatus: "pending",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `Registration failed: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  }
}
