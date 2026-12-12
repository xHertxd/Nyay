import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import {
  checkRateLimit,
  getAuthenticatedDbUser,
  getClientIpHash,
} from "@/lib/server/auth";
import {
  dispatchEmailOtp,
  dispatchPhoneOtp,
  generateSecureOtp,
  getOtpProviderStatus,
  isValidEmail,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
} from "@/lib/server/otp";

export async function POST(request: Request) {
  const config = getOtpProviderStatus();
  const pool = await getDbPool();

  let body: { channel?: string; target?: string; purpose?: string };
  try {
    body = (await request.json()) as {
      channel?: string;
      target?: string;
      purpose?: string;
    };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const channel = body.channel === "phone" ? "phone" : body.channel === "email" ? "email" : null;
  if (!channel || !body.target?.trim()) {
    return NextResponse.json(
      { ok: false, error: "Channel ('email' or 'phone') and target contact are required." },
      { status: 400 }
    );
  }

  const normalized =
    channel === "email"
      ? normalizeEmail(body.target)
      : normalizePhone(body.target);

  if (channel === "email" && !isValidEmail(normalized)) {
    return NextResponse.json(
      { ok: false, error: "Provide a valid email address." },
      { status: 400 }
    );
  }
  if (channel === "phone" && !isValidPhone(normalized)) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Provide a valid mobile number (10 digits or E.164 format e.g. +9198XXXXXXXX).",
      },
      { status: 400 }
    );
  }

  // Strictly block fake OTP sends when DB or external OTP providers are not configured
  if (!pool) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "OTP persistence requires PostgreSQL (`DATABASE_URL`). Cannot issue OTP without backend storage.",
        missingConfig: config.missing,
      },
      { status: 503 }
    );
  }

  if (channel === "email" && !config.emailConfigured) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Email OTP provider is not configured. Set RESEND_API_KEY and OTP_FROM_EMAIL in server environment variables.",
        missingConfig: ["RESEND_API_KEY", "OTP_FROM_EMAIL"],
      },
      { status: 503 }
    );
  }

  if (channel === "phone" && !config.smsConfigured) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "SMS OTP provider is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in server environment variables.",
        missingConfig: [
          "TWILIO_ACCOUNT_SID",
          "TWILIO_AUTH_TOKEN",
          "TWILIO_FROM_NUMBER",
        ],
      },
      { status: 503 }
    );
  }

  try {
    await ensureDatabaseSchema(pool);
    const ipHash = getClientIpHash(request);

    // Rate limit per IP + channel + target (max 5 sends per 10 minutes)
    const rl = await checkRateLimit(
      pool,
      `otp_send:${ipHash}:${channel}:${normalized}`,
      5,
      600
    );
    if (!rl.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Rate limit exceeded. Try again in ${rl.retryAfterSeconds}s.`,
          retryAfterSeconds: rl.retryAfterSeconds,
        },
        { status: 429 }
      );
    }

    // Enforce 60-second resend cooldown on latest active OTP for this target
    const recentRes = await pool.query(
      `select extract(epoch from (resend_available_at - now())) as cooldown
       from otp_verifications
       where channel = $1 and target = $2 and verified_at is null and locked = false
       order by created_at desc limit 1`,
      [channel, normalized]
    );
    const cooldown = Number(recentRes.rows[0]?.cooldown ?? 0);
    if (cooldown > 0) {
      return NextResponse.json(
        {
          ok: false,
          error: `Please wait ${Math.ceil(cooldown)}s before requesting another OTP.`,
          cooldownSeconds: Math.ceil(cooldown),
        },
        { status: 429 }
      );
    }

    const { otp, salt, otpHash } = generateSecureOtp();
    const authUser = await getAuthenticatedDbUser(pool);
    const purpose = body.purpose === "migration" ? "migration" : "registration";
    const otpId = `otp-${crypto.randomUUID()}`;

    await pool.query(
      `insert into otp_verifications (
        id, user_id, channel, target, purpose, otp_hash, otp_salt,
        attempts, max_attempts, expires_at, resend_available_at
      ) values (
        $1, $2, $3, $4, $5, $6, $7, 0, 5,
        now() + interval '10 minutes',
        now() + interval '60 seconds'
      )`,
      [
        otpId,
        authUser.user?.id ?? null,
        channel,
        normalized,
        purpose,
        otpHash,
        salt,
      ]
    );

    const dispatch =
      channel === "email"
        ? await dispatchEmailOtp({ to: normalized, otp, idempotencyKey: otpId })
        : await dispatchPhoneOtp({ to: normalized, otp });

    if (!dispatch.ok) {
      await pool.query(`delete from otp_verifications where id = $1`, [otpId]);
      return NextResponse.json(
        { ok: false, error: dispatch.error ?? "Failed to dispatch OTP." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      channel,
      target: normalized,
      expiresInSeconds: 600,
      cooldownSeconds: 60,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `OTP dispatch error: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  }
}
