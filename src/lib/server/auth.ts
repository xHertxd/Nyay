import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { Pool } from "pg";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import { getRuntimeEnv } from "@/lib/server/env";

const SESSION_COOKIE_NAME = "nyay_session";

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "nyay_local_ephemeral_dev_secret_change_in_production"
  );
}

export interface SessionPayload {
  kind: "user" | "admin";
  id: string;
  role: "citizen" | "lawyer" | "admin";
  exp: number;
}

export interface AuthenticatedDbUser {
  id: string;
  uniqueCode: string;
  role: "citizen" | "lawyer";
  fullName: string;
  aadhaarMatchedName: string;
  aadhaarLast4: string;
  email: string | null;
  phone: string | null;
  emailVerified: boolean;
  phoneVerified: boolean;
  verified: boolean;
  city: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+") && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhone(phone: string): boolean {
  return /^\+[1-9]\d{9,14}$/.test(phone);
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const fullPayload: SessionPayload = { ...payload, exp };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  payload: Omit<SessionPayload, "exp">
): Promise<void> {
  await getRuntimeEnv("SESSION_SECRET");
  const token = createSessionToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getActiveSessionFromCookies(): Promise<SessionPayload | null> {
  await getRuntimeEnv("SESSION_SECRET");
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getAuthenticatedDbUser(
  pool?: Pool | null
): Promise<{
  pool: Pool | null;
  session: SessionPayload | null;
  user: AuthenticatedDbUser | null;
}> {
  const activePool = pool ?? (await getDbPool());
  const session = await getActiveSessionFromCookies();
  if (!activePool || !session || session.kind !== "user") {
    return { pool: activePool, session, user: null };
  }

  await ensureDatabaseSchema(activePool);

  const res = await activePool.query(
    `select id, unique_code, role, full_name, aadhaar_matched_name, aadhaar_last4,
            email, phone, email_verified, phone_verified, verified, city
     from registered_users where id = $1`,
    [session.id]
  );

  const row = res.rows[0];
  if (!row) return { pool: activePool, session, user: null };

  return {
    pool: activePool,
    session,
    user: {
      id: row.id,
      uniqueCode: row.unique_code,
      role: row.role,
      fullName: row.full_name,
      aadhaarMatchedName: row.aadhaar_matched_name,
      aadhaarLast4: String(row.aadhaar_last4 ?? "").trim(),
      email: row.email ?? null,
      phone: row.phone ?? null,
      emailVerified: Boolean(row.email_verified),
      phoneVerified: Boolean(row.phone_verified),
      verified: Boolean(row.verified),
      city: row.city ?? "",
    },
  };
}

export async function checkRateLimit(
  pool: Pool,
  bucketKey: string,
  maxHits: number,
  windowSeconds: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  await ensureDatabaseSchema(pool);
  const res = await pool.query(
    `insert into rate_limit_buckets (bucket_key, hits, window_reset_at)
     values ($1, 1, now() + ($2 || ' seconds')::interval)
     on conflict (bucket_key) do update
       set hits = case
         when rate_limit_buckets.window_reset_at <= now() then 1
         else rate_limit_buckets.hits + 1
       end,
       window_reset_at = case
         when rate_limit_buckets.window_reset_at <= now()
           then now() + ($2 || ' seconds')::interval
         else rate_limit_buckets.window_reset_at
       end
     returning hits, extract(epoch from (window_reset_at - now())) as ttl`,
    [bucketKey, String(windowSeconds)]
  );

  const hits = Number(res.rows[0]?.hits ?? 1);
  const ttl = Math.max(1, Math.ceil(Number(res.rows[0]?.ttl ?? windowSeconds)));
  return {
    allowed: hits <= maxHits,
    retryAfterSeconds: ttl,
  };
}

export function getClientIpHash(request: Request): string {
  const fwd =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for") ||
    "unknown";
  return sha256Hex(fwd.split(",")[0].trim());
}
