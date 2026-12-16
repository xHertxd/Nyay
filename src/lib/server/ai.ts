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
        signal: AbortSignal.timeout(8000),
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

export interface DocumentExplanationResult {
  fileName: string;
  classification: string;
  whatItMeans: string;
  issuedBy: string;
  importantDates: {
    value: string;
    context: string;
    certainty: "confirmed" | "unverified";
    reference: string;
  }[];
  requiredActions: {
    action: string;
    urgency: string;
    reference: string;
  }[];
  professionalAttention: {
    issue: string;
    reason: string;
    reference: string;
  }[];
  pageReferences: {
    reference: string;
    topic: string;
    excerpt: string;
  }[];
  amountsExtracted: string[];
  keyClauses: string[];
  plainLanguageSummary: string;
  qaAnswer: { answer: string; passages: string[] } | null;
  disclaimer: string;
  mode: "gemini_ai" | "rule_assisted";
}

function buildIndexedDocumentLines(text: string): {
  page: number;
  lineNumber: number;
  text: string;
  ref: string;
}[] {
  const rawLines = text.split(/\r?\n/);
  const result: { page: number; lineNumber: number; text: string; ref: string }[] = [];
  let currentPage = 1;
  let nonEmptyCount = 0;

  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;

    const explicitPage = trimmed.match(/^(?:---\s*)?page\s+(\d+)(?:\s*---)?$/i);
    if (explicitPage) {
      currentPage = Math.max(1, Number.parseInt(explicitPage[1], 10) || currentPage);
      continue;
    }

    nonEmptyCount += 1;
    const derivedPage =
      explicitPage ? currentPage : Math.max(currentPage, Math.ceil(nonEmptyCount / 22));
    const lineNumber = i + 1;
    result.push({
      page: derivedPage,
      lineNumber,
      text: trimmed,
      ref: `Page ${derivedPage}, Line ${lineNumber}`,
    });
  }

  return result;
}

