export interface VerifiedLegalSource {
  id: string;
  title: string;
  category: string;
  citation: string;
  portalName: string;
  url: string;
  excerpt: string;
  options: string[];
  nextSteps: string[];
  documentsNeeded: string[];
  keywords: string[];
}

export const VERIFIED_LEGAL_CORPUS: VerifiedLegalSource[] = [
  {
    id: "cpa-2019",
    title: "Consumer Protection Act, 2019",
    category: "Consumer law",
    citation: "Consumer Protection Act, 2019 (Act No. 35 of 2019), Sections 2(11), 34–38",
    portalName: "India Code",
    url: "https://www.indiacode.nic.in/handle/123456789/15256",
    excerpt:
      "Provides consumers with remedies against deficiency in service, defective goods, and unfair trade practices before District, State, and National Consumer Disputes Redressal Commissions based on consideration paid.",
    options: [
      "Lodge an initial complaint on the National Consumer Helpline (NCH) for pre-litigation mediation.",
      "Send a written notice seeking repair, replacement, or refund with a clear response window.",
      "File a formal complaint before the District Consumer Commission (consideration up to INR 50 lakh) via e-Daakhil or in person.",
    ],
    nextSteps: [
      "Compile tax invoices, warranty cards, and written service correspondence chronologically.",
      "Check whether the seller or service provider has an internal grievance officer escalation email.",
      "Consult a qualified advocate before filing formal pleadings before the District Commission.",
    ],
    documentsNeeded: [
      "Original or copy of Tax Invoice / Receipt",
      "Warranty terms and service job sheets",
      "Written complaint emails / postal tracking receipts",
      "Proof of payment (NEFT / UPI / card statement)",
    ],
    keywords: [
      "consumer",
      "defective",
      "warranty",
      "refund",
      "invoice",
      "service",
      "product",
      "medical equipment",
      "उपभोक्ता",
    ],
  },
  {
    id: "rera-2016",
    title: "Real Estate (Regulation and Development) Act, 2016",
    category: "Property law",
    citation: "Real Estate (Regulation and Development) Act, 2016 (RERA), Section 18",
    portalName: "India Code",
    url: "https://www.indiacode.nic.in/handle/123456789/2158",
    excerpt:
      "Section 18 entitles an allottee to seek refund with prescribed interest, or interest for every month of delay until handing over of possession, where the promoter fails to complete or give possession in accordance with the agreement for sale.",
    options: [
      "Seek possession together with statutory monthly delay interest under Section 18(1) before the State RERA Authority.",
      "Seek withdrawal from the project with refund and prescribed interest if possession is unduly delayed.",
      "Explore RERA conciliation forums where available in the state (e.g., UP RERA / MahaRERA).",
    ],
    nextSteps: [
      "Verify project RERA registration number on the State RERA portal.",
      "Tabulate all allotment payments, receipts, and promised possession dates from the Builder-Buyer Agreement.",
      "Consult an advocate practising before the relevant State RERA Authority.",
    ],
    documentsNeeded: [
      "Registered Builder-Buyer Agreement / Agreement for Sale",
      "All payment receipts and bank disbursement ledger",
      "Allotment letter and builder delay notices",
    ],
    keywords: [
      "rera",
      "builder",
      "possession",
      "flat",
      "apartment",
      "delay",
      "property",
      "allottee",
      "lease",
      "deposit",
      "tenancy",
      "संपत्ति",
      "किराया",
    ],
  },
  {
    id: "rti-2005",
    title: "Right to Information Act, 2005",
    category: "Constitutional law",
    citation: "Right to Information Act, 2005, Sections 6, 7 & 19",
    portalName: "RTI Online / India Code",
    url: "https://rtionline.gov.in/",
    excerpt:
      "Section 6 enables any citizen to request information from a Public Information Officer (PIO) of a public authority in writing or electronically. Under Section 7(1), the PIO is generally required to respond within 30 days.",
    options: [
      "File an online RTI request through rtionline.gov.in for Central Government public authorities.",
      "Submit a written RTI application with the prescribed fee to the designated State/Department PIO.",
      "File a First Appeal under Section 19(1) if no response is received within 30 days or the reply is incomplete.",
    ],
    nextSteps: [
      "Identify the exact Public Authority holding the record.",
      "Draft concise, numbered questions seeking specific records rather than hypothetical opinions.",
      "Retain the acknowledgement number and fee receipt to track the 30-day response window.",
    ],
    documentsNeeded: [
      "Written or electronic RTI application",
      "Prescribed application fee receipt (or BPL exemption proof where applicable)",
      "Copy of previous correspondence or file reference number",
    ],
    keywords: [
      "rti",
      "information",
      "pio",
      "government",
      "grievance",
      "public authority",
      "सूचना",
    ],
  },
  {
    id: "employment-gratuity-wages",
    title: "Payment of Gratuity Act, 1972 & Labour Codes",
    category: "Employment law",
    citation: "Payment of Gratuity Act, 1972, Sections 4 & 7",
    portalName: "India Code",
    url: "https://www.indiacode.nic.in/handle/123456789/1480",
    excerpt:
      "Gratuity is payable to an eligible employee on termination after rendering continuous service for not less than five years (except in cases of death or disablement), and employers must determine and pay the amount within the statutory timeframe.",
    options: [
      "Submit Form I written application for gratuity to the employer and preserve acknowledgement.",
      "Escalate unpaid statutory dues before the Controlling Authority / Labour Commissioner.",
      "Issue a formal written demand for withheld salary, experience certificate, and full-and-final settlement.",
    ],
    nextSteps: [
      "Gather appointment letter, salary slips, relieving/termination letter, and PF/UAN records.",
      "Calculate continuous service tenure and last drawn basic + DA.",
      "Consult an employment advocate or Labour Commissioner office in your jurisdiction.",
    ],
    documentsNeeded: [
      "Appointment letter and employment contract",
      "Last 6 months salary slips / bank credits",
      "Resignation acceptance or termination notice",
      "EPF / UAN statement",
    ],
    keywords: [
      "employment",
      "salary",
      "gratuity",
      "termination",
      "wages",
      "employer",
      "hr",
      "नौकरी",
      "वेतन",
    ],
  },
  {
    id: "civil-recovery-contract",
    title: "Indian Contract Act, 1872 & Commercial Courts Act, 2015",
    category: "Civil law",
    citation: "Indian Contract Act, 1872, Sections 73–74; CPC Order XXXVII",
    portalName: "India Code",
    url: "https://www.indiacode.nic.in/handle/123456789/2187",
    excerpt:
      "Provides remedies for breach of contract and recovery of liquidated sums or unpaid invoices based on written agreements, purchase orders, and acknowledged bills.",
    options: [
      "Issue a formal written demand notice setting out invoice numbers, acceptance dates, and payment terms.",
      "Explore pre-institution mediation (mandatory for non-urgent commercial disputes under Section 12A of the Commercial Courts Act, 2015).",
      "Examine eligibility for summary recovery proceedings (Order XXXVII CPC) or MSME Samadhaan if registered under MSMED Act.",
    ],
    nextSteps: [
      "Assemble signed agreements, accepted deliverables, and unpaid tax invoices.",
      "Check jurisdiction and arbitration clauses inside the governing contract.",
      "Consult a civil/commercial advocate to verify limitation periods and forum.",
    ],
    documentsNeeded: [
      "Signed contract / Master Services Agreement",
      "Invoices and proof of delivery or written milestone acceptance",
      "Ledger account and payment reminders",
    ],
    keywords: [
      "invoice",
      "retainer",
      "contract",
      "recovery",
      "unpaid",
      "deposit",
      "civil",
      "lease",
      "अनुबंध",
    ],
  },
];

