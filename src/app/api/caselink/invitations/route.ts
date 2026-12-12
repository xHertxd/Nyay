import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { checkRateLimit, getAuthenticatedDbUser, getClientIpHash, sha256Hex } from "@/lib/server/auth";
import { normalizeEmail, normalizePhone } from "@/lib/server/otp";

function generateInvitationCode(): string {
  const bytes = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `NYL-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}-${bytes.slice(8, 12)}`;
}

export async function GET() {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      invitations: [],
      message: "Database not configured (`DATABASE_URL`).",
    });
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and phone OTP verification required." },
      { status: 403 }
    );
  }

  // Expire outdated active invitations gracefully
  await pool.query(
    `update caselink_invitations
     set status = 'expired'
     where status = 'active' and expires_at <= now()`
  );

  if (user.role === "lawyer") {
    const res = await pool.query(
      `select id, offer_id, entered_citizen_name, entered_citizen_code, agreed_fee,
              code_hint, failed_attempts, max_attempts, status, expires_at,
              verified_at, established_case_id, created_at
       from caselink_invitations
       where lawyer_id = $1
       order by created_at desc`,
      [user.id]
    );
    return NextResponse.json({
      connected: true,
      invitations: res.rows.map((r) => ({
        id: r.id,
        offerId: r.offer_id,
        enteredCitizenName: r.entered_citizen_name,
        enteredCitizenCode: r.entered_citizen_code,
        agreedFee: r.agreed_fee,
        codeHint: r.code_hint,
        failedAttempts: r.failed_attempts,
        maxAttempts: r.max_attempts,
        status: r.status,
        expiresAt: new Date(r.expires_at).toISOString(),
        verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : null,
        establishedCaseId: r.established_case_id,
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  }

  // Citizen sees only redacted invitation status targeted to their permanent CAXXXXX code (never plaintext code!)
  const res = await pool.query(
    `select ci.id, ci.offer_id, ci.agreed_fee, ci.failed_attempts, ci.max_attempts,
            ci.status, ci.expires_at, ci.verified_at, ci.established_case_id, ci.created_at,
            lu.full_name as lawyer_name, lu.unique_code as lawyer_code
     from caselink_invitations ci
     join registered_users lu on lu.id = ci.lawyer_id
     where upper(ci.entered_citizen_code) = upper($1)
     order by ci.created_at desc`,
    [user.uniqueCode]
  );

  return NextResponse.json({
    connected: true,
    invitations: res.rows.map((r) => ({
      id: r.id,
      offerId: r.offer_id,
      lawyerName: r.lawyer_name,
      lawyerCode: r.lawyer_code,
      agreedFee: r.agreed_fee,
      failedAttempts: r.failed_attempts,
      maxAttempts: r.max_attempts,
      status: r.status,
      expiresAt: new Date(r.expires_at).toISOString(),
      verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : null,
      establishedCaseId: r.established_case_id,
      createdAt: new Date(r.created_at).toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "PostgreSQL (`DATABASE_URL`) is not configured." },
      { status: 503 }
    );
  }
  if (!user || user.role !== "lawyer") {
    return NextResponse.json(
      { ok: false, error: "Only verified Advocates can initiate CaseLink invitations." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and phone OTP verification required." },
      { status: 403 }
    );
  }

  let body: {
    offerId?: string | null;
    citizenName?: string;
    citizenEmail?: string;
    citizenPhone?: string;
    citizenCode?: string;
    agreedFee?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const offerId = (body.offerId ?? "").trim();
  const citizenName = (body.citizenName ?? "").trim();
  const citizenEmail = normalizeEmail(body.citizenEmail ?? "");
  const citizenPhone = normalizePhone(body.citizenPhone ?? "");
  const citizenCode = (body.citizenCode ?? "").trim().toUpperCase();

  if (!offerId) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "CaseLink verification codes can only be issued after chatting on an anonymous request and obtaining citizen acceptance.",
      },
      { status: 400 }
    );
  }

  if (!citizenName || !citizenEmail || !citizenPhone || !/^CA\d{5,}$/.test(citizenCode)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Enter the citizen's full name, email, mobile number, and CAXXXXX unique identification code.",
      },
      { status: 400 }
    );
  }

  const offerCheckRes = await pool.query(
    `select o.id, o.status, o.selected_lawyer_id, o.proposed_fee,
            r.proposed_fee as chosen_fee,
            (select count(*)::int from case_offer_messages m where m.offer_id = o.id and m.lawyer_id = $2) as chat_count
     from case_offers o
     left join case_offer_responses r on r.offer_id = o.id and r.lawyer_id = $2 and r.status = 'chosen'
     where o.id = $1`,
    [offerId, user.id]
  );
  const offerRow = offerCheckRes.rows[0];
  if (!offerRow || offerRow.status !== "selected" || offerRow.selected_lawyer_id !== user.id) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "The citizen must chat with you on this anonymous request and click Accept before you can issue a CaseLink verification code.",
      },
      { status: 403 }
    );
  }
  if (Number(offerRow.chat_count ?? 0) === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "A pre-CaseLink consultation chat on the anonymous request is required before generating a CaseLink code.",
      },
      { status: 403 }
    );
  }

  const agreedFee =
    typeof offerRow.chosen_fee === "number"
      ? offerRow.chosen_fee
      : typeof offerRow.proposed_fee === "number"
      ? offerRow.proposed_fee
      : 0;

  const ipHash = getClientIpHash(request);
  const rl = await checkRateLimit(pool, `caselink_create:${user.id}:${ipHash}`, 10, 900);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Invitation generation rate limit reached. Retry in ${rl.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  // Prevent duplicate active invitations for the same offer or advocate+citizen code
  const dupRes = await pool.query(
    `select id from caselink_invitations
     where lawyer_id = $1
       and upper(entered_citizen_code) = upper($2)
       and status = 'active'
       and expires_at > now()
       and offer_id = $3`,
    [user.id, citizenCode, offerId]
  );
  if ((dupRes.rowCount ?? 0) > 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "An active CaseLink invitation already exists for this citizen. Complete or wait for expiry/invalidation before issuing another.",
      },
      { status: 409 }
    );
  }

  const citizenLookup = await pool.query(
    `select id from registered_users where upper(unique_code) = upper($1) and role = 'citizen'`,
    [citizenCode]
  );
  const targetCitizenId = citizenLookup.rows[0]?.id ?? null;

  const rawCode = generateInvitationCode();
  const codeHash = sha256Hex(rawCode);
  const codeHint = `${rawCode.slice(0, 8)}-****`;
  const invId = `inv-${crypto.randomUUID().slice(0, 8)}`;
  const expiryHours = Math.max(
    1,
    Number(process.env.CASELINK_INVITE_EXPIRY_HOURS ?? "48") || 48
  );

  await pool.query(
    `insert into caselink_invitations (
      id, offer_id, lawyer_id, target_citizen_id,
      entered_citizen_name, entered_citizen_email, entered_citizen_phone, entered_citizen_code,
      agreed_fee, code_hash, code_hint, failed_attempts, max_attempts, status, expires_at
    ) values (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,0,3,'active', now() + ($12 || ' hours')::interval
    )`,
    [
      invId,
      offerId,
      user.id,
      targetCitizenId,
      citizenName,
      citizenEmail,
      citizenPhone,
      citizenCode,
      agreedFee,
      codeHash,
      codeHint,
      String(expiryHours),
    ]
  );

  return NextResponse.json({
    ok: true,
    invitationId: invId,
    code: rawCode,
    codeHint,
    expiresInHours: expiryHours,
  });
}
