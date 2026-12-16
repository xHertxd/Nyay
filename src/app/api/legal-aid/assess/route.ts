import { NextResponse } from "next/server";
import { VERIFIED_LEGAL_AID_PROVIDERS } from "@/lib/legal-corpus";

export interface LegalAidAssessmentInput {
  stateUt?: string;
  district?: string;
  issueCategory?: string;
  householdIncomeRange?:
    | "prefer_not_to_say"
    | "under_1l"
    | "1l_to_3l"
    | "3l_to_5l"
    | "above_5l";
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

const INCOME_LABELS: Record<string, string> = {
  prefer_not_to_say: "Prefer not to share",
  under_1l: "Up to ₹1,00,000 / year",
  "1l_to_3l": "₹1,00,000 – ₹3,00,000 / year",
  "3l_to_5l": "₹3,00,000 – ₹5,00,000 / year",
  above_5l: "Above ₹5,00,000 / year",
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LegalAidAssessmentInput;

    const stateUt = (body.stateUt ?? "Your State / UT").trim() || "Your State / UT";
    const district = (body.district ?? "").trim();
    const locationLabel = district ? `${district}, ${stateUt}` : stateUt;
    const issueCategory = (body.issueCategory ?? "General Legal Matter").trim();
    const matterForum = body.matterForum ?? "district_or_state";
    const incomeRange = body.householdIncomeRange ?? "prefer_not_to_say";
    const matchedSection12: { clause: string; reason: string }[] = [];

    if (body.isWomanOrChild) {
      matchedSection12.push({
        clause: "Section 12(c) — Woman or Child",
        reason:
          "Under Section 12(c) of the Legal Services Authorities Act, 1987, a woman or child qualifies for free legal services regardless of income limits.",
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
          "Persons with qualifying disabilities are entitled to free legal aid under Section 12(d), subject to disability certificate verification.",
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

    let eligibilityStatus:
      | "likely_entitled_statutory"
      | "income_threshold_check"
      | "check_state_rules";
    let headline = "";
    let summary = "";

    if (matchedSection12.length > 0) {
      eligibilityStatus = "likely_entitled_statutory";
      headline = `You appear covered under a Section 12 statutory category (${locationLabel})`;
      summary = `Based on your selections (${matchedSection12
        .map((m) => m.clause)
        .join("; ")}), you may apply for free legal services in ${locationLabel} without relying on household income limits. Final eligibility is confirmed by the concerned Legal Services Authority.`;
    } else if (body.isSeniorCitizen) {
      eligibilityStatus = "check_state_rules";
      headline = `Check ${stateUt} SLSA / DLSA senior citizen rules`;
      summary = `Senior citizens receive free legal services under notified state schemes in several States/UTs as well as Section 12(h) income limits. We never reject eligibility automatically — confirm your local rules with the ${locationLabel} DLSA Front Office or NALSA Helpline 15100.`;
    } else if (incomeRange === "under_1l" || incomeRange === "1l_to_3l") {
      eligibilityStatus = "income_threshold_check";
      headline = `Likely eligible under Section 12(h) criteria — confirm with ${locationLabel} DLSA`;
      summary = `With household income noted as "${INCOME_LABELS[incomeRange]}" for a "${issueCategory}" matter, you may fall within the free legal aid ceiling notified by ${stateUt} (or SCLSC for Supreme Court cases). NYAY never rejects applicants automatically; contact your DLSA Front Office or apply via NALSA LSAMS for official review.`;
    } else if (incomeRange === "3l_to_5l" || incomeRange === "above_5l") {
      eligibilityStatus = "check_state_rules";
      headline = `Official DLSA / Tele-Law review recommended (${locationLabel})`;
      summary = `For household income selected as "${INCOME_LABELS[incomeRange]}", state-notified Section 12(h) ceilings vary by State/UT and court forum (for example, up to ₹5,00,000 before the Supreme Court Legal Services Committee). Free statutory helplines (NCH 1915, Cybercrime 1930, CPGRAMS, Tele-Law) and NALSA mediation remain open without automatically excluding you.`;
    } else {
      eligibilityStatus = "check_state_rules";
      headline = `Apply or enquire directly with ${locationLabel} DLSA / NALSA 15100`;
      summary = `Even without sharing an income range, free pre-litigation guidance via Tele-Law, Lok Adalat mediation, and statutory portals applies to "${issueCategory}", and your concerned DLSA determines formal Section 12 eligibility.`;
    }

    const recommendedProviders = VERIFIED_LEGAL_AID_PROVIDERS.filter((p) => {
      if (issueCategory === "All" || issueCategory === "General Legal Matter") {
        return true;
      }
      return (
        p.legalIssues.some((i) =>
          i.toLowerCase().includes(issueCategory.toLowerCase().split(" ")[0])
        ) || p.id === "nalsa-lsams" || p.id === "dlsa-front-office"
      );
    }).slice(0, 5);

    const channels = [
      {
        name: "NALSA Legal Aid Online Application (LSAMS)",
        url: "https://nalsa.gov.in/lsams/",
        description:
          "Official online portal by the National Legal Services Authority to apply for legal aid and track applications.",
      },
      {
        name: "NALSA — State & District Authority Directory",
        url: "https://nalsa.gov.in/state-legal-services-authorities",
        description:
          "Find your State Legal Services Authority (SLSA) and District Legal Services Authority (DLSA) contacts.",
      },
      {
        name: "Tele-Law (Department of Justice, Government of India)",
        url: "https://www.tele-law.in/",
        description:
          "Pre-litigation legal advice connecting citizens with panel lawyers via Common Service Centres (CSCs).",
      },
    ];

    const checklist = [
      "Government-issued identity proof and address details",
      matchedSection12.length > 0
        ? "Supporting proof for the applicable Section 12 category (e.g., woman/child ID, SC/ST certificate, disability certificate, employment proof)"
        : `Income certificate or self-declaration/affidavit if applying under Section 12(h) in ${locationLabel}`,
      "Brief written summary of facts plus copies of notices, FIR, receipts, or lower-court orders",
    ];

    return NextResponse.json({
      ok: true,
      eligibilityStatus,
      headline,
      summary,
      locationLabel,
      matterForum,
      matchedSection12,
      recommendedProviders,
      channels,
      checklist,
      disclaimer:
        "NYAY provides preliminary guidance grounded in Section 12 of the Legal Services Authorities Act, 1987 and never automatically disqualifies any citizen. Final eligibility is determined solely by the concerned DLSA, SLSA, HCLSC, SCLSC, or NALSA.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not evaluate legal aid eligibility." },
      { status: 400 }
    );
  }
}