export interface PublicJusticeResource {
  id: string;
  name: string;
  category: "Legal Aid" | "Consumer" | "Transparency & RTI" | "Public Grievance" | "Digital Advisory";
  location: string;
  serviceType: string;
  purpose: string;
  eligibility: string;
  website: string;
  contact: string;
  verifiedDate: string;
}

export const PUBLIC_JUSTICE_RESOURCES: PublicJusticeResource[] = [
  {
    id: "nalsa",
    name: "National Legal Services Authority (NALSA)",
    category: "Legal Aid",
    location: "All India",
    serviceType: "Free legal representation & Lok Adalat",
    purpose:
      "Provides free legal aid, panel advocates, and Lok Adalat dispute resolution across India under the Legal Services Authorities Act, 1987.",
    eligibility:
      "Women, children, SC/ST members, persons with disabilities, industrial workmen, victims of trafficking/disaster, and persons below prescribed state income thresholds (Section 12, LSA Act).",
    website: "https://nalsa.gov.in/",
    contact: "Helpline 15100 (National Legal Aid Helpline)",
    verifiedDate: "2026-11-15",
  },
  {
    id: "slsa",
    name: "State Legal Services Authorities (SLSA)",
    category: "Legal Aid",
    location: "State Capitals & High Courts",
    serviceType: "State-level legal aid & High Court Legal Services",
    purpose:
      "Implements NALSA schemes at the state level and coordinates High Court Legal Services Committees.",
    eligibility: "Eligible citizens under Section 12 of the Legal Services Authorities Act, 1987.",
    website: "https://nalsa.gov.in/state-legal-services-authorities",
    contact: "Available via State Authority directory on nalsa.gov.in",
    verifiedDate: "2026-11-15",
  },
  {
    id: "dlsa",
    name: "District Legal Services Authorities (DLSA)",
    category: "Legal Aid",
    location: "District Court Complexes",
    serviceType: "District front-office legal clinics & mediation",
    purpose:
      "Operates Front Offices inside District Courts to receive legal aid applications, assign panel advocates, and refer matters to mediation.",
    eligibility: "Eligible citizens residing or litigating within the district jurisdiction.",
    website: "https://nalsa.gov.in/",
    contact: "District Court Front Office / Helpline 15100",
    verifiedDate: "2026-11-15",
  },
  {
    id: "nch",
    name: "National Consumer Helpline (NCH)",
    category: "Consumer",
    location: "All India",
    serviceType: "Pre-litigation consumer grievance resolution",
    purpose:
      "Department of Consumer Affairs portal assisting citizens with pre-litigation resolution of defective goods, refund delays, and service deficiencies.",
    eligibility: "Any consumer as defined under the Consumer Protection Act, 2019.",
    website: "https://consumerhelpline.gov.in/",
    contact: "Toll-free 1915 / 1800-11-4000",
    verifiedDate: "2026-11-18",
  },
  {
    id: "rti-online",
    name: "RTI Online Portal",
    category: "Transparency & RTI",
    location: "Central Ministries & Departments",
    serviceType: "Electronic RTI filing & First Appeal",
    purpose:
      "Official Government of India portal to submit Right to Information applications and First Appeals to Central Public Authorities.",
    eligibility: "Any citizen of India under Section 3 of the RTI Act, 2005.",
    website: "https://rtionline.gov.in/",
    contact: "Portal helpdesk listed on rtionline.gov.in",
    verifiedDate: "2026-11-20",
  },
  {
    id: "cpgrams",
    name: "CPGRAMS (Centralised Public Grievance Redress & Monitoring System)",
    category: "Public Grievance",
    location: "Central & State Ministries",
    serviceType: "Government service grievance tracking",
    purpose:
      "Official portal by DARPG enabling citizens to lodge grievances against public authorities and track departmental redressal.",
    eligibility: "Any citizen facing public service delivery delays or administrative grievances.",
    website: "https://pgportal.gov.in/",
    contact: "Official tracking on pgportal.gov.in",
    verifiedDate: "2026-11-20",
  },
  {
    id: "tele-law",
    name: "Tele-Law (Department of Justice)",
    category: "Digital Advisory",
    location: "Pan-India CSCs & Citizens",
    serviceType: "Pre-litigation legal advice via video/tele-conference",
    purpose:
      "Connects citizens with Panel Lawyers through Common Service Centres (CSCs) and the Tele-Law mobile platform for early legal guidance.",
    eligibility: "Open to citizens; free for categories eligible under Section 12 of the LSA Act.",
    website: "https://www.tele-law.in/",
    contact: "Accessible via nearest CSC or tele-law.in",
    verifiedDate: "2026-11-15",
  },
];