export async function explainLegalDocument(input: {
  fileName: string;
  text: string;
  question?: string;
}): Promise<DocumentExplanationResult> {
  const text = input.text.trim();
  const indexed = buildIndexedDocumentLines(text);
  const annotatedText = indexed
    .slice(0, 140)
    .map((item) => `[${item.ref}] ${item.text}`)
    .join("\n");

  const dateRegex =
    /\b(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})\b/gi;
  const datesWithRef: DocumentExplanationResult["importantDates"] = [];
  const seenDates = new Set<string>();
  for (const item of indexed) {
    const matches = item.text.match(dateRegex) ?? [];
    for (const d of matches) {
      if (seenDates.has(d)) continue;
      seenDates.add(d);
      const lowerLine = item.text.toLowerCase();
      const confirmed =
        lowerLine.includes("court") ||
        lowerLine.includes("order") ||
        lowerLine.includes("issued") ||
        lowerLine.includes("dated") ||
        lowerLine.includes("listed on") ||
        lowerLine.includes("fir");
      datesWithRef.push({
        value: d,
        context: item.text.slice(0, 140),
        certainty: confirmed ? "confirmed" : "unverified",
        reference: item.ref,
      });
    }
  }

  const amountMatches = Array.from(
    new Set(text.match(/(?:INR|Rs\.?|₹)\s*[\d,]+(?:\.\d{1,2})?/gi) ?? [])
  );

  const lower = text.toLowerCase();
  let fallbackClassification = "General Legal / Correspondence Document";
  if (lower.includes("first information report") || lower.includes("fir")) {
    fallbackClassification = "First Information Report (FIR) / Police Record";
  } else if (lower.includes("order") || lower.includes("commission") || lower.includes("hon'ble court") || lower.includes("tribunal")) {
    fallbackClassification = "Court / Tribunal Order or Summons";
  } else if (lower.includes("lease") || lower.includes("tenant") || lower.includes("landlord") || lower.includes("agreement")) {
    fallbackClassification = "Legal Agreement / Contract";
  } else if (lower.includes("legal notice") || lower.includes("notice")) {
    fallbackClassification = "Legal Notice / Formal Demand";
  } else if (lower.includes("invoice") || lower.includes("gst")) {
    fallbackClassification = "Tax Invoice / Commercial Billing Record";
  }

  const gemini = await callGeminiJson<{
    classification?: string;
    whatItMeans?: string;
    issuedBy?: string;
    importantDates?: {
      value?: string;
      context?: string;
      certainty?: "confirmed" | "unverified";
      reference?: string;
    }[];
    requiredActions?: { action?: string; urgency?: string; reference?: string }[];
    professionalAttention?: { issue?: string; reason?: string; reference?: string }[];
    pageReferences?: { reference?: string; topic?: string; excerpt?: string }[];
    qaAnswer?: { answer?: string; passages?: string[] } | null;
  }>(
    `You are NYAYA's grounded legal document explainer for Indian citizens.
Analyze ONLY the line-referenced document text below. Never invent dates, parties, court orders, or section numbers that are not explicitly in the text. Every important date, required action, professional attention point, and page reference MUST cite the exact [Page X, Line Y] tag from the source text.
${input.question?.trim() ? `Also answer this specific user question grounded in the text: ${JSON.stringify(input.question.trim())}` : "Set qaAnswer to null."}
Return valid JSON:
{
  "classification": "short document category",
  "whatItMeans": "3-4 plain-language sentences explaining what this document means",
  "issuedBy": "person, advocate, court, police station, company, or authority identified in text (or 'Not clearly identified in the extracted text')",
  "importantDates": [{"value":"exact date from text","context":"what this date is for","certainty":"confirmed"|"unverified","reference":"Page X, Line Y"}],
  "requiredActions": [{"action":"what may need to be done","urgency":"Immediate / Within stated days / Routine review","reference":"Page X, Line Y"}],
  "professionalAttention": [{"issue":"clause, penalty, limitation, or legal risk","reason":"why a lawyer should review this","reference":"Page X, Line Y"}],
  "pageReferences": [{"reference":"Page X, Line Y","topic":"short label","excerpt":"short exact quote"}],
  "qaAnswer": ${input.question?.trim() ? '{"answer":"grounded answer citing Page/Line","passages":["Page X, Line Y: exact excerpt"]}' : "null"}
}
Document (${input.fileName}):
${annotatedText}`
  );

  const attentionKeywords = [
    { kw: "warranty", label: "Warranty / defect obligation" },
    { kw: "arbitration", label: "Arbitration / dispute forum clause" },
    { kw: "jurisdiction", label: "Court jurisdiction clause" },
    { kw: "termination", label: "Termination / eviction right" },
    { kw: "penalty", label: "Penalty / liquidated damages" },
    { kw: "interest", label: "Interest / late fee liability" },
    { kw: "indemnity", label: "Indemnity / liability shift" },
    { kw: "notice", label: "Notice period / compliance window" },
    { kw: "deposit", label: "Security deposit / refund terms" },
    { kw: "appear", label: "Personal / counsel appearance requirement" },
    { kw: "bail", label: "Bail / custody condition" },
    { kw: "within", label: "Time-bound response window" },
  ];

  const fallbackAttention = indexed
    .filter((item) =>
      attentionKeywords.some((k) => item.text.toLowerCase().includes(k.kw))
    )
    .slice(0, 5)
    .map((item) => {
      const matched = attentionKeywords.find((k) =>
        item.text.toLowerCase().includes(k.kw)
      );
      return {
        issue: matched?.label ?? "Key operative provision",
        reason: `Contains binding language or obligations that an advocate should verify against the full record: "${item.text.slice(0, 120)}"`,
        reference: item.ref,
      };
    });

  const fallbackActions = indexed
    .filter((item) =>
      /(within\s+\d+\s+days|reply|respond|appear|submit|pay|refund|produce|file|hearing)/i.test(
        item.text
      )
    )
    .slice(0, 4)
    .map((item) => ({
      action: item.text.slice(0, 160),
      urgency: /(within\s+\d+\s+days|immediately|fail|default|ex[- ]parte|warrant)/i.test(
        item.text
      )
        ? "Time-sensitive — verify deadline"
        : "Review and keep on record",
      reference: item.ref,
    }));

  const fallbackIssuer =
    indexed.find((item) =>
      /(from:|issued by|advocate|court of|tribunal|commission|police station|for\s+[A-Z]|under instructions from)/i.test(
        item.text
      )
    )?.text ?? "Not clearly identified in the extracted text — inspect header/signature page.";

  let fallbackQa: { answer: string; passages: string[] } | null = null;
  if (input.question?.trim()) {
    const qWords = input.question
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 2);
    const matching = indexed
      .map((item) => ({
        item,
        hits: qWords.filter((w) => item.text.toLowerCase().includes(w)).length,
      }))
      .filter((m) => m.hits > 0)
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 3);

    fallbackQa =
      matching.length > 0
        ? {
            answer: `Based on ${input.fileName}, relevant passages appear at ${matching
              .map((m) => m.item.ref)
              .join(", ")}: ${matching
              .map((m) => `"${m.item.text}"`)
              .join(" · ")}`,
            passages: matching.map((m) => `${m.item.ref}: ${m.item.text}`),
          }
        : {
            answer:
              "No direct passage in the extracted text matches that question. Check the original document pages or upload clearer text.",
            passages: [],
          };
  }

  const keyClauses = indexed
    .filter((item) =>
      attentionKeywords.some((k) => item.text.toLowerCase().includes(k.kw))
    )
    .slice(0, 5)
    .map((item) => `[${item.ref}] ${item.text}`);

  const fallbackPageRefs = indexed.slice(0, 5).map((item) => ({
    reference: item.ref,
    topic: item.text.slice(0, 48),
    excerpt: item.text.slice(0, 140),
  }));

  if (gemini && gemini.whatItMeans) {
    return {
      fileName: input.fileName,
      classification: gemini.classification || fallbackClassification,
      whatItMeans: gemini.whatItMeans,
      issuedBy: gemini.issuedBy || fallbackIssuer,
      importantDates:
        Array.isArray(gemini.importantDates) && gemini.importantDates.length > 0
          ? gemini.importantDates
              .filter((d) => d.value)
              .map((d) => ({
                value: String(d.value),
                context: d.context || "Referenced in document",
                certainty: d.certainty === "confirmed" ? "confirmed" : "unverified",
                reference: d.reference || "Page 1",
              }))
          : datesWithRef,
      requiredActions:
        Array.isArray(gemini.requiredActions) && gemini.requiredActions.length > 0
          ? gemini.requiredActions
              .filter((a) => a.action)
              .map((a) => ({
                action: String(a.action),
                urgency: a.urgency || "Review with counsel",
                reference: a.reference || "Page 1",
              }))
          : fallbackActions,
      professionalAttention:
        Array.isArray(gemini.professionalAttention) &&
        gemini.professionalAttention.length > 0
          ? gemini.professionalAttention
              .filter((p) => p.issue)
              .map((p) => ({
                issue: String(p.issue),
                reason: p.reason || "Requires legal interpretation.",
                reference: p.reference || "Page 1",
              }))
          : fallbackAttention,
      pageReferences:
        Array.isArray(gemini.pageReferences) && gemini.pageReferences.length > 0
          ? gemini.pageReferences
              .filter((p) => p.reference)
              .map((p) => ({
                reference: String(p.reference),
                topic: p.topic || "Referenced passage",
                excerpt: p.excerpt || "",
              }))
          : fallbackPageRefs,
      amountsExtracted: amountMatches,
      keyClauses,
      plainLanguageSummary: gemini.whatItMeans,
      qaAnswer: input.question?.trim()
        ? gemini.qaAnswer?.answer
          ? {
              answer: gemini.qaAnswer.answer,
              passages: Array.isArray(gemini.qaAnswer.passages)
                ? gemini.qaAnswer.passages
                : [],
            }
          : fallbackQa
        : null,
      disclaimer:
        "Automated document explanations support review only. Always verify dates, deadlines, and clauses against the original signed/certified record or with a qualified advocate.",
      mode: "gemini_ai",
    };
  }

  return {
    fileName: input.fileName,
    classification: fallbackClassification,
    whatItMeans:
      indexed.slice(0, 3).map((i) => i.text).join(" ") ||
      "Document text extracted successfully.",
    issuedBy: fallbackIssuer,
    importantDates: datesWithRef,
    requiredActions: fallbackActions,
    professionalAttention: fallbackAttention,
    pageReferences: fallbackPageRefs,
    amountsExtracted: amountMatches,
    keyClauses,
    plainLanguageSummary:
      indexed.slice(0, 3).map((i) => i.text).join(" ") ||
      "Document text extracted successfully.",
    qaAnswer: fallbackQa,
    disclaimer:
      "Automated extraction assists review only. Never treat extracted dates or clauses as legally authoritative without inspecting the original document.",
    mode: "rule_assisted",
  };
}

