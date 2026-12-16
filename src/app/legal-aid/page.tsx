"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  HandHeart,
  Info,
  Phone,
  Scale,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react";
import {
  VERIFIED_LEGAL_AID_PROVIDERS,
  type VerifiedLegalAidProvider,
} from "@/lib/legal-corpus";

interface AssessmentResult {
  eligibilityStatus: string;
  headline: string;
  summary: string;
  locationLabel: string;
  matchedSection12: { clause: string; reason: string }[];
  recommendedProviders: VerifiedLegalAidProvider[];
  channels: { name: string; url: string; description: string }[];
  checklist: string[];
  disclaimer: string;
}

interface MarketplaceAdvocate {
  id: string;
  uniqueCode?: string;
  fullName: string;
  city: string;
  jurisdiction?: string;
  lawyerCategory?: string;
  civilSpecialties?: string[];
  criminalSpecialties?: string[];
  feeMin?: number | null;
  feeMax?: number | null;
  publicContactEmail?: string | null;
  publicContactPhone?: string | null;
}

type AidStatus =
  | "submitted"
  | "under_review"
  | "organisation_contacted"
  | "advocate_assigned"
  | "appointment_scheduled"
  | "assistance_received";

interface AidApplication {
  id: string;
  referenceCode: string;
  applicantName: string;
  stateUt: string;
  district: string;
  issueCategory: string;
  issueSummary: string;
  householdIncomeRange: string;
  eligibilityCategories: string[];
  targetOrganisation: string;
  preferredLanguage: string;
  consentGranted: boolean;
  status: AidStatus;
  statusLabel: string;
  assignedAdvocateName: string;
  appointmentAt: string | null;
  statusHistory: {
    status: AidStatus;
    label: string;
    note: string;
    actorName: string;
    timestamp: string;
  }[];
  createdAt: string;
}

interface AidNotification {
  id: string;
  title: string;
  content: string;
  readAt: string | null;
  createdAt: string;
}

const TRACKED_STAGES: { id: AidStatus; label: string }[] = [
  { id: "submitted", label: "Submitted" },
  { id: "under_review", label: "Under review" },
  { id: "organisation_contacted", label: "Org contacted" },
  { id: "advocate_assigned", label: "Advocate assigned" },
  { id: "appointment_scheduled", label: "Appointment" },
  { id: "assistance_received", label: "Assistance received" },
];

const INDIAN_STATES_UTS = [
  "Delhi (NCT)",
  "Maharashtra",
  "Uttar Pradesh",
  "Karnataka",
  "Tamil Nadu",
  "Haryana",
  "West Bengal",
  "Gujarat",
  "Rajasthan",
  "Telangana",
  "Kerala",
  "Bihar",
  "Madhya Pradesh",
  "Punjab",
  "Odisha",
  "Assam",
  "Jharkhand",
  "Uttarakhand",
  "Chandigarh",
  "Other State / UT",
];

const ISSUE_CATEGORIES = [
  "All",
  "Civil & Tenancy",
  "Criminal & Bail",
  "Family & Women",
  "Labour & Wages",
  "Consumer",
  "Cyber & Financial Fraud",
  "RTI & Grievance",
  "Constitutional & Writ",
];