export type AidCostType = "completely_free" | "subsidised";

export interface VerifiedLegalAidProvider {
  id: string;
  name: string;
  organisationType: "Government Authority" | "Statutory Portal" | "Helpline";
  costType: AidCostType;
  costLabel: string;
  location: string;
  statesCovered: string[];
  legalIssues: string[];
  languages: string[];
  eligibilityRequirements: string;
  applicationProcedure: string;
  contact: string;
  applicationUrl: string;
  sourceName: string;
  verifiedDate: string;
}

export const VERIFIED_LEGAL_AID_PROVIDERS: VerifiedLegalAidProvider[] = [
  {
    id: "nalsa-lsams",
    name: "NALSA Legal Aid & LSAMS Online Portal",
    organisationType: "Government Authority",
    costType: "completely_free",
    costLabel: "Completely Free (Statutory)",
    location: "All India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Civil & Tenancy", "Criminal & Bail", "Family & Women", "Labour & Wages", "Consumer"],
    languages: ["English", "Hindi", "Regional Languages"],
    eligibilityRequirements:
      "Women, children, SC/ST persons, persons with disabilities, industrial workmen, victims of trafficking/disaster, persons in custody, or applicants within notified state Section 12(h) income limits.",
    applicationProcedure:
      "Submit an application online via NALSA's Legal Services Management System (LSAMS) or call 15100 with basic identity, case summary, and supporting category/income documents.",
    contact: "Helpline 15100 (National Legal Aid Helpline)",
    applicationUrl: "https://nalsa.gov.in/lsams/",
    sourceName: "National Legal Services Authority (nalsa.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "dlsa-front-office",
    name: "District Legal Services Authority (DLSA) Front Office",
    organisationType: "Government Authority",
    costType: "completely_free",
    costLabel: "Completely Free (Statutory)",
    location: "District Court Complexes Across India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Civil & Tenancy", "Criminal & Bail", "Family & Women", "Labour & Wages", "Motor Accident / Compensation"],
    languages: ["English", "Hindi", "District Official Languages"],
    eligibilityRequirements:
      "Section 12 of the Legal Services Authorities Act, 1987 (including non-means statutory categories and state-notified income limits).",
    applicationProcedure:
      "Visit the DLSA Front Office inside your District Court Complex or request a Para-Legal Volunteer / Panel Advocate assignment through NALSA Helpline 15100.",
    contact: "District Court Front Office · Helpline 15100",
    applicationUrl: "https://nalsa.gov.in/",
    sourceName: "National Legal Services Authority (nalsa.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "slsa-hclsc",
    name: "State Legal Services Authority (SLSA) & High Court Legal Services Committee",
    organisationType: "Government Authority",
    costType: "completely_free",
    costLabel: "Completely Free (Statutory)",
    location: "State Capitals & High Courts",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Criminal & Bail", "Constitutional & Writ", "Family & Women", "Civil & Tenancy"],
    languages: ["English", "Hindi", "State Languages"],
    eligibilityRequirements:
      "Eligible appellants, respondents, or petitioners under Section 12 of the Legal Services Authorities Act, 1987 for High Court proceedings.",
    applicationProcedure:
      "Apply to the High Court Legal Services Committee or State Authority listed in NALSA's state directory with copies of lower court orders and eligibility documents.",
    contact: "State Authority Directory on nalsa.gov.in",
    applicationUrl: "https://nalsa.gov.in/state-legal-services-authorities",
    sourceName: "NALSA State Authority Directory (nalsa.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "sclsc",
    name: "Supreme Court Legal Services Committee (SCLSC)",
    organisationType: "Government Authority",
    costType: "completely_free",
    costLabel: "Completely Free (Statutory)",
    location: "New Delhi (Pan-India Supreme Court Matters)",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Criminal & Bail", "Constitutional & Writ", "Civil & Tenancy"],
    languages: ["English", "Hindi"],
    eligibilityRequirements:
      "Section 12 statutory categories or Section 12(h) Supreme Court annual income criterion (notified under SCLSC rules, subject to official committee verification).",
    applicationProcedure:
      "Apply with certified copy of the High Court judgment/order, brief statement of facts, and eligibility affidavit/proof at SCLSC or via nalsa.gov.in/lsams.",
    contact: "Supreme Court Compound, Tilak Marg, New Delhi · Helpline 15100",
    applicationUrl: "https://nalsa.gov.in/",
    sourceName: "National Legal Services Authority (nalsa.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "tele-law-csc",
    name: "Tele-Law Pre-Litigation Advisory (Department of Justice)",
    organisationType: "Government Authority",
    costType: "completely_free",
    costLabel: "Completely Free for Section 12 / Nominal CSC Citizen Facilitation",
    location: "Pan-India Common Service Centres (CSCs) & Mobile Portal",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Civil & Tenancy", "Family & Women", "Labour & Wages", "Consumer", "RTI & Grievance"],
    languages: ["English", "Hindi", "22 Scheduled Indian Languages"],
    eligibilityRequirements:
      "Free pre-litigation video/telephone consultation with Panel Lawyers for Section 12 eligible citizens; accessible across rural and urban CSCs.",
    applicationProcedure:
      "Visit your nearest Common Service Centre (CSC) with a Para-Legal Volunteer (PLV) or register on the official Tele-Law portal to book a panel advocate slot.",
    contact: "Nearest Common Service Centre (CSC) · tele-law.in",
    applicationUrl: "https://www.tele-law.in/",
    sourceName: "Department of Justice, Government of India (tele-law.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "nch-1915",
    name: "National Consumer Helpline (NCH) & e-Daakhil",
    organisationType: "Statutory Portal",
    costType: "completely_free",
    costLabel: "Completely Free Helpline (Nominal e-Daakhil Commission Fee Waiver for Lower Claims)",
    location: "All India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Consumer"],
    languages: ["English", "Hindi", "Regional Helpline Support"],
    eligibilityRequirements:
      "Any consumer who purchased goods or availed paid services (no lawyer mandatory before Consumer Commissions).",
    applicationProcedure:
      "Call 1915 or register grievance with invoice/receipts at consumerhelpline.gov.in; if unresolved, file complaint electronically via District Consumer Commission.",
    contact: "Toll-Free 1915 / 1800-11-4000",
    applicationUrl: "https://consumerhelpline.gov.in/",
    sourceName: "Department of Consumer Affairs (consumerhelpline.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "ncw-181",
    name: "Women Helpline (181) & National Commission for Women (NCW)",
    organisationType: "Helpline",
    costType: "completely_free",
    costLabel: "Completely Free (24x7 Support & Legal Counselling)",
    location: "All India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Family & Women", "Criminal & Bail"],
    languages: ["English", "Hindi", "State Languages"],
    eligibilityRequirements:
      "Any woman facing domestic violence, harassment, dowry abuse, workplace harassment, or requiring urgent shelter/police/legal aid linkage (women qualify under Section 12(c) LSA Act regardless of income).",
    applicationProcedure:
      "Dial 181 (State Women Helpline) or 112 in immediate danger; lodge non-emergency complaints online with NCW at ncw.nic.in or call 7827170170.",
    contact: "181 (Women Helpline) · 7827170170 (NCW 24x7) · 112 (Emergency)",
    applicationUrl: "https://www.ncw.gov.in/",
    sourceName: "Ministry of Women & Child Development / NCW",
    verifiedDate: "2026-12-01",
  },
  {
    id: "cybercrime-1930",
    name: "National Cyber Crime Reporting Portal & Helpline 1930",
    organisationType: "Statutory Portal",
    costType: "completely_free",
    costLabel: "Completely Free (Government Reporting)",
    location: "All India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["Cyber & Financial Fraud", "Criminal & Bail"],
    languages: ["English", "Hindi", "Regional Support"],
    eligibilityRequirements:
      "Any citizen experiencing online financial fraud, UPI/card scam, cyberstalking, or digital impersonation.",
    applicationProcedure:
      "Call 1930 immediately (within minutes/hours of unauthorised debit) to freeze suspect transfers, and submit full details at cybercrime.gov.in.",
    contact: "Toll-Free 1930 · cybercrime.gov.in",
    applicationUrl: "https://cybercrime.gov.in/",
    sourceName: "Ministry of Home Affairs (cybercrime.gov.in)",
    verifiedDate: "2026-12-01",
  },
  {
    id: "cpgrams-rti",
    name: "CPGRAMS Public Grievance & RTI Online Portal",
    organisationType: "Statutory Portal",
    costType: "subsidised",
    costLabel: "CPGRAMS Free · RTI ₹10 Fee (Free for BPL Applicants)",
    location: "All India",
    statesCovered: ["All States & UTs"],
    legalIssues: ["RTI & Grievance", "Labour & Wages"],
    languages: ["English", "Hindi"],
    eligibilityRequirements:
      "Any Indian citizen; RTI application fee (Rs. 10 for Central Public Authorities) is waived for Below Poverty Line (BPL) cardholders under Section 7(5), RTI Act, 2005.",
    applicationProcedure:
      "Submit delayed pension, ration, land record, or department grievances free at pgportal.gov.in, or seek public information online at rtionline.gov.in.",
    contact: "pgportal.gov.in · rtionline.gov.in",
    applicationUrl: "https://pgportal.gov.in/",
    sourceName: "DARPG & DoPT, Government of India",
    verifiedDate: "2026-12-01",
  },
];

