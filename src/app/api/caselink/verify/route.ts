import { NextResponse } from "next/server";
import crypto from "node:crypto";
import {
  checkRateLimit,
  getAuthenticatedDbUser,
  getClientIpHash,
  sha256Hex,
} from "@/lib/server/auth";
import { normalizeEmail, normalizePhone } from "@/lib/server/otp";

export async function POST(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "PostgreSQL (`DATABASE_URL`) is not configured." },
      { status: 503 }
    );
  }
  if (!user || user.role !== "citizen") {
    return NextResponse.json(
      { ok: false, error: "Only verified Citizens can verify CaseLink invitations." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and mobile OTP verification are mandatory." },
      { status: 403 }
    );
  }

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const rawCode = (body.code ?? "").trim().toUpperCase();
  if (!rawCode) {
    return NextResponse.json(
      { ok: false, error: "Enter the single-use CaseLink code from your advocate." },
      { status: 400 }
    );
  }

  const ipHash = getClientIpHash(request);
  const rl = await checkRateLimit(pool, `caselink_verify:${user.id}:${ipHash}`, 10, 900);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many CaseLink verification attempts. Retry in ${rl.retryAfterSeconds}s.`,
      },
      { status: 429 }
    );
  }

  const codeHash = sha256Hex(rawCode);
  const client = await pool.connect();

  try {
    await client.query("begin");

    // Lock expired invitations cleanly first
    await client.query(
      `update caselink_invitations
       set status = 'expired'
       where status = 'active' and expires_at <= now()`
    );

    // Match either by exact code_hash OR active invitation addressed to this Citizen's unique code
    const invRes = await client.query(
      `select * from caselink_invitations
       where code_hash = $1
          or (status = 'active' and upper(entered_citizen_code) = upper($2))
       order by case when code_hash = $1 then 0 else 1 end, created_at desc
       limit 1
       for update`,
      [codeHash, user.uniqueCode]
    );
    const inv = invRes.rows[0];

    if (!inv) {
      await client.query(
        `insert into caselink_verification_attempts (id, invitation_id, actor_user_id, matched, failure_reason, ip_hash)
         values ($1, null, $2, false, 'unknown_code', $3)`,
        [`att-${crypto.randomUUID().slice(0, 8)}`, user.id, ipHash]
      );
      await client.query("commit");
      return NextResponse.json(
        { ok: false, error: "Invalid or expired CaseLink invitation code." },
        { status: 404 }
      );
    }

    if (inv.status === "verified") {
      await client.query("rollback");
      return NextResponse.json(
        {
          ok: false,
          error:
            "This CaseLink invitation code has already been used and cannot establish duplicate connections.",
        },
        { status: 409 }
      );
    }

    if (inv.status === "invalidated") {
      await client.query("rollback");
      return NextResponse.json(
        {
          ok: false,
          error:
            "This invitation was permanently invalidated after 3 failed verification attempts. Request a new invitation from your advocate.",
        },
        { status: 403 }
      );
    }

    if (inv.status === "expired" || new Date(inv.expires_at).getTime() <= Date.now()) {
      await client.query(
        `update caselink_invitations set status = 'expired' where id = $1`,
        [inv.id]
      );
      await client.query("commit");
      return NextResponse.json(
        {
          ok: false,
          error: "This CaseLink invitation has expired. Ask your advocate to generate a fresh invitation.",
        },
        { status: 410 }
      );
    }

    // Strict ALL-5 exact verification check (zero partial matches!)
    const codeMatches = inv.code_hash === codeHash;
    const nameMatches =
      user.aadhaarMatchedName.trim().toLowerCase() ===
      String(inv.entered_citizen_name ?? "").trim().toLowerCase();
    const emailMatches =
      normalizeEmail(user.email ?? "") ===
      normalizeEmail(String(inv.entered_citizen_email ?? ""));
    const phoneMatches =
      normalizePhone(user.phone ?? "") ===
      normalizePhone(String(inv.entered_citizen_phone ?? ""));
    const uniqueIdMatches =
      user.uniqueCode.toUpperCase() ===
      String(inv.entered_citizen_code ?? "").trim().toUpperCase();

    const allMatched =
      codeMatches && nameMatches && emailMatches && phoneMatches && uniqueIdMatches;

    if (!allMatched) {
      const nextAttempts = Number(inv.failed_attempts) + 1;
      const invalidated = nextAttempts >= Number(inv.max_attempts || 3);

      await client.query(
        `update caselink_invitations
         set failed_attempts = $1,
             status = case when $2 then 'invalidated' else status end
         where id = $3`,
        [nextAttempts, invalidated, inv.id]
      );

      await client.query(
        `insert into caselink_verification_attempts (id, invitation_id, actor_user_id, matched, failure_reason, ip_hash)
         values ($1, $2, $3, false, $4, $5)`,
        [
          `att-${crypto.randomUUID().slice(0, 8)}`,
          inv.id,
          user.id,
          codeMatches ? "identity_details_mismatch" : "code_mismatch",
          ipHash,
        ]
      );

      await client.query("commit");

      const remaining = Math.max(0, Number(inv.max_attempts || 3) - nextAttempts);
      return NextResponse.json(
        {
          ok: false,
          invalidated,
          remainingAttempts: remaining,
          error: invalidated
            ? "Verification failed 3 times. This CaseLink invitation has been permanently invalidated (your account and existing cases remain intact). Ask your advocate for a new invitation."
            : `Verification failed: invitation code or registered identity details do not match. ${remaining} attempt${
                remaining === 1 ? "" : "s"
              } remaining before permanent invalidation.`,
        },
        { status: invalidated ? 403 : 400 }
      );
    }

    // All 5 verification criteria succeeded! Create dedicated authorized CaseLink workspace.
    const offerRes = inv.offer_id
      ? await client.query(
          `select id, title, case_type, specialty, anonymised_description, jurisdiction_city
           from case_offers where id = $1`,
          [inv.offer_id]
        )
      : null;
    const offer = offerRes?.rows[0];

    const caseId = `case-${crypto.randomUUID().slice(0, 8)}`;
    const caseReference = `CL/${new Date().getFullYear()}/${crypto
      .randomBytes(3)
      .toString("hex")
      .toUpperCase()}`;
    const title = offer?.title ?? `CaseLink Matter (${user.uniqueCode})`;
    const category = offer
      ? `${offer.case_type === "criminal" ? "Criminal" : "Civil"} · ${offer.specialty}`
      : "Legal Representation";

    await client.query(
      `insert into case_workspaces (
        id, offer_id, invitation_id, citizen_id, lawyer_id,
        case_reference, title, category, case_description, court_name,
        agreed_fee, case_status, connection_status,
        onboarding_acknowledged_by_citizen, onboarding_acknowledged_by_lawyer
      ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'Active','active',true,true)`,
      [
        caseId,
        inv.offer_id ?? null,
        inv.id,
        user.id,
        inv.lawyer_id,
        caseReference,
        title,
        category,
        offer?.anonymised_description ?? "Established via verified CaseLink invitation.",
        offer?.jurisdiction_city ?? user.city ?? "Jurisdictional Forum",
        inv.agreed_fee ?? 0,
      ]
    );

    await client.query(
      `insert into case_participants (id, case_id, user_id, role, access_level, consent_status)
       values
         ($1, $2, $3, 'citizen', 'full', 'granted'),
         ($4, $2, $5, 'lawyer', 'full', 'granted')`,
      [
        `cp-${crypto.randomUUID().slice(0, 8)}`,
        caseId,
        user.id,
        `cp-${crypto.randomUUID().slice(0, 8)}`,
        inv.lawyer_id,
      ]
    );

    await client.query(
      `update caselink_invitations
       set status = 'verified', verified_at = now(), established_case_id = $1, target_citizen_id = $2
       where id = $3`,
      [caseId, user.id, inv.id]
    );

    await client.query(
      `insert into caselink_verification_attempts (id, invitation_id, actor_user_id, matched, ip_hash)
       values ($1, $2, $3, true, $4)`,
      [`att-${crypto.randomUUID().slice(0, 8)}`, inv.id, user.id, ipHash]
    );

    await client.query(
      `insert into case_timeline (id, case_id, event_type, event_description, actor_id, metadata)
       values ($1, $2, 'caselink_verified', $3, $4, $5::jsonb)`,
      [
        `tl-${crypto.randomUUID().slice(0, 8)}`,
        caseId,
        `CaseLink verified by Citizen ${user.uniqueCode} using single-use invitation (${inv.code_hint}). Agreed fee: INR ${(inv.agreed_fee ?? 0).toLocaleString("en-IN")} / hearing.`,
        user.id,
        JSON.stringify({ agreedFee: inv.agreed_fee ?? 0, citizenCode: user.uniqueCode }),
      ]
    );

    await client.query(
      `insert into notifications (id, user_id, case_id, notification_type, title, content)
       values
         ($1, $2, $3, 'caselink_connected', 'CaseLink workspace created', $4),
         ($5, $6, $3, 'caselink_connected', 'CaseLink invitation verified', $4)`,
      [
        `notif-${crypto.randomUUID().slice(0, 8)}`,
        user.id,
        caseId,
        `Workspace ${caseReference} opened with agreed hearing fee INR ${(inv.agreed_fee ?? 0).toLocaleString("en-IN")}.`,
        `notif-${crypto.randomUUID().slice(0, 8)}`,
        inv.lawyer_id,
      ]
    );

    await client.query("commit");

    return NextResponse.json({
      ok: true,
      caseId,
      caseReference,
    });
  } catch (err) {
    await client.query("rollback");
    return NextResponse.json(
      {
        ok: false,
        error: `CaseLink verification failed: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
