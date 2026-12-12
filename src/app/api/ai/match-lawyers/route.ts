import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { ensureDatabaseSchema } from "@/lib/server/schema";
import { parseSmartSearchPrompt } from "@/lib/server/ai";

export async function POST(request: Request) {
  let body: { prompt?: string; budgetMax?: number | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const prompt = (body.prompt ?? "").trim();
  if (prompt.length < 5) {
    return NextResponse.json(
      {
        ok: false,
        error: "Enter a natural-language description (at least 5 characters) to search and match advocates.",
      },
      { status: 400 }
    );
  }

  const criteria = await parseSmartSearchPrompt(prompt);
  if (typeof body.budgetMax === "number" && body.budgetMax > 0) {
    criteria.budgetMax = Math.round(body.budgetMax);
  }

  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({
      ok: true,
      connected: false,
      criteria,
      matches: [],
      complianceNote:
        "Objective matching considers only practice category, specialties, jurisdiction, and fee range — never paid ranking or claims of legal superiority.",
    });
  }

  try {
    await ensureDatabaseSchema(pool);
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

    const matches = res.rows
      .map((r) => {
        const civilSpecialties: string[] = r.civil_specialties ?? [];
        const criminalSpecialties: string[] = r.criminal_specialties ?? [];
        const practiceAreas: string[] = r.practice_areas ?? [];
        const allSpecs = [...civilSpecialties, ...criminalSpecialties, ...practiceAreas].map((s) =>
          s.toLowerCase()
        );

        let score = 0;
        const reasons: string[] = [];

        if (criteria.classification !== "all") {
          if (
            r.lawyer_category === "both" ||
            r.lawyer_category === criteria.classification
          ) {
            score += 3;
            reasons.push(`Matches ${criteria.classification.toUpperCase()} practice category`);
          }
        }

        const matchedSpecs = criteria.specialties.filter((s) =>
          allSpecs.some((ls) => ls.includes(s.toLowerCase()))
        );
        if (matchedSpecs.length > 0) {
          score += matchedSpecs.length * 4;
          reasons.push(`Specialties: ${matchedSpecs.join(", ")}`);
        }

        if (criteria.location) {
          const locHay = `${r.city ?? ""} ${r.jurisdiction ?? ""}`.toLowerCase();
          if (locHay.includes(criteria.location.toLowerCase())) {
            score += 3;
            reasons.push(`Jurisdiction near ${criteria.location}`);
          }
        }

        if (criteria.budgetMax !== null && criteria.budgetMax > 0) {
          const minFee = typeof r.fee_min === "number" ? r.fee_min : null;
          if (minFee !== null && minFee <= criteria.budgetMax) {
            score += 2;
            reasons.push(
              `Within budget (INR ${minFee.toLocaleString("en-IN")}+ / hearing)`
            );
          } else if (minFee !== null && minFee > criteria.budgetMax) {
            score -= 2;
          }
        }

        const bioHay = `${r.full_name} ${r.bio ?? ""} ${allSpecs.join(" ")}`.toLowerCase();
        const kwHits = criteria.keywords.filter((kw) => bioHay.includes(kw));
        if (kwHits.length > 0) {
          score += Math.min(kwHits.length, 3);
        }

        return {
          lawyer: {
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
            civilSpecialties,
            criminalSpecialties,
            practiceAreas,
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
          },
          objectiveScore: score,
          compatibilityReasons: reasons,
        };
      })
      .filter((m) => m.objectiveScore > 0)
      .sort((a, b) => b.objectiveScore - a.objectiveScore);

    return NextResponse.json({
      ok: true,
      connected: true,
      criteria,
      matches,
      complianceNote:
        "Objective relevance indicators reflect only practice classification, specialties, jurisdiction, and declared fee ranges — never paid visibility or competence claims.",
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: `Smart matching failed: ${err instanceof Error ? err.message : "unknown"}`,
      },
      { status: 500 }
    );
  }
}
