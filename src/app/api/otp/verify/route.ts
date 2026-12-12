import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import {
  checkRateLimit,
  getAuthenticatedDbUser,
  getClientIpHash,
} from "@/lib/server/auth";
import {
  normalizeEmail,
  normalizePhone,
  verifyOtpHash,
} from "@/lib/server/otp";

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json(
      {
        ok: false,
        error: "Database is not configured (`DATABASE_URL` missing).",
      },
      { status: 503 }
    );
  }

  let body: { channel?: string; target?: string; otp?: string };
  try {
    body = (await request.json()) as {
      channel?: string;
      target?: string;
      otp?: string;
    };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const channel = body.channel === "phone" ? "phone" : body.channel === "email" ? "email" : null;
  const code = (body.otp ?? "").trim();
  if (!channel || !body.target?.trim() || !/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { ok: false, error: "Valid channel, contact, and 6-digit OTP are required." },
      { status: 400 }
    );
  }

  const normalized =
    channel === "email"
      ? normalizeEmail(body.target)
      : normalizePhone(body.target);

  try {
    await ensureDatabaseSchema(pool);
    const ipHash = getClientIpHash(request);

    const rl = await checkRateLimit(
      pool,
      `otp_verify:${ipHash}:${channel}:${normalized}`,
      10,
      600
    );
    if (!rl.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Too many verification attempts. Try again in ${rl.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    const otpRes = await pool.query(
      `select id, user_id, otp_hash, otp_salt, attempts, max_attempts,
              expires_at, verified_at, locked
       from otp_verifications
       where channel = $1 and target = $2
       order by created_at desc limit 1`,
      [channel, normalized]
    );
    const record = otpRes.rows[0];
    if (!record) {
      return NextResponse.json(
        { ok: false, error: "No active OTP request found. Request a new OTP." },
        { status: 404 }
      );
    }
    if (record.verified_at) {
      return NextResponse.json({
        ok: true,
        alreadyVerified: true,
        channel,
        target: normalized,
      });
    }
    if (record.locked || record.attempts >= record.max_attempts) {
      return NextResponse.json(
        {
          ok: false,
          error: "Maximum OTP attempts exceeded. Request a new OTP.",
        },
        { status: 403 }
      );
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await pool.query(`update otp_verifications set locked = true where id = $1`, [
        record.id,
      ]);
      return NextResponse.json(
        { ok: false, error: "OTP has expired. Request a new OTP." },
        { status: 410 }
      );
    }

    const matched = verifyOtpHash(code, record.otp_salt, record.otp_hash);
    if (!matched) {
      const nextAttempts = Number(record.attempts) + 1;
      const shouldLock = nextAttempts >= Number(record.max_attempts);
      await pool.query(
        `update otp_verifications set attempts = $1, locked = $2 where id = $3`,
        [nextAttempts, shouldLock, record.id]
      );
      const remaining = Math.max(0, Number(record.max_attempts) - nextAttempts);
      return NextResponse.json(
        {
          ok: false,
          error: shouldLock
            ? "Incorrect OTP. Maximum attempts reached; request a new OTP."
            : `Incorrect OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
          remainingAttempts: remaining,
        },
        { status: 400 }
      );
    }

    // Verified cleanly — also update logged-in migrating user if present
    await pool.query("begin");
    try {
      await pool.query(
        `update otp_verifications set verified_at = now() where id = $1`,
        [record.id]
      );

      const authUser = await getAuthenticatedDbUser(pool);
      const targetUserId = authUser.user?.id ?? record.user_id;
      if (targetUserId) {
        if (channel === "email") {
          await pool.query(
            `update registered_users set email = $1, email_verified = true where id = $2`,
            [normalized, targetUserId]
          );
        } else {
          await pool.query(
            `update registered_users set phone = $1, phone_verified = true where id = $2`,
            [normalized, targetUserId]
          );
        }
      }

      await pool.query("commit");
    } catch (err) {
      await pool.query("rollback");
      throw err;
    }

    return NextResponse.json({
      ok: true,
      channel,
      target: normalized,
      verificationId: record.id,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `OTP verification failed: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  }
}
