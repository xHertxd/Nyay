import {
  CIVIL_SPECIALTIES,
  CRIMINAL_SPECIALTIES,
  type CaseLegalType,
  type LawyerPracticeCategory,
} from "@/lib/legal-classifications";
import { getRuntimeEnv } from "@/lib/server/env";

export interface ClassificationResult {
  classification: LawyerPracticeCategory; // "civil" | "criminal" | "both"
  primaryType: CaseLegalType;
  civilSpecialties: string[];
  criminalSpecialties: string[];
  primarySpecialty: string;
  rationale: string;
  terminology: { term: string; plainMeaning: string }[];
  mode: "gemini_ai" | "rule_assisted";
}

export interface SmartCriteria {
  classification: LawyerPracticeCategory | "all";
  specialties: string[];
  location: string | null;
  budgetMax: number | null;
  keywords: string[];
  rationale: string;
  mode: "gemini_ai" | "rule_assisted";
}

export interface CaseSummaryOutput {
  overview: string;
  hearingSummary: string;
  keyUpdates: string[];
  pendingActions: string[];
  limitations: string;
  mode: "gemini_ai" | "structured_synthesis";
}

const CIVIL_RULES: { specialty: (typeof CIVIL_SPECIALTIES)[number]; keywords: string[] }[] = [
  {
    specialty: "Property disputes",
    keywords: ["property", "land", "plot", "possession", "title", "partition", "encroachment", "ancestral", "flat", "sale deed"],
  },
  {
    specialty: "Family disputes",
    keywords: ["divorce", "alimony", "maintenance", "custody", "marriage", "family", "guardianship", "succession", "will", "probate"],
  },
  {
    specialty: "Contract disputes",
    keywords: ["contract", "agreement", "breach", "invoice", "payment due", "vendor", "mou", "damages", "indemnity"],
  },
  {
    specialty: "Consumer protection",
    keywords: ["consumer", "defective", "refund", "warranty", "service deficiency", "e-commerce", "airline", "insurance claim"],
  },
  {
    specialty: "Real estate & RERA",
    keywords: ["rera", "builder", "developer", "delayed possession", "housing", "allotment", "flat buyer"],
  },
  {
    specialty: "Employment & labour",
    keywords: ["salary", "termination", "unpaid wages", "epf", "gratuity", "employer", "employment", "labour", "workplace"],
  },
  {
    specialty: "Civil recovery & insolvency",
    keywords: ["recovery", "unpaid loan", "dues", "summary suit", "insolvency", "nclt", "debt"],
  },
  {
    specialty: "Tenancy & eviction",
    keywords: ["tenant", "landlord", "rent", "eviction", "lease", "security deposit", "vacate"],
  },
  {
    specialty: "Intellectual property",
    keywords: ["trademark", "copyright", "patent", "brand infringement", "logo"],
  },
  {
    specialty: "Tax & corporate advisory",
    keywords: ["gst", "income tax", "corporate", "director", "shareholder", "roc", "compliance"],
  },
];

const CRIMINAL_RULES: { specialty: (typeof CRIMINAL_SPECIALTIES)[number]; keywords: string[] }[] = [
  {
    specialty: "Criminal defence",
    keywords: ["fir", "police", "arrest", "chargesheet", "accused", "defence", "defense", "ipc", "bns", "cognizable", "theft", "assault", "fraud", "cheating", "420"],
  },
  {
    specialty: "Cybercrime & IT Act",
    keywords: ["cyber", "phishing", "online scam", "upi fraud", "hacked", "impersonation", "it act", "otp scam", "deepfake", "ransomware"],
  },
  {
    specialty: "Criminal litigation & trials",
    keywords: ["trial", "magistrate", "sessions court", "cross examination", "prosecution", "witness", "warrant"],
  },
  {
    specialty: "Bail & anticipatory bail",
    keywords: ["bail", "anticipatory bail", "custody", "remand", "438", "439", "bnss"],
  },
  {
    specialty: "Economic offences & PMLA",
    keywords: ["money laundering", "pmla", "eow", "ed ", "enforcement directorate", "embezzlement"],
  },
  {
    specialty: "Negotiable Instruments (Sec. 138)",
    keywords: ["cheque bounce", "138", "negotiable instrument", "dishonour of cheque", "dishonored cheque"],
  },
  {
    specialty: "Domestic & matrimonial offences",
    keywords: ["498a", "dowry", "domestic violence", "cruelty", "harassment"],
  },
  {
    specialty: "Quashing & writ petitions",
    keywords: ["quash", "482", "528", "writ petition", "high court"],
  },
];