export interface KnowYourRightsTopic {
  id: string;
  category: "Civil" | "Criminal" | "Emergency & Safety";
  titleEn: string;
  titleHi: string;
  summaryEn: string;
  summaryHi: string;
  rightsEn: string[];
  rightsHi: string[];
  nextStepsEn: string[];
  nextStepsHi: string[];
  officialSourceName: string;
  officialUrl: string;
}

export const KNOW_YOUR_RIGHTS_TOPICS: KnowYourRightsTopic[] = [
  {
    id: "arrest-bail",
    category: "Criminal",
    titleEn: "Arrest, Police Questioning & Right to Free Legal Aid",
    titleHi: "गिरफ्तारी, पुलिस पूछताछ और मुफ्त कानूनी सहायता का अधिकार",
    summaryEn:
      "Every person questioned or arrested in India has constitutional and statutory safeguards, including free legal aid if unable to afford a lawyer.",
    summaryHi:
      "भारत में किसी भी व्यक्ति से पूछताछ या गिरफ्तारी होने पर संवैधानिक और कानूनी सुरक्षा प्राप्त है, जिसमें वकील न रख पाने पर मुफ्त कानूनी सहायता भी शामिल है।",
    rightsEn: [
      "Right to be informed of the grounds of arrest and whether the offence is bailable (Article 22(1), Constitution of India & BNSS).",
      "Right to consult and be represented by an advocate of choice, or obtain free duty counsel through DLSA/NALSA under Section 12(g) if in custody.",
      "Right to be produced before a Magistrate within 24 hours of arrest (excluding travel time).",
      "Right to inform a nominated family member or friend and request medical examination.",
    ],
    rightsHi: [
      "गिरफ्तारी का कारण जानने और अपराध जमानती है या नहीं, यह जानने का अधिकार (अनुच्छेद 22(1) व BNSS)।",
      "अपनी पसंद के वकील से सलाह लेने या हिरासत में होने पर धारा 12(g) के तहत DLSA/NALSA से मुफ्त वकील पाने का अधिकार।",
      "गिरफ्तारी के 24 घंटे के भीतर (यात्रा समय छोड़कर) मजिस्ट्रेट के सामने पेश किए जाने का अधिकार।",
      "परिवार या मित्र को सूचित करने और चिकित्सीय जांच कराने का अधिकार।",
    ],
    nextStepsEn: [
      "Stay calm, ask politely for the arrest memo and grounds, and contact a trusted family member immediately.",
      "Call NALSA Legal Aid Helpline 15100 to request a remand/duty advocate if you cannot afford private counsel.",
      "Ensure the date, time, and injuries (if any) are recorded during Magistrate production.",
    ],
    nextStepsHi: [
      "शांत रहें, अरेस्ट मेमो व कारण पूछें और तुरंत किसी विश्वसनीय परिजन को सूचित करें।",
      "यदि निजी वकील का खर्च नहीं उठा सकते, तो ड्यूटी वकील के लिए NALSA हेल्पलाइन 15100 पर कॉल करें।",
      "मजिस्ट्रेट के सामने पेशी के दौरान तारीख, समय और यदि कोई चोट हो तो उसका विवरण दर्ज कराएं।",
    ],
    officialSourceName: "NALSA & Constitution of India (India Code)",
    officialUrl: "https://nalsa.gov.in/",
  },
  {
    id: "fir-zero-fir",
    category: "Criminal",
    titleEn: "Filing an FIR, Zero FIR & What to Do If Refused",
    titleHi: "FIR, ज़ीरो FIR दर्ज कराना और पुलिस द्वारा मना करने पर उपाय",
    summaryEn:
      "For cognizable offences (serious crimes such as assault, theft, fraud, or harassment), police cannot refuse registration solely over jurisdiction limits.",
    summaryHi:
      "संज्ञेय अपराधों (जैसे मारपीट, चोरी, धोखाधड़ी या उत्पीड़न) में पुलिस केवल थाना क्षेत्र की सीमा के आधार पर रिपोर्ट दर्ज करने से मना नहीं कर सकती।",
    rightsEn: [
      "Right to file a Zero FIR at any police station regardless of where the incident took place (transferred later to the jurisdictional station).",
      "Right to receive a free copy of the registered FIR immediately.",
      "If a Station House Officer refuses to register a cognizable offence, you may send the complaint in writing to the Superintendent of Police (SP) / DCP or approach the jurisdictional Magistrate.",
    ],
    rightsHi: [
      "घटना कहीं भी हुई हो, किसी भी थाने में ज़ीरो FIR (Zero FIR) दर्ज कराने का अधिकार।",
      "दर्ज की गई FIR की मुफ्त प्रति तुरंत प्राप्त करने का अधिकार।",
      "यदि थाना प्रभारी रिपोर्ट लिखने से मना करे, तो आप लिखित शिकायत पुलिस अधीक्षक (SP/DCP) को भेज सकते हैं या मजिस्ट्रेट के समक्ष आवेदन दे सकते हैं।",
    ],
    nextStepsEn: [
      "Write down exact dates, times, names, and keep copies of photos, messages, or medical reports (MLC).",
      "Submit your written complaint at the police station and obtain a stamped receiving / DD entry number.",
      "Seek free DLSA / Tele-Law guidance if you need help drafting an SP complaint.",
    ],
    nextStepsHi: [
      "तारीख, समय, घटना का विवरण लिखें और फोटो, चैट व मेडिकल रिपोर्ट की प्रति संभाल कर रखें।",
      "थाने में लिखित शिकायत दें और मुहर लगी पावती (receiving / DD नंबर) अवश्य लें।",
      "SP शिकायत लिखने में मदद के लिए DLSA या टेली-लॉ (Tele-Law) की मुफ्त सलाह लें।",
    ],
    officialSourceName: "India Code — Bharatiya Nagarik Suraksha Sanhita (BNSS)",
    officialUrl: "https://www.indiacode.nic.in/",
  },
  {
    id: "domestic-violence",
    category: "Emergency & Safety",
    titleEn: "Domestic Violence, Harassment & Women's Free Legal Aid",
    titleHi: "घरेलू हिंसा, उत्पीड़न और महिलाओं के लिए मुफ्त कानूनी सहायता",
    summaryEn:
      "Women facing physical, emotional, verbal, or economic abuse at home can seek emergency protection, residence orders, maintenance, and completely free legal aid regardless of income.",
    summaryHi:
      "घर में शारीरिक, मानसिक या आर्थिक हिंसा का सामना कर रही महिलाएं आय की परवाह किए बिना सुरक्षा आदेश, निवास अधिकार, भरण-पोषण और पूरी तरह मुफ्त कानूनी सहायता पा सकती हैं।",
    rightsEn: [
      "Every woman qualifies for free legal services under Section 12(c) of the Legal Services Authorities Act regardless of household income.",
      "Under the Protection of Women from Domestic Violence Act, 2005 (PWDVA), you can seek Protection Orders, Residence Rights in a shared household, and Monetary Relief.",
      "24x7 emergency police (112) and Women Helpline (181) assistance without cost.",
    ],
    rightsHi: [
      "लीगल सर्विसेज अथॉरिटीज एक्ट की धारा 12(c) के तहत हर महिला को आय सीमा के बिना मुफ्त कानूनी सहायता का अधिकार है।",
      "घरेलू हिंसा से महिला संरक्षण अधिनियम, 2005 के तहत सुरक्षा आदेश, साझा घर में रहने का अधिकार और आर्थिक सहायता की मांग की जा सकती है।",
      "आपात स्थिति में 112 (पुलिस) और 181 (महिला हेल्पलाइन) 24 घंटे मुफ्त उपलब्ध हैं।",
    ],
    nextStepsEn: [
      "If you are in immediate physical danger, dial 112 or 181 first.",
      "Save medical records, messages, and emergency call records safely in Evidence Vault or with a trusted person.",
      "Contact a Protection Officer or DLSA Front Office (15100) to file a Domestic Incident Report (DIR) free of cost.",
    ],
    nextStepsHi: [
      "तत्काल शारीरिक खतरा होने पर सबसे पहले 112 या 181 पर कॉल करें।",
      "मेडिकल पर्ची, मैसेज और सबूत किसी सुरक्षित जगह या Evidence Vault में संभालें।",
      "मुफ्त सहायता व डोमेस्टिक इंसिडेंट रिपोर्ट (DIR) के लिए प्रोटेक्शन ऑफिसर या DLSA (15100) से संपर्क करें।",
    ],
    officialSourceName: "NCW & India Code — PWDVA, 2005",
    officialUrl: "https://www.ncw.gov.in/",
  },
  {
    id: "tenancy-deposit",
    category: "Civil",
    titleEn: "Tenants, Eviction Due Process & Security Deposit Refunds",
    titleHi: "किरायेदारी, बेदखली की कानूनी प्रक्रिया और सिक्योरिटी डिपॉजिट वापसी",
    summaryEn:
      "Landlords generally cannot forcibly throw a tenant out or cut essential water/electricity without following due legal procedure or contractual notice terms.",
    summaryHi:
      "मकान मालिक बिना कानूनी प्रक्रिया और अनुबंध की शर्तों के किसी किरायेदार को जबरदस्ती बाहर नहीं निकाल सकता या बिजली-पानी बंद नहीं कर सकता।",
    rightsEn: [
      "Protection against unlawful physical dispossession or utility disconnection without court/rent-authority orders under applicable state Rent Control laws.",
      "Right to written notice as stated in the rent agreement and return of refundable security deposit after verified deductions.",
      "Eligible tenants under Section 12 can obtain free legal aid from DLSA.",
    ],
    rightsHi: [
      "बिना कानूनी आदेश के जबरन बेदखली या बिजली-पानी काटने से कानूनी सुरक्षा।",
      "किराया अनुबंध के अनुसार लिखित नोटिस पाने और वैध कटौती के बाद सिक्योरिटी डिपॉजिट वापस पाने का अधिकार।",
      "पात्र नागरिक DLSA से मुफ्त कानूनी सहायता प्राप्त कर सकते हैं।",
    ],
    nextStepsEn: [
      "Keep copies of the rent agreement, bank/UPI rent receipts, and handover photos with timestamps.",
      "Send a polite written notice requesting deposit refund or stating you are following due notice terms.",
      "Check free pre-litigation mediation at DLSA or Tele-Law before paying high private litigation fees.",
    ],
    nextStepsHi: [
      "किराया अनुबंध, बैंक/UPI रसीदें और घर खाली करते समय की तारीख सहित फोटो सुरक्षित रखें।",
      "सिक्योरिटी डिपॉजिट वापसी के लिए लिखित नोटिस या ईमेल/संदेश भेजें।",
      "मुकदमे से पहले DLSA मध्यस्थता या टेली-लॉ से मुफ्त सलाह लें।",
    ],
    officialSourceName: "Department of Justice (Tele-Law & NALSA)",
    officialUrl: "https://www.tele-law.in/",
  },
  {
    id: "wages-employment",
    category: "Civil",
    titleEn: "Unpaid Salary, Gratuity & Industrial Workman Protections",
    titleHi: "बकाया वेतन, ग्रेच्युटी और श्रमिक अधिकार",
    summaryEn:
      "Workers facing unpaid wages, withheld settlement, or wrongful termination have low-cost statutory remedies before Labour Commissioners and free legal aid if qualifying as industrial workmen.",
    summaryHi:
      "वेतन न मिलने या गलत तरीके से नौकरी से निकाले जाने पर लेबर कमिश्नर के समक्ष कम खर्च में शिकायत की जा सकती है, और इंडस्ट्रियल वर्कमैन को मुफ्त कानूनी सहायता का अधिकार है।",
    rightsEn: [
      "Industrial workmen qualify for free legal services under Section 12(f) of the Legal Services Authorities Act.",
      "Right to timely payment of earned wages, provident fund (EPF), and gratuity (where 5 years continuous service applies under Payment of Gratuity Act, 1972).",
      "Right to file conciliation/claim applications with the State or Central Labour Commissioner.",
    ],
    rightsHi: [
      "धारा 12(f) के तहत इंडस्ट्रियल वर्कमैन को मुफ्त कानूनी सहायता का अधिकार प्राप्त है।",
      "किए गए कार्य का वेतन, EPF और पात्रता होने पर ग्रेच्युटी पाने का अधिकार।",
      "श्रम आयुक्त (Labour Commissioner) या समाधान पोर्टल पर दावा दायर करने का अधिकार।",
    ],
    nextStepsEn: [
      "Save appointment letters, payslips, attendance records, and resignation/termination emails.",
      "Send a formal written demand for dues; if unpaid, approach the jurisdictional Labour Office or Tele-Law.",
    ],
    nextStepsHi: [
      "नियुक्ति पत्र, सैलरी स्लिप, उपस्थिति रिकॉर्ड और ईमेल सुरक्षित रखें।",
      "बकाया भुगतान के लिए लिखित मांग भेजें और समाधान न होने पर श्रम कार्यालय या टेली-लॉ से संपर्क करें।",
    ],
    officialSourceName: "India Code — Payment of Wages & Gratuity Acts",
    officialUrl: "https://www.indiacode.nic.in/",
  },
  {
    id: "cyber-fraud",
    category: "Emergency & Safety",
    titleEn: "UPI Scams, Online Financial Fraud & Cyber Harassment",
    titleHi: "UPI धोखाधड़ी, ऑनलाइन ठगी और साइबर उत्पीड़न",
    summaryEn:
      "Fast reporting is critical in digital payment scams so banking nodal desks can attempt to put disputed funds on hold before withdrawal.",
    summaryHi:
      "ऑनलाइन या UPI ठगी में तुरंत शिकायत करना बेहद ज़रूरी है ताकि बैंक संदिग्ध लेनदेन पर रोक लगाने का प्रयास कर सकें।",
    rightsEn: [
      "Free official reporting via National Cybercrime Helpline 1930 and cybercrime.gov.in.",
      "Zero-liability / limited-liability customer protection rules under RBI circular where unauthorised transactions are promptly reported to the bank.",
    ],
    rightsHi: [
      "राष्ट्रीय साइबर क्राइम हेल्पलाइन 1930 और cybercrime.gov.in पर पूरी तरह मुफ्त शिकायत दर्ज करने का अधिकार।",
      "अनधिकृत बैंक लेनदेन की तुरंत सूचना देने पर RBI दिशानिर्देशों के तहत ग्राहक सुरक्षा।",
    ],
    nextStepsEn: [
      "Call 1930 immediately AND report at cybercrime.gov.in with transaction ID (UTR), date, time, and account details.",
      "Notify your bank's fraud helpline in writing immediately and keep the complaint reference number.",
    ],
    nextStepsHi: [
      "तुरंत 1930 पर कॉल करें और UTR/ट्रांजेक्शन नंबर के साथ cybercrime.gov.in पर रिपोर्ट दर्ज करें।",
      "अपने बैंक को तुरंत लिखित/ईमेल से सूचित करें और शिकायत नंबर सुरक्षित रखें।",
    ],
    officialSourceName: "National Cyber Crime Reporting Portal",
    officialUrl: "https://cybercrime.gov.in/",
  },
  {
    id: "consumer-rti",
    category: "Civil",
    titleEn: "Consumer Refunds & Public Grievances (RTI / CPGRAMS)",
    titleHi: "उपभोक्ता रिफंड, RTI और सरकारी शिकायत निवारण (CPGRAMS)",
    summaryEn:
      "Citizens do not need to hire expensive lawyers to raise everyday consumer warranty disputes, public service delays, or RTI information requests.",
    summaryHi:
      "दैनिक उपभोक्ता विवाद, वारंटी रिफंड, सरकारी देरी या RTI आवेदन के लिए नागरिकों को महंगे वकील की आवश्यकता नहीं होती।",
    rightsEn: [
      "Free pre-litigation mediation via National Consumer Helpline (1915) under the Consumer Protection Act, 2019.",
      "Right to seek public records under the RTI Act, 2005 (free for Below Poverty Line cardholders).",
      "Free central/state department grievance tracking via CPGRAMS (pgportal.gov.in).",
    ],
    rightsHi: [
      "उपभोक्ता संरक्षण अधिनियम 2019 के तहत 1915 (NCH) पर मुफ्त प्री-लिटिगेशन सहायता।",
      "RTI अधिनियम 2005 के तहत सरकारी जानकारी मांगने का अधिकार (BPL कार्डधारकों के लिए शुल्क माफ)।",
      "CPGRAMS (pgportal.gov.in) पर सरकारी विभागों की शिकायत मुफ्त ट्रैक करने की सुविधा।",
    ],
    nextStepsEn: [
      "Gather invoice/receipts or application numbers, draft a crisp notice in Document Studio, and submit on NCH, RTI Online, or CPGRAMS.",
    ],
    nextStepsHi: [
      "बिल, रसीद या आवेदन संख्या संभालें, Document Studio से प्रारूप तैयार करें और संबंधित सरकारी पोर्टल पर दर्ज करें।",
    ],
    officialSourceName: "NCH, RTI Online & CPGRAMS",
    officialUrl: "https://consumerhelpline.gov.in/",
  },
];
