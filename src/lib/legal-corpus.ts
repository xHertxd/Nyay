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
