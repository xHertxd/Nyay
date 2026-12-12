import crypto from "node:crypto";

export interface OtpProviderConfigStatus {
  databaseConfigured: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  missing: string[];
}

export function getOtpProviderStatus(): OtpProviderConfigStatus {
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const emailConfigured = Boolean(
    process.env.RESEND_API_KEY && process.env.OTP_FROM_EMAIL
  );
  const smsConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );

  const missing: string[] = [];
  if (!databaseConfigured) {
    missing.push("DATABASE_URL (PostgreSQL connection for OTP & account persistence)");
  }
  if (!emailConfigured) {
    missing.push("RESEND_API_KEY & OTP_FROM_EMAIL (Email OTP provider)");
  }
  if (!smsConfigured) {
    missing.push(
      "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN & TWILIO_FROM_NUMBER (SMS OTP provider)"
    );
  }

  return {
    databaseConfigured,
    emailConfigured,
    smsConfigured,
    missing,
  };
}

export function generateSecureOtp(): {
  otp: string;
  salt: string;
  otpHash: string;
} {
  const otp = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString("hex");
  const otpHash = hashOtp(otp, salt);
  return { otp, salt, otpHash };
}

export function hashOtp(otp: string, salt: string): string {
  return crypto
    .createHash("sha256")
    .update(`${salt}:${otp.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(otp: string, salt: string, storedHash: string): boolean {
  const computed = Buffer.from(hashOtp(otp, salt), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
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
  // Support standard 10-digit Indian mobile numbers cleanly -> E.164 +91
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

export async function dispatchEmailOtp(input: {
  to: string;
  otp: string;
  idempotencyKey?: string;
}): Promise<{ ok: boolean; emailId?: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM_EMAIL;
  if (!apiKey || !from) {
    return {
      ok: false,
      error: "Email OTP service is not configured (RESEND_API_KEY, OTP_FROM_EMAIL).",
    };
  }

  const maxAttempts = 3;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      };
      if (input.idempotencyKey) {
        headers["Idempotency-Key"] = input.idempotencyKey;
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: "NYAY Verification Code",
          text: `Your NYAY verification code is ${input.otp}. It expires in 10 minutes. Do not share this code with anyone.`,
        }),
      });

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { id?: string };
        return { ok: true, emailId: data.id };
      }

      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < maxAttempts - 1) {
        const retryAfterSec = Number(res.headers.get("retry-after") ?? "0");
        const delayMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 3000)
            : 400 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }

      const msg = await res.text().catch(() => "Email dispatch rejected");
      return { ok: false, error: `Email OTP delivery failed: ${msg}` };
    } catch (err) {
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
        continue;
      }
      return {
        ok: false,
        error: `Email OTP provider unreachable: ${err instanceof Error ? err.message : "unknown error"}`,
      };
    }
  }

  return { ok: false, error: "Email OTP delivery failed after retries." };
}

export async function dispatchPhoneOtp(input: {
  to: string;
  otp: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) {
    return {
      ok: false,
      error:
        "SMS OTP service is not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER).",
    };
  }

  try {
    const auth = Buffer.from(`${sid}:${token}`).toString("base64");
    const body = new URLSearchParams({
      To: input.to,
      From: from,
      Body: `Your NYAY mobile verification OTP is ${input.otp}. Valid for 10 minutes.`,
    });

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      }
    );

    if (!res.ok) {
      const msg = await res.text().catch(() => "SMS dispatch rejected");
      return { ok: false, error: `SMS OTP delivery failed: ${msg}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: `SMS OTP provider unreachable: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }
}
