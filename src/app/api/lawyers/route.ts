import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";

export async function GET(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      lawyers: [],
      message: "Database not configured (`DATABASE_URL`).",
    });
  }

  try {
    await ensureDatabaseSchema(pool);
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim().toLowerCase();
    const category = (searchParams.get("category") ?? "all").toLowerCase();
    const specialty = (searchParams.get("specialty") ?? "").trim().toLowerCase();
    const minExp = Number(searchParams.get("minExp") ?? "0") || 0;
    const location = (searchParams.get("location") ?? "").trim().toLowerCase();
    const maxFeeParam = searchParams.get("maxFee");
    const maxFee = maxFeeParam ? Number(maxFeeParam) : null;
    const sort = searchParams.get("sort") ?? "name_asc";

    const res = await pool.query(`
      select id, unique_code, full_name, city, jurisdiction,
             state_bar_council, bar_council_id, enrollment_year, enrollment_date,
             lawyer_category, civil_specialties, criminal_specialties, practice_areas,
             qualifications, years_experience, fee_min, fee_max,
             public_contact_email, public_contact_phone,
             cases_won, cases_lost, outcome_definition_note, bio, verified
      from registered_users
      where role = 'lawyer'
        and email_verified = true
        and phone_verified = true
    `);

    let lawyers = res.rows.map((r) => ({
      id: r.id,
      uniqueCode: r.unique_code,
      fullName: r.full_name,
      city: r.city,
      jurisdiction: r.jurisdiction ?? r.city,
      stateBarCouncil: r.state_bar_council ?? undefined,
      barCouncilId: r.bar_council_id ?? undefined,
      enrollmentYear: r.enrollment_year ?? undefined,
      enrollmentDate: r.enrollment_date ?? undefined,
      lawyerCategory: r.lawyer_category ?? undefined,
      civilSpecialties: (r.civil_specialties ?? []) as string[],
      criminalSpecialties: (r.criminal_specialties ?? []) as string[],
      practiceAreas: (r.practice_areas ?? []) as string[],
      qualifications: r.qualifications ?? undefined,
      yearsExperience: r.years_experience ?? 0,
      feeMin: typeof r.fee_min === "number" ? r.fee_min : null,
      feeMax: typeof r.fee_max === "number" ? r.fee_max : null,
      publicContactEmail: r.public_contact_email ?? null,
      publicContactPhone: r.public_contact_phone ?? null,
      casesWon: typeof r.cases_won === "number" ? r.cases_won : null,
      casesLost: typeof r.cases_lost === "number" ? r.cases_lost : null,
      outcomeDefinitionNote: r.outcome_definition_note ?? null,
      bio: r.bio ?? "",
      verified: Boolean(r.verified),
    }));

    lawyers = lawyers.filter((l) => {
      if (q) {
        const hay = `${l.fullName} ${l.uniqueCode} ${l.bio} ${l.civilSpecialties.join(" ")} ${l.criminalSpecialties.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category === "civil") {
        if (l.lawyerCategory !== "civil" && l.lawyerCategory !== "both") return false;
      } else if (category === "criminal") {
        if (l.lawyerCategory !== "criminal" && l.lawyerCategory !== "both") return false;
      } else if (category === "both") {
        if (l.lawyerCategory !== "both") return false;
      }
      if (specialty) {
        const allSpecs = [...l.civilSpecialties, ...l.criminalSpecialties, ...l.practiceAreas].map((s) =>
          s.toLowerCase()
        );
        if (!allSpecs.some((s) => s.includes(specialty))) return false;
      }
      if (minExp > 0 && l.yearsExperience < minExp) return false;
      if (location) {
        const loc = `${l.city} ${l.jurisdiction}`.toLowerCase();
        if (!loc.includes(location)) return false;
      }
      if (maxFee !== null && !Number.isNaN(maxFee) && maxFee > 0) {
        const effectiveMin = l.feeMin ?? l.feeMax;
        if (effectiveMin === null || effectiveMin > maxFee) return false;
      }
      return true;
    });

    lawyers.sort((a, b) => {
      if (sort === "fee_asc") {
        return (a.feeMin ?? Number.MAX_SAFE_INTEGER) - (b.feeMin ?? Number.MAX_SAFE_INTEGER);
      }
      if (sort === "fee_desc") {
        return (b.feeMax ?? b.feeMin ?? -1) - (a.feeMax ?? a.feeMin ?? -1);
      }
      if (sort === "exp_desc") {
        return b.yearsExperience - a.yearsExperience;
      }
      return a.fullName.localeCompare(b.fullName);
    });

    return NextResponse.json({ connected: true, lawyers });
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        lawyers: [],
        error: err instanceof Error ? err.message : "Query error",
      },
      { status: 500 }
    );
  }
}
