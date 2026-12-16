import { NextResponse } from "next/server";

export interface LegalAidAssessmentInput {
  stateUt?: string;
  matterForum?: "district_or_state" | "high_court" | "supreme_court";
  isWomanOrChild?: boolean;
  isScOrSt?: boolean;
  hasDisability?: boolean;
  isIndustrialWorkman?: boolean;
  isInCustody?: boolean;
  isDisasterOrTraffickingVictim?: boolean;
  isSeniorCitizen?: boolean;
  annualIncomeInr?: number | null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LegalAidAssessmentInput;

    const stateUt = (body.stateUt ?? "Your State / UT").trim() || "Your State / UT";
    const matterForum = body.matterForum ?? "district_or_state";
    const matchedSection12: { clause: string; reason: string }[] = [];

    if (body.isWomanOrChild) {
      matchedSection12.push({
        clause: "Section 12(c) — Woman or Child",
        reason:
          "Under Section 12(c) of the Legal Services Authorities Act, 1987, a woman or child qualifies for free legal services regardless of income ceiling.",
      });
    }
    if (body.isScOrSt) {
      matchedSection12.push({
        clause: "Section 12(a) — Scheduled Caste / Scheduled Tribe",
        reason:
          "Members of a Scheduled Caste or Scheduled Tribe qualify under Section 12(a) upon submitting caste/tribe verification as required by the Authority.",
      });
    }
    if (body.isDisasterOrTraffickingVictim) {
      matchedSection12.push({
        clause: "Section 12(b) & 12(e) — Trafficking / Undeserved Want",
        reason:
          "Victims of human trafficking, forced labour, mass disasters, or acute circumstances of undeserved want qualify under Sections 12(b) and 12(e).",
      });
    }
    if (body.hasDisability) {
      matchedSection12.push({
        clause: "Section 12(d) — Person with Disability",
        reason:
          "Persons with qualifying disabilities are entitled to free legal aid under Section 12(d), subject to medical/disability certificate review.",
      });
    }
    if (body.isIndustrialWorkman) {
      matchedSection12.push({
        clause: "Section 12(f) — Industrial Workman",
        reason:
          "An industrial workman qualifies under Section 12(f) of the Legal Services Authorities Act, 1987.",
      });
    }
    if (body.isInCustody) {
      matchedSection12.push({
        clause: "Section 12(g) — Person in Custody",
        reason:
          "Persons in police/judicial custody, protective homes, juvenile homes, or psychiatric facilities qualify under Section 12(g).",
      });
    }

    const income =
      typeof body.annualIncomeInr === "number" && !Number.isNaN(body.annualIncomeInr)
        ? Math.max(0, body.annualIncomeInr)
        : null;

    let eligibilityStatus:
      | "likely_entitled_statutory"
      | "income_threshold_check"
      | "check_state_rules";
    let headline = "";
    let summary = "";

    if (matchedSection12.length > 0) {
      eligibilityStatus = "likely_entitled_statutory";
      headline = "You appear to fall within a statutory Section 12 category";
      summary = `Based on your selections (${matchedSection12
        .map((m) => m.clause)
        .join("; ")}), you may apply for free legal services through ${stateUt}'s Legal Services Authority without relying solely on income limits, subject to official document verification.`;
    } else if (body.isSeniorCitizen) {
      eligibilityStatus = "check_state_rules";
      headline = "Senior citizen rules vary by State Legal Services Authority";
      summary = `Senior citizens receive free legal services under notified state schemes in several states/UTs and under income-based Section 12(h) thresholds. Confirm ${stateUt} SLSA / DLSA eligibility before applying.`;
    } else if (income !== null) {
      eligibilityStatus = "income_threshold_check";
      if (matterForum === "supreme_court") {
        headline =
          income <= 500000
            ? "Within general Section 12(h) Supreme Court income guidance"
            : "Verify whether an exception or fee-waiver category applies";
        summary = `You entered an annual income of INR ${income.toLocaleString(
          "en-IN"
        )}. Income ceilings for free legal aid are set separately for District/State courts versus Supreme Court matters (Section 12(h)). Confirm the currently notified ceiling with NALSA / SCLSC.`;
      } else {
        headline = `Check ${stateUt} Section 12(h) notified income ceiling`;
        summary = `You entered an annual income of INR ${income.toLocaleString(
          "en-IN"
        )}. Each State Government notifies its own Section 12(h) annual income threshold for District Courts, Tribunals, and High Courts. Confirm ${stateUt}'s current threshold with your District Legal Services Authority (DLSA).`;
      }
    } else {
      eligibilityStatus = "check_state_rules";
      headline = "More details needed to assess Section 12(h) income eligibility";
      summary = `If none of the Section 12(a)–(g) statutory categories apply, eligibility depends on whether your annual income is within the Section 12(h) limit notified for ${stateUt}.`;
    }

    const channels = [
      {
        name: "NALSA Legal Aid Online Application (LSAMS)",
        url: "https://nalsa.gov.in/lsams/",
        description:
          "Official online portal by the National Legal Services Authority to apply for legal aid and track applications.",
      },
      {
        name: "NALSA — Know Your Eligibility & SLSA Directory",
        url: "https://nalsa.gov.in/",
        description:
          "Official directory of State Legal Services Authorities (SLSAs) and District Legal Services Authorities (DLSAs).",
      },
      {
        name: "Tele-Law (Department of Justice, Government of India)",
        url: "https://www.tele-law.in/",
        description:
          "Pre-litigation legal advice connecting citizens with panel lawyers via Common Service Centres (CSCs) and citizen apps.",
      },
    ];

    const checklist = [
      "Government-issued identity proof and address details",
      matchedSection12.length > 0
        ? "Supporting proof for the applicable Section 12 category (e.g., caste certificate, disability certificate, employment proof, or custody details)"
        : `Income certificate or affidavit showing annual income (for Section 12(h) review in ${stateUt})`,
      "Brief written statement of facts plus copies of notices, FIR, receipts, or court papers",
    ];

    return NextResponse.json({
      ok: true,
      eligibilityStatus,
      headline,
      summary,
      matchedSection12,
      channels,
      checklist,
      disclaimer:
        "This tool offers preliminary guidance grounded in Section 12 of the Legal Services Authorities Act, 1987. Formal eligibility and advocate panel assignment are decided solely by the concerned DLSA, SLSA, HCLSC, SCLSC, or NALSA after document verification.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not evaluate legal aid eligibility." },
      { status: 400 }
    );
  }
}