const TERMINOLOGY_GLOSSARY: { match: string[]; term: string; plainMeaning: string }[] = [
  {
    match: ["fir", "police", "criminal"],
    term: "FIR (First Information Report)",
    plainMeaning: "Written report recorded by police when information about a cognizable criminal offence is received.",
  },
  {
    match: ["bail", "anticipatory"],
    term: "Anticipatory Bail",
    plainMeaning: "Pre-arrest protection ordered by a Sessions Court or High Court directing release on bail if arrested.",
  },
  {
    match: ["cheque", "138"],
    term: "Section 138 NI Act Notice",
    plainMeaning: "Mandatory statutory demand notice sent within 30 days of a bank cheque bounce before filing a magistrate complaint.",
  },
  {
    match: ["rera", "builder", "possession"],
    term: "RERA Adjudication",
    plainMeaning: "Statutory real-estate authority proceeding for delayed flat possession, interest, or refund claims against developers.",
  },
  {
    match: ["notice", "breach", "recovery", "eviction"],
    term: "Legal Demand Notice",
    plainMeaning: "Formal written communication stating facts, contractual/statutory basis, and time-bound cure before court filing.",
  },
  {
    match: ["adjourned", "adjournment", "hearing"],
    term: "Adjournment",
    plainMeaning: "Postponement of a listed court or tribunal hearing to a future date ordered by the presiding judge.",
  },
];

const KNOWN_CITIES = [
  "new delhi",
  "delhi",
  "mumbai",
  "bengaluru",
  "bangalore",
  "chennai",
  "hyderabad",
  "kolkata",
  "pune",
  "gurugram",
  "gurgaon",
  "noida",
  "chandigarh",
  "jaipur",
  "lucknow",
  "ahmedabad",
  "kochi",
  "patna",
  "bhopal",
  "indore",
];

