import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function PATCH(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "PostgreSQL (`DATABASE_URL`) is not configured." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (user.role !== "lawyer") {
    return NextResponse.json(
      { ok: false, error: "Only advocate accounts can edit advocate profiles." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      {
        ok: false,
        error: "Email and phone OTP verification required before managing profile.",
      },
      { status: 403 }
    );
  }

  let body: {
    lawyerCategory?: "civil" | "criminal" | "both";
    civilSpecialties?: string[];
    criminalSpecialties?: string[];
    qualifications?: string;
    yearsExperience?: number;
    city?: string;
    jurisdiction?: string;
    feeMin?: number | null;
    feeMax?: number | null;
    publicContactEmail?: string | null;
    publicContactPhone?: string | null;
    casesWon?: number | null;
    casesLost?: number | null;
    outcomeDefinitionNote?: string | null;
    bio?: string;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const cat =
    body.lawyerCategory === "civil" ||
    body.lawyerCategory === "criminal" ||
    body.lawyerCategory === "both"
      ? body.lawyerCategory
      : undefined;

  const civilSpecs = Array.isArray(body.civilSpecialties)
    ? body.civilSpecialties.map((s) => s.trim()).filter(Boolean)
    : undefined;
  const criminalSpecs = Array.isArray(body.criminalSpecialties)
    ? body.criminalSpecialties.map((s) => s.trim()).filter(Boolean)
    : undefined;

  if (cat && (cat === "civil" || cat === "both") && (!civilSpecs || civilSpecs.length === 0)) {
    return NextResponse.json(
      { ok: false, error: "Select at least one Civil Law specialty." },
      { status: 400 }
    );
  }
  if (cat && (cat === "criminal" || cat === "both") && (!criminalSpecs || criminalSpecs.length === 0)) {
    return NextResponse.json(
      { ok: false, error: "Select at least one Criminal Law specialty." },
      { status: 400 }
    );
  }

  const feeMin =
    typeof body.feeMin === "number" && body.feeMin >= 0 ? Math.round(body.feeMin) : null;
  const feeMax =
    typeof body.feeMax === "number" && body.feeMax >= 0 ? Math.round(body.feeMax) : feeMin;

  if (feeMin !== null && feeMax !== null && feeMin > feeMax) {
    return NextResponse.json(
      { ok: false, error: "Minimum fee per hearing cannot exceed maximum fee." },
      { status: 400 }
    );
  }

  if (
    (typeof body.casesWon === "number" || typeof body.casesLost === "number") &&
    !body.outcomeDefinitionNote?.trim()
  ) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Verified case outcome statistics require an explicit definition/record basis note.",
      },
      { status: 400 }
    );
  }

  const allPracticeAreas =
    civilSpecs || criminalSpecs
      ? Array.from(new Set([...(civilSpecs ?? []), ...(criminalSpecs ?? [])]))
      : undefined;

  await pool.query(
    `update registered_users
     set lawyer_category = coalesce($1, lawyer_category),
         civil_specialties = coalesce($2, civil_specialties),
         criminal_specialties = coalesce($3, criminal_specialties),
         practice_areas = coalesce($4, practice_areas),
         qualifications = coalesce($5, qualifications),
         years_experience = coalesce($6, years_experience),
         city = coalesce($7, city),
         jurisdiction = coalesce($8, jurisdiction),
         fee_min = $9,
         fee_max = $10,
         public_contact_email = $11,
         public_contact_phone = $12,
         cases_won = $13,
         cases_lost = $14,
         outcome_definition_note = $15,
         bio = coalesce($16, bio)
     where id = $17`,
    [
      cat ?? null,
      civilSpecs ?? null,
      criminalSpecs ?? null,
      allPracticeAreas ?? null,
      body.qualifications?.trim() ?? null,
      typeof body.yearsExperience === "number" ? Math.max(0, body.yearsExperience) : null,
      body.city?.trim() ?? null,
      body.jurisdiction?.trim() ?? null,
      feeMin,
      feeMax,
      body.publicContactEmail?.trim() || null,
      body.publicContactPhone?.trim() || null,
      typeof body.casesWon === "number" && body.casesWon >= 0 ? Math.round(body.casesWon) : null,
      typeof body.casesLost === "number" && body.casesLost >= 0 ? Math.round(body.casesLost) : null,
      body.outcomeDefinitionNote?.trim() || null,
      body.bio?.trim() ?? null,
      user.id,
    ]
  );

  return NextResponse.json({ ok: true });
}