function LegalAidHubInner() {
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"discover" | "assess" | "track">(
    "discover"
  );

  // Discover filters
  const [searchQuery, setSearchQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("All");
  const [issueFilter, setIssueFilter] = useState("All");
  const [languageFilter, setLanguageFilter] = useState("All");
  const [costFilter, setCostFilter] = useState<
    "all" | "completely_free" | "subsidised" | "paid"
  >("all");
  const [advocates, setAdvocates] = useState<MarketplaceAdvocate[]>([]);

  // Financial Assessment state
  const [stateUt, setStateUt] = useState(() => searchParams.get("state") || "Delhi (NCT)");
  const [district, setDistrict] = useState("");
  const [issueCategory, setIssueCategory] = useState(
    () => searchParams.get("issue") || "Civil & Tenancy"
  );
  const [householdIncomeRange, setHouseholdIncomeRange] = useState<
    "prefer_not_to_say" | "under_1l" | "1l_to_3l" | "3l_to_5l" | "above_5l"
  >("prefer_not_to_say");
  const [matterForum, setMatterForum] = useState<
    "district_or_state" | "high_court" | "supreme_court"
  >("district_or_state");
  const [isWomanOrChild, setIsWomanOrChild] = useState(false);
  const [isScOrSt, setIsScOrSt] = useState(false);
  const [hasDisability, setHasDisability] = useState(false);
  const [isIndustrialWorkman, setIsIndustrialWorkman] = useState(false);
  const [isInCustody, setIsInCustody] = useState(false);
  const [isDisasterOrTraffickingVictim, setIsDisasterOrTraffickingVictim] =
    useState(false);
  const [isSeniorCitizen, setIsSeniorCitizen] = useState(false);
  const [assessLoading, setAssessLoading] = useState(false);
  const [assessError, setAssessError] = useState<string | null>(null);
  const [assessResult, setAssessResult] = useState<AssessmentResult | null>(null);

  // Application & Tracking state
  const [applications, setApplications] = useState<AidApplication[]>([]);
  const [notifications, setNotifications] = useState<AidNotification[]>([]);
  const [trackerAuthError, setTrackerAuthError] = useState<string | null>(null);
  const [targetOrganisation, setTargetOrganisation] = useState(
    "District Legal Services Authority (DLSA) / NALSA"
  );
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [issueSummary, setIssueSummary] = useState("");
  const [consentGranted, setConsentGranted] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [updatingAppId, setUpdatingAppId] = useState<string | null>(null);

  const refreshApplications = useCallback(async () => {
    try {
      const res = await fetch("/api/legal-aid/applications", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setTrackerAuthError(
          data.error || "Sign in to submit and track legal aid applications."
        );
        return;
      }
      setTrackerAuthError(null);
      setApplications(data.applications ?? []);
      setNotifications(data.notifications ?? []);
    } catch {
      setTrackerAuthError("Could not reach Application Tracker.");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/lawyers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.connected && Array.isArray(d.lawyers)) {
          setAdvocates(d.lawyers);
        }
      })
      .catch(() => {});

    fetch("/api/legal-aid/applications", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setTrackerAuthError(
            data.error || "Sign in to submit and track legal aid applications."
          );
          return;
        }
        setTrackerAuthError(null);
        setApplications(data.applications ?? []);
        setNotifications(data.notifications ?? []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const filteredProviders = useMemo(() => {
    if (costFilter === "paid") return [];
    const q = searchQuery.trim().toLowerCase();
    return VERIFIED_LEGAL_AID_PROVIDERS.filter((p) => {
      if (costFilter !== "all" && p.costType !== costFilter) return false;
      if (
        locationFilter !== "All" &&
        !p.location.toLowerCase().includes(locationFilter.toLowerCase()) &&
        !p.statesCovered.includes("All States & UTs")
      ) {
        return false;
      }
      if (issueFilter !== "All" && !p.legalIssues.includes(issueFilter)) {
        return false;
      }
      if (
        languageFilter !== "All" &&
        !p.languages.some((l) =>
          l.toLowerCase().includes(languageFilter.toLowerCase())
        )
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.eligibilityRequirements.toLowerCase().includes(q) ||
        p.legalIssues.join(" ").toLowerCase().includes(q)
      );
    });
  }, [costFilter, locationFilter, issueFilter, languageFilter, searchQuery]);

  const filteredAdvocates = useMemo(() => {
    if (costFilter === "completely_free") {
      return advocates.filter((a) => a.feeMin === 0);
    }
    if (costFilter === "subsidised") {
      return advocates.filter(
        (a) => typeof a.feeMin === "number" && a.feeMin > 0 && a.feeMin <= 2000
      );
    }
    if (costFilter === "paid") {
      return advocates;
    }
    return advocates;
  }, [advocates, costFilter]);

  const handleAssess = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssessLoading(true);
    setAssessError(null);
    try {
      const res = await fetch("/api/legal-aid/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateUt,
          district,
          issueCategory,
          householdIncomeRange,
          matterForum,
          isWomanOrChild,
          isScOrSt,
          hasDisability,
          isIndustrialWorkman,
          isInCustody,
          isDisasterOrTraffickingVictim,
          isSeniorCitizen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAssessError(data.error || "Unable to complete assessment.");
        return;
      }
      setAssessResult(data as AssessmentResult);
    } catch {
      setAssessError("Network error while assessing eligibility.");
    } finally {
      setAssessLoading(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitLoading(true);
    setSubmitError(null);

    const selectedCategories = [
      isWomanOrChild ? "Woman or Child (Section 12(c))" : null,
      isScOrSt ? "SC / ST (Section 12(a))" : null,
      hasDisability ? "Person with Disability (Section 12(d))" : null,
      isIndustrialWorkman ? "Industrial Workman (Section 12(f))" : null,
      isInCustody ? "Person in Custody (Section 12(g))" : null,
      isDisasterOrTraffickingVictim ? "Disaster / Trafficking Victim (Section 12(b)/(e))" : null,
      isSeniorCitizen ? "Senior Citizen" : null,
    ].filter((x): x is string => Boolean(x));

    try {
      const res = await fetch("/api/legal-aid/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateUt,
          district,
          issueCategory,
          issueSummary,
          householdIncomeRange,
          eligibilityCategories: selectedCategories,
          targetOrganisation,
          preferredLanguage,
          consentGranted,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not submit application.");
        return;
      }
      setIssueSummary("");
      setConsentGranted(false);
      await refreshApplications();
    } catch {
      setSubmitError("Network error while submitting application.");
    } finally {
      setSubmitLoading(false);
    }
  };

  const updateApplicationStage = async (
    id: string,
    nextStatus: AidStatus,
    note: string
  ) => {
    setUpdatingAppId(id);
    try {
      const res = await fetch("/api/legal-aid/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus, note }),
      });
      if (res.ok) {
        await refreshApplications();
      }
    } finally {
      setUpdatingAppId(null);
    }
  };

  const markNotificationsRead = async () => {
    await fetch("/api/legal-aid/applications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markNotificationsRead: true }),
    });
    await refreshApplications();
  };

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="max-w-5xl mx-auto space-y-8 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <HandHeart className="w-3.5 h-3.5" strokeWidth={1.5} />
            Legal Aid Hub · Free, Subsidised &amp; Transparent Options
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Free &amp; Subsidised Legal Aid
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Discover verified statutory legal services authorities, assess Section
            12 eligibility without automatic rejection, and track your legal aid
            journey with explicit consent.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/triage"
            className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center"
          >
            Not sure? Start triage
          </Link>
          <Link
            href="/rights"
            className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center"
          >
            Know your rights
          </Link>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#0F1E33]/10 pb-3">
        {[
          ["discover", "1. Find Legal Aid Providers"],
          ["assess", "2. Financial Eligibility Check"],
          [
            "track",
            `3. Application & Journey Tracker${
              applications.length > 0 ? ` (${applications.length})` : ""
            }`,
          ],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id as "discover" | "assess" | "track")}
            className={`h-9 px-4 rounded-lg text-[13px] font-medium cursor-pointer transition-colors ${
              activeTab === id
                ? "bg-[#0F1E33] text-white"
                : "bg-[#FAF8F4] text-[#435166] hover:bg-[#F3EFE6] hover:text-[#0F1E33]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: DISCOVER LEGAL AID */}
      {activeTab === "discover" && (
        <div className="space-y-6">
          <div className="nyaya-surface rounded-2xl p-5 space-y-4 nyaya-shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-4 relative">
                <Search
                  className="w-4 h-4 text-[#6F7B8C] absolute left-3 top-3"
                  strokeWidth={1.5}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search NALSA, DLSA, Tele-Law, issue..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                />
              </div>

              <select
                aria-label="Filter by legal issue"
                value={issueFilter}
                onChange={(e) => setIssueFilter(e.target.value)}
                className="md:col-span-3 h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
              >
                {ISSUE_CATEGORIES.map((iss) => (
                  <option key={iss} value={iss}>
                    {iss === "All" ? "All legal issues" : iss}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by language"
                value={languageFilter}
                onChange={(e) => setLanguageFilter(e.target.value)}
                className="md:col-span-2 h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
              >
                <option value="All">All languages</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Regional">Regional Languages</option>
              </select>

              <select
                aria-label="Filter by cost type"
                value={costFilter}
                onChange={(e) =>
                  setCostFilter(
                    e.target.value as
                      | "all"
                      | "completely_free"
                      | "subsidised"
                      | "paid"
                  )
                }
                className="md:col-span-3 h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
              >
                <option value="all">All types (Free, Subsidised &amp; Advocates)</option>
                <option value="completely_free">Completely Free Only</option>
                <option value="subsidised">Subsidised / Fee-Capped Only</option>
                <option value="paid">Registered Marketplace Advocates</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#6F7B8C]">
              <span>
                Only verified Indian statutory authorities and registered platform advocates are listed — never unverified third-party claims.
              </span>
              <input
                value={locationFilter === "All" ? "" : locationFilter}
                onChange={(e) => setLocationFilter(e.target.value || "All")}
                placeholder="Filter location (e.g., Delhi, All India)..."
                className="h-8 px-2.5 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[12px] text-[#0F1E33]"
              />
            </div>
          </div>

          {filteredProviders.length > 0 && (
            <div className="space-y-4">
              {filteredProviders.map((prov) => (
                <article
                  key={prov.id}
                  className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#0F1E33]/8 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${
                            prov.costType === "completely_free"
                              ? "bg-[#E6F2EC] text-[#265E43]"
                              : "bg-[#FBF2E4] text-[#9A580A]"
                          }`}
                        >
                          {prov.costLabel}
                        </span>
                        <span className="text-[#6F7B8C]">
                          {prov.organisationType} · {prov.location}
                        </span>
                      </div>
                      <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                        {prov.name}
                      </h2>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTargetOrganisation(prov.name);
                          setActiveTab("track");
                        }}
                        className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium hover:bg-[#1A2F4D] cursor-pointer"
                      >
                        Prepare &amp; track application
                      </button>
                      <a
                        href={prov.applicationUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center gap-1"
                      >
                        Official portal
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </a>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px] text-[#435166]">
                    <div>
                      <div className="text-[12px] font-medium text-[#0F1E33] mb-0.5">
                        Eligibility criteria
                      </div>
                      <p>{prov.eligibilityRequirements}</p>
                    </div>
                    <div>
                      <div className="text-[12px] font-medium text-[#0F1E33] mb-0.5">
                        How to apply
                      </div>
                      <p>{prov.applicationProcedure}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#435166] pt-1 border-t border-[#0F1E33]/8">
                    <span className="inline-flex items-center gap-1.5 text-[#0F1E33]">
                      <Phone className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                      {prov.contact}
                    </span>
                    <span className="text-[#6F7B8C] font-mono-meta text-[11px]">
                      Source: {prov.sourceName} · Verified {prov.verifiedDate}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}

          {filteredAdvocates.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between border-b border-[#0F1E33]/10 pb-2">
                <h2 className="font-editorial text-[20px] font-medium text-[#0F1E33]">
                  Registered NYAY Advocates ({filteredAdvocates.length})
                </h2>
                <Link
                  href="/connect"
                  className="text-[12px] font-medium text-[#7D5C1E] hover:underline"
                >
                  Open full Advocate Marketplace
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredAdvocates.slice(0, 6).map((adv) => {
                  const isFree = adv.feeMin === 0;
                  const isSub =
                    typeof adv.feeMin === "number" &&
                    adv.feeMin > 0 &&
                    adv.feeMin <= 2000;
                  return (
                    <div
                      key={adv.id}
                      className="nyaya-surface rounded-xl p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <span
                          className={`inline-block text-[10px] font-mono-meta px-2 py-0.5 rounded ${
                            isFree
                              ? "bg-[#E6F2EC] text-[#265E43]"
                              : isSub
                              ? "bg-[#FBF2E4] text-[#9A580A]"
                              : "bg-[#FAF8F4] border border-[#0F1E33]/10 text-[#435166]"
                          }`}
                        >
                          {isFree
                            ? "Free / Pro-Bono Declared"
                            : isSub
                            ? "Subsidised / Low Fee"
                            : "Paid Consultation"}
                        </span>
                        <div className="text-[14px] font-medium text-[#0F1E33]">
                          {adv.fullName}
                        </div>
                        <div className="text-[12px] text-[#435166]">
                          {adv.city}
                          {typeof adv.feeMin === "number"
                            ? ` · From ₹${adv.feeMin.toLocaleString("en-IN")}/hearing`
                            : ""}
                        </div>
                      </div>
                      <Link
                        href={`/lawyer/${adv.id}`}
                        className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 text-[12px] text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center shrink-0"
                      >
                        Profile
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FINANCIAL ELIGIBILITY CHECK */}
      {activeTab === "assess" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAssess}
            className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#435166]">
                  State / UT
                </label>
                <select
                  value={stateUt}
                  onChange={(e) => setStateUt(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                >
                  {INDIAN_STATES_UTS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#435166]">
                  District
                </label>
                <input
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="e.g., South Delhi, Pune"
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#435166]">
                  Type of legal issue
                </label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                >
                  {ISSUE_CATEGORIES.filter((i) => i !== "All").map((iss) => (
                    <option key={iss} value={iss}>
                      {iss}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[#435166]">
                  Court / Forum
                </label>
                <select
                  value={matterForum}
                  onChange={(e) =>
                    setMatterForum(
                      e.target.value as
                        | "district_or_state"
                        | "high_court"
                        | "supreme_court"
                    )
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                >
                  <option value="district_or_state">District Court / Commission</option>
                  <option value="high_court">High Court (SLSA / HCLSC)</option>
                  <option value="supreme_court">Supreme Court (SCLSC)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5 max-w-md">
              <label className="text-[12px] font-medium text-[#435166]">
                Approximate annual household income range (Optional — we never reject anyone automatically)
              </label>
              <select
                value={householdIncomeRange}
                onChange={(e) =>
                  setHouseholdIncomeRange(
                    e.target.value as typeof householdIncomeRange
                  )
                }
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
              >
                <option value="prefer_not_to_say">Prefer not to say</option>
                <option value="under_1l">Up to ₹1,00,000 / year</option>
                <option value="1l_to_3l">₹1,00,000 – ₹3,00,000 / year</option>
                <option value="3l_to_5l">₹3,00,000 – ₹5,00,000 / year</option>
                <option value="above_5l">Above ₹5,00,000 / year</option>
              </select>
            </div>

            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Categories eligible for free legal aid (Section 12, LSA Act 1987)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-[#0F1E33]">
                {[
                  [isWomanOrChild, setIsWomanOrChild, "Woman or Child (under 18)"],
                  [isScOrSt, setIsScOrSt, "Scheduled Caste (SC) or Scheduled Tribe (ST)"],
                  [hasDisability, setHasDisability, "Person with disability"],
                  [isIndustrialWorkman, setIsIndustrialWorkman, "Industrial workman"],
                  [isInCustody, setIsInCustody, "Person in custody / protective home"],
                  [
                    isDisasterOrTraffickingVictim,
                    setIsDisasterOrTraffickingVictim,
                    "Victim of trafficking, forced labour, or disaster",
                  ],
                  [isSeniorCitizen, setIsSeniorCitizen, "Senior citizen (60+ years)"],
                ].map(([checked, setter, label]) => (
                  <label
                    key={String(label)}
                    className="flex items-start gap-2.5 rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] px-3.5 py-2.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(checked)}
                      onChange={(e) =>
                        (
                          setter as React.Dispatch<React.SetStateAction<boolean>>
                        )(e.target.checked)
                      }
                      className="mt-0.5"
                    />
                    <span>{String(label)}</span>
                  </label>
                ))}
              </div>
            </div>

            {assessError && (
              <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
                {assessError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={assessLoading}
                className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] cursor-pointer"
              >
                <Scale className="w-4 h-4" strokeWidth={1.5} />
                {assessLoading ? "Assessing..." : "Check relevant schemes"}
              </button>
            </div>
          </form>

          {assessResult && (
            <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
              <div className="space-y-1.5 border-b border-[#0F1E33]/8 pb-4">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-meta px-2.5 py-0.5 rounded bg-[#E6F2EC] text-[#265E43]">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  GUIDANCE FOR {assessResult.locationLabel.toUpperCase()}
                </div>
                <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
                  {assessResult.headline}
                </h2>
                <p className="text-[14px] text-[#435166] leading-relaxed">
                  {assessResult.summary}
                </p>
              </div>

              {assessResult.matchedSection12.length > 0 && (
                <div className="space-y-2">
                  {assessResult.matchedSection12.map((m) => (
                    <div
                      key={m.clause}
                      className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-1"
                    >
                      <div className="text-[12px] font-mono-meta text-[#7D5C1E] font-medium">
                        {m.clause}
                      </div>
                      <div className="text-[13px] text-[#435166]">{m.reason}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2.5">
                  <div className="text-[13px] font-medium text-[#0F1E33]">
                    Official application portals
                  </div>
                  <ul className="space-y-2 text-[13px]">
                    {assessResult.channels.map((ch) => (
                      <li key={ch.url}>
                        <a
                          href={ch.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0F1E33] font-medium hover:text-[#7D5C1E] inline-flex items-center gap-1 underline underline-offset-4"
                        >
                          {ch.name}
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                        </a>
                        <div className="text-[12px] text-[#435166]">
                          {ch.description}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2.5">
                  <div className="text-[13px] font-medium text-[#0F1E33]">
                    Documents to keep ready
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-5">
                    {assessResult.checklist.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-[12px] text-[#435166] flex items-start gap-2 max-w-xl">
                  <Info className="w-4 h-4 text-[#7D5C1E] shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>{assessResult.disclaimer}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (assessResult.recommendedProviders[0]) {
                      setTargetOrganisation(
                        assessResult.recommendedProviders[0].name
                      );
                    }
                    setActiveTab("track");
                  }}
                  className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium cursor-pointer hover:bg-[#1A2F4D]"
                >
                  Save &amp; track application
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: APPLICATION & ASSISTANCE TRACKING */}
      {activeTab === "track" && (
        <div className="space-y-6">
          {trackerAuthError ? (
            <div className="nyaya-surface rounded-2xl p-6 space-y-3">
              <div className="text-[14px] font-medium text-[#0F1E33]">
                Sign in required to store &amp; track your private aid request
              </div>
              <p className="text-[13px] text-[#435166]">
                {trackerAuthError} Official public directories and eligibility
                assessments above remain open without login.
              </p>
              <Link
                href="/auth?mode=login"
                className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center"
              >
                Sign in or create account
              </Link>
            </div>
          ) : (
            <>
              {/* Notifications */}
              {notifications.length > 0 && (
                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/12 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[13px] font-medium text-[#0F1E33] flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
                      Legal Aid Status Notifications ({unreadCount} unread)
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markNotificationsRead}
                        className="text-[12px] text-[#7D5C1E] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <ul className="space-y-1 text-[12px] text-[#435166]">
                    {notifications.slice(0, 4).map((n) => (
                      <li key={n.id} className={!n.readAt ? "font-medium text-[#0F1E33]" : ""}>
                        {n.title} — {n.content}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Submit Tracked Aid Request Form */}
              <form
                onSubmit={handleSubmitApplication}
                className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
              >
                <div className="text-[14px] font-medium text-[#0F1E33] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
                  Start a tracked legal aid application
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#435166]">
                      Authority / Organisation *
                    </label>
                    <select
                      value={targetOrganisation}
                      onChange={(e) => setTargetOrganisation(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                    >
                      {VERIFIED_LEGAL_AID_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[12px] text-[#435166]">State / UT *</label>
                    <select
                      value={stateUt}
                      onChange={(e) => setStateUt(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                    >
                      {INDIAN_STATES_UTS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[12px] text-[#435166]">District</label>
                    <input
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="District jurisdiction"
                      className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[12px] text-[#435166]">Issue category</label>
                    <select
                      value={issueCategory}
                      onChange={(e) => setIssueCategory(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                    >
                      {ISSUE_CATEGORIES.filter((i) => i !== "All").map((iss) => (
                        <option key={iss} value={iss}>
                          {iss}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[12px] text-[#435166]">Preferred language</label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                      <option value="Regional">Regional Language</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[12px] text-[#435166]">
                    Short summary of assistance needed *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={issueSummary}
                    onChange={(e) => setIssueSummary(e.target.value)}
                    placeholder="Briefly describe your matter and what support you are seeking..."
                    className="w-full p-3 rounded-xl border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
                  />
                </div>

                <label className="flex items-start gap-2.5 rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/12 p-3.5 text-[12px] text-[#0F1E33] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentGranted}
                    onChange={(e) => setConsentGranted(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="font-medium">Explicit Consent:</strong> I
                    consent to NYAY storing this request in my private tracker
                    so authorised NYAY legal aid coordinators or chosen services
                    can coordinate assistance. I understand submitting here logs
                    and coordinates my request inside NYAY and does not replace
                    external statutory portal submissions on nalsa.gov.in/lsams.
                  </span>
                </label>

                {submitError && (
                  <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
                    {submitError}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] cursor-pointer"
                  >
                    <Send className="w-4 h-4" strokeWidth={1.5} />
                    {submitLoading ? "Saving request..." : "Submit & track application"}
                  </button>
                </div>
              </form>

              {/* Tracked Applications List */}
              {applications.length === 0 ? (
                <div className="nyaya-surface-subtle rounded-2xl p-8 text-center space-y-2">
                  <ShieldCheck className="w-6 h-6 text-[#7D5C1E] mx-auto" strokeWidth={1.5} />
                  <div className="text-[15px] font-medium text-[#0F1E33]">
                    No legal aid applications recorded yet
                  </div>
                  <p className="text-[13px] text-[#435166]">
                    Submit an application above to track every stage from review through appointment and assistance received.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {applications.map((app) => {
                    const currentIdx = TRACKED_STAGES.findIndex(
                      (s) => s.id === app.status
                    );
                    const nextStage =
                      currentIdx >= 0 && currentIdx < TRACKED_STAGES.length - 1
                        ? TRACKED_STAGES[currentIdx + 1]
                        : null;

                    return (
                      <article
                        key={app.id}
                        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#0F1E33]/8 pb-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                              <span className="px-2 py-0.5 rounded bg-[#0F1E33] text-white">
                                {app.referenceCode}
                              </span>
                              <span className="text-[#7D5C1E]">
                                {app.issueCategory} · {app.district ? `${app.district}, ` : ""}{app.stateUt}
                              </span>
                            </div>
                            <h3 className="font-editorial text-[20px] font-medium text-[#0F1E33]">
                              {app.targetOrganisation}
                            </h3>
                          </div>

                          <span className="px-2.5 py-1 rounded-lg bg-[#E6F2EC] text-[#265E43] text-[12px] font-medium">
                            {app.statusLabel}
                          </span>
                        </div>

                        {/* 6-Stage Progress Rail */}
                        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                          {TRACKED_STAGES.map((stage, idx) => {
                            const reached = idx <= currentIdx;
                            return (
                              <div
                                key={stage.id}
                                className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                                  reached
                                    ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                                    : "bg-[#FAF8F4] text-[#6F7B8C] border-[#0F1E33]/10"
                                }`}
                              >
                                <div className="font-mono-meta text-[10px] opacity-80">
                                  Stage {idx + 1}
                                </div>
                                <div className="font-medium leading-tight mt-0.5">
                                  {stage.label}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <p className="text-[13px] text-[#435166]">{app.issueSummary}</p>

                        {(app.assignedAdvocateName || app.appointmentAt) && (
                          <div className="rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/10 p-3 text-[12px] text-[#0F1E33] flex flex-wrap gap-4">
                            {app.assignedAdvocateName && (
                              <span>Advocate assigned: {app.assignedAdvocateName}</span>
                            )}
                            {app.appointmentAt && (
                              <span>
                                Appointment: {new Date(app.appointmentAt).toLocaleString()}
                              </span>
                            )}
                          </div>
                        )}

                        <div className="space-y-1.5 pt-1 border-t border-[#0F1E33]/8">
                          <div className="text-[12px] font-medium text-[#0F1E33]">
                            Journey log
                          </div>
                          <ul className="space-y-1 text-[12px] text-[#435166]">
                            {app.statusHistory.map((h, idx) => (
                              <li key={`${h.timestamp}-${idx}`}>
                                <span className="font-mono-meta text-[11px] text-[#7D5C1E]">
                                  {new Date(h.timestamp).toLocaleString()} · {h.label}
                                </span>{" "}
                                — {h.note}
                              </li>
                            ))}
                          </ul>
                        </div>

                        {nextStage && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              disabled={updatingAppId === app.id}
                              onClick={() =>
                                updateApplicationStage(
                                  app.id,
                                  nextStage.id,
                                  `Milestone recorded by applicant: ${nextStage.label}`
                                )
                              }
                              className="h-8 px-3.5 rounded-lg border border-[#0F1E33]/14 text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] cursor-pointer"
                            >
                              {updatingAppId === app.id
                                ? "Updating..."
                                : `Record milestone: ${nextStage.label}`}
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function FreeLegalAidPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-[14px] text-[#7C8088]">
          Loading Free Legal Aid Hub...
        </div>
      }
    >
      <LegalAidHubInner />
    </Suspense>
  );
}