async function callGeminiJson<T>(prompt: string): Promise<T | null> {
  const apiKey = await getRuntimeEnv("GEMINI_API_KEY");
  if (!apiKey) return null;
  const model = (await getRuntimeEnv("GEMINI_MODEL")) || "gemini-3.8-flash";

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

export async function classifyLegalProblem(
  description: string
): Promise<ClassificationResult> {
  const lower = description.toLowerCase();

  const gemini = await callGeminiJson<{
    classification?: "civil" | "criminal" | "both";
    civilSpecialties?: string[];
    criminalSpecialties?: string[];
    rationale?: string;
    terminology?: { term: string; plainMeaning: string }[];
  }>(
    `Classify the following Indian legal problem strictly using ONLY these allowed Civil specialties: ${JSON.stringify(
      CIVIL_SPECIALTIES
    )} and ONLY these allowed Criminal specialties: ${JSON.stringify(
      CRIMINAL_SPECIALTIES
    )}. Return JSON: {"classification":"civil"|"criminal"|"both","civilSpecialties":[],"criminalSpecialties":[],"rationale":"concise 2-sentence explanation without claiming guaranteed legal outcomes","terminology":[{"term":"...","plainMeaning":"..."}]}.\nProblem:\n${description}`
  );

  if (gemini && (gemini.classification === "civil" || gemini.classification === "criminal" || gemini.classification === "both")) {
    const civilAllowed = new Set<string>(CIVIL_SPECIALTIES);
    const criminalAllowed = new Set<string>(CRIMINAL_SPECIALTIES);
    const civilSpecs = (gemini.civilSpecialties ?? []).filter((s) => civilAllowed.has(s));
    const criminalSpecs = (gemini.criminalSpecialties ?? []).filter((s) => criminalAllowed.has(s));

    const primaryType: CaseLegalType =
      gemini.classification === "criminal"
        ? "criminal"
        : gemini.classification === "civil"
        ? "civil"
        : criminalSpecs.length > civilSpecs.length
        ? "criminal"
        : "civil";

    const primarySpecialty =
      primaryType === "criminal"
        ? criminalSpecs[0] ?? CRIMINAL_SPECIALTIES[0]
        : civilSpecs[0] ?? CIVIL_SPECIALTIES[0];

    return {
      classification: gemini.classification,
      primaryType,
      civilSpecialties: civilSpecs,
      criminalSpecialties: criminalSpecs,
      primarySpecialty,
      rationale:
        gemini.rationale?.trim() ||
        "Classified from the factual elements in your description. Final forum and legal classification should be confirmed by a qualified advocate.",
      terminology: Array.isArray(gemini.terminology) ? gemini.terminology.slice(0, 4) : [],
      mode: "gemini_ai",
    };
  }

  // Deterministic keyword fallback
  const matchedCivil = CIVIL_RULES.filter((r) =>
    r.keywords.some((kw) => lower.includes(kw))
  ).map((r) => r.specialty);
  const matchedCriminal = CRIMINAL_RULES.filter((r) =>
    r.keywords.some((kw) => lower.includes(kw))
  ).map((r) => r.specialty);

  let classification: LawyerPracticeCategory = "civil";
  if (matchedCivil.length > 0 && matchedCriminal.length > 0) {
    classification = "both";
  } else if (matchedCriminal.length > 0) {
    classification = "criminal";
  }

  const civilSpecs =
    matchedCivil.length > 0
      ? matchedCivil
      : classification !== "criminal"
      ? [CIVIL_SPECIALTIES[2]]
      : [];
  const criminalSpecs = matchedCriminal;

  const primaryType: CaseLegalType =
    classification === "criminal"
      ? "criminal"
      : classification === "civil"
      ? "civil"
      : matchedCriminal.length > matchedCivil.length
      ? "criminal"
      : "civil";

  const primarySpecialty =
    primaryType === "criminal"
      ? criminalSpecs[0] ?? CRIMINAL_SPECIALTIES[0]
      : civilSpecs[0] ?? CIVIL_SPECIALTIES[0];

  const terms = TERMINOLOGY_GLOSSARY.filter((t) =>
    t.match.some((m) => lower.includes(m))
  )
    .slice(0, 3)
    .map(({ term, plainMeaning }) => ({ term, plainMeaning }));

  const rationale =
    classification === "both"
      ? `Your description involves overlapping Civil elements (${civilSpecs.join(", ")}) and Criminal elements (${criminalSpecs.join(", ")}). Confirm which proceeding should be prioritised with an advocate.`
      : classification === "criminal"
      ? `Your description points to Criminal Law matters (${criminalSpecs.join(", ")}), which generally involve police/magistrate remedies rather than purely monetary civil claims.`
      : `Your description points toward Civil Law remedies (${civilSpecs.join(", ")}), typically involving compensation, contractual performance, or property rights.`;

  return {
    classification,
    primaryType,
    civilSpecialties: civilSpecs,
    criminalSpecialties: criminalSpecs,
    primarySpecialty,
    rationale,
    terminology: terms,
    mode: "rule_assisted",
  };
}

export async function parseSmartSearchPrompt(prompt: string): Promise<SmartCriteria> {
  const lower = prompt.toLowerCase();

  const gemini = await callGeminiJson<{
    classification?: "civil" | "criminal" | "both" | "all";
    specialties?: string[];
    location?: string | null;
    budgetMax?: number | null;
    keywords?: string[];
    rationale?: string;
  }>(
    `Extract structured search criteria from this natural-language request for an Indian advocate. Allowed specialties: ${JSON.stringify(
      [...CIVIL_SPECIALTIES, ...CRIMINAL_SPECIALTIES]
    )}. Return JSON: {"classification":"civil"|"criminal"|"both"|"all","specialties":[],"location":string|null,"budgetMax":number|null,"keywords":[],"rationale":"1 sentence"}.\nQuery:\n${prompt}`
  );

  if (gemini && gemini.classification) {
    const allowedSpecs = new Set<string>([...CIVIL_SPECIALTIES, ...CRIMINAL_SPECIALTIES]);
    return {
      classification: gemini.classification,
      specialties: (gemini.specialties ?? []).filter((s) => allowedSpecs.has(s)),
      location: gemini.location?.trim() || null,
      budgetMax:
        typeof gemini.budgetMax === "number" && gemini.budgetMax > 0
          ? Math.round(gemini.budgetMax)
          : null,
      keywords: (gemini.keywords ?? []).slice(0, 6),
      rationale: gemini.rationale?.trim() || "Extracted criteria from your description.",
      mode: "gemini_ai",
    };
  }

  // Deterministic extraction fallback
  const classified = await classifyLegalProblem(prompt);
  const allSpecs = [...classified.civilSpecialties, ...classified.criminalSpecialties];

  let detectedCity: string | null = null;
  for (const city of KNOWN_CITIES) {
    if (lower.includes(city)) {
      detectedCity =
        city === "bangalore"
          ? "Bengaluru"
          : city === "gurgaon"
          ? "Gurugram"
          : city
              .split(" ")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ");
      break;
    }
  }

  // Extract budget like "under 5000", "around 3000", "₹2500", "3k", "budget 4000"
  let budgetMax: number | null = null;
  const kMatch = lower.match(/(?:under|below|max|around|budget|rs\.?|inr|₹)?\s*(\d{1,3})\s*k\b/);
  const numMatch = lower.match(
    /(?:under|below|max|around|budget|up to|rs\.?|inr|₹)\s*(\d{3,6})\b/
  );
  if (numMatch) {
    budgetMax = Number(numMatch[1]);
  } else if (kMatch) {
    budgetMax = Number(kMatch[1]) * 1000;
  }

  const classification =
    allSpecs.length === 0 && !lower.includes("civil") && !lower.includes("criminal")
      ? "all"
      : classified.classification;

  return {
    classification,
    specialties: allSpecs.slice(0, 4),
    location: detectedCity,
    budgetMax,
    keywords: lower
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4)
      .slice(0, 6),
    rationale: `Detected ${
      classification === "all" ? "general" : classification.toUpperCase()
    } requirements${allSpecs.length ? ` (${allSpecs.join(", ")})` : ""}${
      detectedCity ? ` in ${detectedCity}` : ""
    }${budgetMax ? ` within INR ${budgetMax.toLocaleString("en-IN")} / hearing` : ""}.`,
    mode: "rule_assisted",
  };
}