export interface VoiceIntakeResult {
  detectedLanguage: string;
  classification: LawyerPracticeCategory;
  primarySpecialty: string;
  structuredIssue: {
    title: string;
    summary: string;
    keyFacts: string[];
    locationOrJurisdiction: string;
  };
  clarifyingQuestions: string[];
  simpleNextSteps: string[];
  documentsToKeepReady: string[];
  disclaimer: string;
  mode: "gemini_ai" | "rule_assisted";
}

export async function processVoiceLegalIntake(input: {
  transcript: string;
  language: string;
  followUpAnswers?: { question: string; answer: string }[];
}): Promise<VoiceIntakeResult> {
  const combinedText = [
    input.transcript.trim(),
    ...(input.followUpAnswers ?? []).map(
      (qa) => `Q: ${qa.question} A: ${qa.answer}`
    ),
  ]
    .filter(Boolean)
    .join("\n");

  const classified = await classifyLegalProblem(combinedText);

  const gemini = await callGeminiJson<{
    detectedLanguage?: string;
    structuredIssue?: {
      title?: string;
      summary?: string;
      keyFacts?: string[];
      locationOrJurisdiction?: string;
    };
    clarifyingQuestions?: string[];
    simpleNextSteps?: string[];
    documentsToKeepReady?: string[];
  }>(
    `You are NYAYA Voice, an accessible Indian legal intake assistant.
The user spoke in language code "${input.language}" (could be Hindi, Hinglish, English, or another Indian language).
1. Convert their spoken problem into a clear, structured legal issue in simple everyday words (respond primarily in simple Hindi or the selected language if they used Hindi/regional phrasing, with plain English legal terms in brackets where helpful, OR simple plain English if they spoke in English).
2. Ask 2-3 short clarifying questions only about missing facts (dates, written proof, notices, police complaint/FIR, amounts, city). Do NOT repeat questions already answered in followUpAnswers.
3. Give 3-4 practical, simple next steps without predicting legal outcomes or fabricating statutory sections.
Return JSON:
{
  "detectedLanguage": "language label",
  "structuredIssue": {
    "title": "short 5-8 word issue title",
    "summary": "2-3 sentence plain-language summary",
    "keyFacts": ["fact 1", "fact 2"],
    "locationOrJurisdiction": "city/state if mentioned or 'Not specified'"
  },
  "clarifyingQuestions": ["question 1", "question 2"],
  "simpleNextSteps": ["step 1", "step 2", "step 3"],
  "documentsToKeepReady": ["document 1", "document 2"]
}
Transcript & answers:
${combinedText}`
  );

  if (gemini && gemini.structuredIssue?.summary) {
    return {
      detectedLanguage: gemini.detectedLanguage || input.language,
      classification: classified.classification,
      primarySpecialty: classified.primarySpecialty,
      structuredIssue: {
        title: gemini.structuredIssue.title || `${classified.primarySpecialty} matter`,
        summary: gemini.structuredIssue.summary,
        keyFacts: Array.isArray(gemini.structuredIssue.keyFacts)
          ? gemini.structuredIssue.keyFacts.slice(0, 5)
          : [],
        locationOrJurisdiction:
          gemini.structuredIssue.locationOrJurisdiction || "Not specified",
      },
      clarifyingQuestions: Array.isArray(gemini.clarifyingQuestions)
        ? gemini.clarifyingQuestions.slice(0, 3)
        : [],
      simpleNextSteps: Array.isArray(gemini.simpleNextSteps)
        ? gemini.simpleNextSteps.slice(0, 4)
        : [],
      documentsToKeepReady: Array.isArray(gemini.documentsToKeepReady)
        ? gemini.documentsToKeepReady.slice(0, 5)
        : [],
      disclaimer:
        "NYAYA Voice provides plain-language legal information and structured intake only — it is not formal legal advice.",
      mode: "gemini_ai",
    };
  }

  const isHindi = input.language.toLowerCase().startsWith("hi");
  return {
    detectedLanguage: isHindi ? "Hindi (hi-IN)" : input.language,
    classification: classified.classification,
    primarySpecialty: classified.primarySpecialty,
    structuredIssue: {
      title: `${classified.primarySpecialty} — Voice Intake`,
      summary: input.transcript.trim(),
      keyFacts: input.transcript
        .split(/[।.\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 4),
      locationOrJurisdiction: "Not specified",
    },
    clarifyingQuestions: isHindi
      ? [
          "यह घटना किस तारीख के आसपास हुई थी और क्या कोई लिखित संदेश, रसीद या नोटिस मौजूद है?",
          "क्या आपने अभी तक कोई पुलिस शिकायत, कंज्यूमर हेल्पलाइन शिकायत या लिखित नोटिस भेजा है?",
          "यह मामला किस शहर या राज्य से जुड़ा है?",
        ]
      : [
          "Around what date did this happen, and do you have receipts, messages, or a written agreement?",
          "Have you filed any police complaint, helpline grievance, or written notice so far?",
          "Which city or district court jurisdiction does this relate to?",
        ],
    simpleNextSteps: isHindi
      ? [
          "सभी सबूत (रसीद, चैट स्क्रीनशॉट, अनुबंध, फोटो) तारीख के अनुसार सुरक्षित रखें।",
          "किसी भी नोटिस या डिलीवरी/भुगतान की महत्वपूर्ण तारीखों को Deadline Guardian में दर्ज करें।",
          "यदि आप मुफ्त कानूनी सहायता के पात्र हो सकते हैं, तो Free Legal Aid Finder जांचें या NYAY पर किसी उपयुक्त वकील से परामर्श करें।",
        ]
      : [
          "Save all supporting records (receipts, messages, agreements, photos) with dates in Evidence Vault.",
          "Track any notice periods or response dates inside Deadline Guardian.",
          "Check eligibility in Free Legal Aid Finder or submit an anonymised request to consult a verified advocate.",
        ],
    documentsToKeepReady: [
      "Identity proof and contact details",
      "Dates timeline of key events",
      "Invoices, receipts, messages, or notices",
    ],
    disclaimer:
      "NYAYA Voice provides plain-language legal information and structured intake only — it is not formal legal advice.",
    mode: "rule_assisted",
  };
}
