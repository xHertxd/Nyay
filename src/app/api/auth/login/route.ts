import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import { normalizePhone } from "@/lib/server/otp";
import {
  checkRateLimit,
  getClientIpHash,
  setSessionCookie,
  verifyPassword,
} from "@/lib/server/auth";

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "PostgreSQL database (`DATABASE_URL`) is not configured. Live authentication requires database configuration.",
      },
      { status: 503 }
    );
  }

  let body: { identifier?: string; password?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const identifier = (body.identifier ?? "").trim();
  const password = (body.password ?? "").trim();
  if (!identifier || !password) {
    return NextResponse.json(
      { ok: false, error: "Identifier (email, user ID, or name) and password are required." },
      { status: 400 }
    );
  }

  try {
    await ensureDatabaseSchema(pool);
    const ipHash = getClientIpHash(request);
    const rl = await checkRateLimit(pool, `login:${ipHash}`, 15, 600);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `Too many login attempts. Retry in ${rl.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    // 1. Check staff/admin credential table first
    const staffRes = await pool.query(
      `select id, employee_name, designation, access_code, password, permissions, is_main_admin, is_active
       from staff_access_grants
       where upper(access_code) = upper($1)`,
      [identifier]
    );
    const staff = staffRes.rows[0];
    if (staff) {
      if (!staff.is_active) {
        return NextResponse.json(
          { ok: false, error: "Staff account is inactive." },
          { status: 403 }
        );
      }
      if (staff.password !== password) {
        return NextResponse.json(
          { ok: false, error: "Invalid credentials." },
          { status: 401 }
        );
      }
      await setSessionCookie({ kind: "admin", id: staff.id, role: "admin" });
      return NextResponse.json({
        ok: true,
        kind: "admin",
        adminGrant: {
          id: staff.id,
          employeeName: staff.employee_name,
          designation: staff.designation,
          accessCode: staff.access_code,
          permissions: staff.permissions ?? [],
          isMainAdmin: Boolean(staff.is_main_admin),
        },
      });
    }

    // 2. Check registered Citizen / Advocate accounts
    const normalizedPhone = normalizePhone(identifier);
    const userRes = await pool.query(
      `select id, unique_code, role, full_name, aadhaar_matched_name, aadhaar_last4,
              email, phone, email_verified, phone_verified, verified,
              verification_status, password_hash, password
       from registered_users
       where lower(email) = lower($1)
          or upper(unique_code) = upper($1)
          or lower(aadhaar_matched_name) = lower($1)
          or lower(full_name) = lower($1)
          or phone = $2
       limit 1`,
      [identifier, normalizedPhone]
    );
    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Invalid credentials." },
        { status: 401 }
      );
    }

    let passwordMatches = false;
    if (user.password_hash) {
      passwordMatches = verifyPassword(password, user.password_hash);
    } else if (user.password) {
      passwordMatches = user.password === password;
    }

    if (!passwordMatches) {
      return NextResponse.json(
        { ok: false, error: "Invalid credentials." },
        { status: 401 }
      );
    }

    await setSessionCookie({ kind: "user", id: user.id, role: user.role });

    return NextResponse.json({
      ok: true,
      kind: "user",
      user: {
        id: user.id,
        uniqueCode: user.unique_code,
        role: user.role,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        emailVerified: Boolean(user.email_verified),
        phoneVerified: Boolean(user.phone_verified),
        verified: Boolean(user.verified),
        verificationStatus: user.verification_status,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `Sign in failed: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  }
}