export async function summarizeCaseRecord(input: {
  caseTitle: string;
  caseReference: string;
  category: string;
  caseStatus: string;
  courtName: string;
  agreedFee?: number | null;
  nextHearingDate?: string | null;
  hearings: {
    hearingDate: string;
    hearingStatus: string;
    outcome?: string | null;
    adjournmentReason?: string | null;
    nextHearingDate?: string | null;
    nextActionRequired?: string | null;
  }[];
  updates: {
    title: string;
    content: string;
    priority: string;
    reviewStatus: string;
    updateType: string;
    createdAt: string;
  }[];
  messages: {
    message: string;
    messageKind: string;
    createdAt: string;
  }[];
}): Promise<CaseSummaryOutput> {
  const gemini = await callGeminiJson<{
    overview?: string;
    hearingSummary?: string;
    keyUpdates?: string[];
    pendingActions?: string[];
  }>(
    `Summarize ONLY the verified case data below in plain everyday language for the case participant. NEVER invent hearing dates, court orders, or outcomes not present in the input. Return JSON: {"overview":"2-sentence status overview","hearingSummary":"plain-language summary of next hearing / latest adjournment / outcome","keyUpdates":["bullet..."],"pendingActions":["bullet..."]}.\nData:\n${JSON.stringify(
      input
    )}`
  );

  if (gemini && gemini.overview) {
    return {
      overview: gemini.overview,
      hearingSummary:
        gemini.hearingSummary ||
        (input.nextHearingDate
          ? `Next listed date: ${input.nextHearingDate} at ${input.courtName}.`
          : "No upcoming hearing date is currently listed."),
      keyUpdates: Array.isArray(gemini.keyUpdates) ? gemini.keyUpdates.slice(0, 5) : [],
      pendingActions: Array.isArray(gemini.pendingActions)
        ? gemini.pendingActions.slice(0, 5)
        : [],
      limitations:
        "This AI summary reflects only records already entered inside NYAY CaseLink and is not an official court record or formal legal advice.",
      mode: "gemini_ai",
    };
  }

  const latestHearing = input.hearings[0];
  const latestAdjourned = input.hearings.find((h) => h.hearingStatus === "adjourned");

  const hearingSummary = latestHearing
    ? latestHearing.hearingStatus === "adjourned"
      ? `Most recent hearing (${latestHearing.hearingDate}) was adjourned${
          latestHearing.adjournmentReason ? `: ${latestHearing.adjournmentReason}` : ""
        }.${
          input.nextHearingDate
            ? ` Next listed date is ${input.nextHearingDate} at ${input.courtName}.`
            : " Awaiting confirmation of the next listing date."
        }`
      : `Latest hearing on ${latestHearing.hearingDate} is marked ${latestHearing.hearingStatus}${
          latestHearing.outcome ? ` (${latestHearing.outcome})` : ""
        }.${input.nextHearingDate ? ` Next date: ${input.nextHearingDate}.` : ""}`
    : input.nextHearingDate
    ? `Next listed date: ${input.nextHearingDate} at ${input.courtName}.`
    : "No hearing dates have been recorded yet in this workspace.";

  const keyUpdates = input.updates.slice(0, 4).map((u) => {
    const label = u.updateType.replace(/_/g, " ");
    return `[${label} · ${u.reviewStatus.replace(/_/g, " ")}] ${u.title}: ${u.content.slice(0, 120)}`;
  });

  if (input.messages.length > 0) {
    const latestMsg = input.messages[input.messages.length - 1];
    keyUpdates.push(
      `Latest message (${latestMsg.messageKind.replace(/_/g, " ")}): "${latestMsg.message.slice(0, 120)}"`
    );
  }

  const pendingActions: string[] = [];
  if (latestHearing?.nextActionRequired) {
    pendingActions.push(latestHearing.nextActionRequired);
  }
  const openRequests = input.updates.filter(
    (u) =>
      (u.updateType === "document_request" ||
        u.updateType === "instruction" ||
        u.reviewStatus === "clarification_requested") &&
      u.reviewStatus !== "archived"
  );
  for (const req of openRequests.slice(0, 3)) {
    pendingActions.push(`${req.title} (${req.reviewStatus.replace(/_/g, " ")})`);
  }
  if (latestAdjourned && !input.nextHearingDate) {
    pendingActions.push("Confirm revised next hearing date after recent adjournment.");
  }

  return {
    overview: `Matter ${input.caseReference} ("${input.caseTitle}", ${input.category}) is currently "${input.caseStatus}" before ${input.courtName}${
      typeof input.agreedFee === "number" && input.agreedFee > 0
        ? ` at an agreed fee of INR ${input.agreedFee.toLocaleString("en-IN")} per hearing`
        : ""
    }. There are ${input.hearings.length} recorded hearing(s), ${input.updates.length} update(s), and ${input.messages.length} message(s).`,
    hearingSummary,
    keyUpdates:
      keyUpdates.length > 0
        ? keyUpdates
        : ["No case updates or messages have been posted yet."],
    pendingActions:
      pendingActions.length > 0
        ? pendingActions
        : ["No pending actions or unaddressed requests recorded."],
    limitations:
      "This structured summary reflects only records stored in NYAY CaseLink and is not an official court record or formal legal advice.",
    mode: "structured_synthesis",
  };
}
