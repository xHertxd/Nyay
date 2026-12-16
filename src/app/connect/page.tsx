"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Briefcase,
  Mail,
  MapPin,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import {
  CIVIL_SPECIALTIES,
  CRIMINAL_SPECIALTIES,
  formatCategoryLabel,
  formatFeeRange,
} from "@/lib/legal-classifications";
import type { UserProfile } from "@/types/nyaya";

type DirectoryLawyer = Pick<
  UserProfile,
  | "id"
  | "uniqueCode"
  | "fullName"
  | "city"
  | "jurisdiction"
  | "stateBarCouncil"
  | "barCouncilId"
  | "lawyerCategory"
  | "civilSpecialties"
  | "criminalSpecialties"
  | "practiceAreas"
  | "qualifications"
  | "yearsExperience"
  | "feeMin"
  | "feeMax"
  | "publicContactEmail"
  | "publicContactPhone"
  | "casesWon"
  | "casesLost"
  | "outcomeDefinitionNote"
  | "bio"
  | "verified"
> & {
  averageRating?: number | null;
  reviewCount?: number;
};

export default function LawyerDiscoveryDirectoryPage() {
  const { state, dockerDbReady } = useNyaya();

  const [serverLawyers, setServerLawyers] = useState<DirectoryLawyer[] | null>(
    null
  );
  const [loading, setLoading] = useState(false);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<
    "all" | "civil" | "criminal" | "both"
  >("all");
  const [specialty, setSpecialty] = useState("");
  const [minExp, setMinExp] = useState("0");
  const [location, setLocation] = useState("");
  const [maxFee, setMaxFee] = useState("");
  const [sortBy, setSortBy] = useState<
    "fee_asc" | "fee_desc" | "exp_desc" | "name_asc"
  >("fee_asc");

  // AI Smart Natural-Language Search & Matching
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMatching, setAiMatching] = useState(false);
  const [aiCriteria, setAiCriteria] = useState<{
    classification: "civil" | "criminal" | "both" | "all";
    specialties: string[];
    location: string | null;
    budgetMax: number | null;
    rationale: string;
    mode: string;
  } | null>(null);
  const [aiMatchReasons, setAiMatchReasons] = useState<
    Record<string, string[]>
  >({});
  const [aiMatchesOrder, setAiMatchesOrder] = useState<
    DirectoryLawyer[] | null
  >(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleSmartMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiPrompt.trim().length < 5) {
      setAiError("Describe your issue, city, or fee budget in at least 5 characters.");
      return;
    }
    setAiMatching(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/match-lawyers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          budgetMax: maxFee ? Number(maxFee) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAiError(data.error ?? "Unable to run smart advocate matching.");
        return;
      }

      setAiCriteria(data.criteria);
      if (data.criteria.classification) {
        setCategory(data.criteria.classification);
      }
      if (data.criteria.specialties?.[0]) {
        setSpecialty(data.criteria.specialties[0]);
      }
      if (data.criteria.location) {
        setLocation(data.criteria.location);
      }
      if (data.criteria.budgetMax) {
        setMaxFee(String(data.criteria.budgetMax));
      }

      if (data.connected && Array.isArray(data.matches)) {
        const ordered: DirectoryLawyer[] = [];
        const reasonsMap: Record<string, string[]> = {};
        for (const m of data.matches) {
          ordered.push(m.lawyer);
          reasonsMap[m.lawyer.id] = m.compatibilityReasons ?? [];
        }
        setAiMatchReasons(reasonsMap);
        setAiMatchesOrder(ordered);
      } else {
        setAiMatchesOrder(null);
      }
    } catch {
      setAiError("Network error while running smart search.");
    } finally {
      setAiMatching(false);
    }
  };

  const clearSmartMatch = () => {
    setAiPrompt("");
    setAiCriteria(null);
    setAiMatchesOrder(null);
    setAiMatchReasons({});
    setAiError(null);
    setCategory("all");
    setSpecialty("");
    setLocation("");
    setMaxFee("");
  };

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (category !== "all") params.set("category", category);
    if (specialty) params.set("specialty", specialty);
    if (Number(minExp) > 0) params.set("minExp", minExp);
    if (location.trim()) params.set("location", location.trim());
    if (maxFee.trim()) params.set("maxFee", maxFee.trim());
    params.set("sort", sortBy);

    fetch(`/api/lawyers?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d?.connected && Array.isArray(d.lawyers)) {
          setServerLawyers(d.lawyers);
        } else {
          setServerLawyers(null);
        }
      })
      .catch(() => {
        if (active) setServerLawyers(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, category, specialty, minExp, location, maxFee, sortBy]);

  const specialtyOptions = useMemo(() => {
    if (category === "civil") return [...CIVIL_SPECIALTIES];
    if (category === "criminal") return [...CRIMINAL_SPECIALTIES];
    return [...CIVIL_SPECIALTIES, ...CRIMINAL_SPECIALTIES];
  }, [category]);

  const displayedLawyers = useMemo<DirectoryLawyer[]>(() => {
    if (aiMatchesOrder !== null) return aiMatchesOrder;
    if (serverLawyers !== null) return serverLawyers;

    // Fallback over genuinely registered context profiles if DB not connected yet
    const base = state.profiles.filter((p) => p.role === "lawyer");

    return base
      .filter((l) => {
        if (query.trim()) {
          const hay = `${l.fullName} ${l.uniqueCode ?? ""} ${l.bio ?? ""} ${(l.civilSpecialties ?? []).join(" ")} ${(l.criminalSpecialties ?? []).join(" ")}`.toLowerCase();
          if (!hay.includes(query.trim().toLowerCase())) return false;
        }
        if (category === "civil") {
          if (l.lawyerCategory !== "civil" && l.lawyerCategory !== "both")
            return false;
        } else if (category === "criminal") {
          if (l.lawyerCategory !== "criminal" && l.lawyerCategory !== "both")
            return false;
        } else if (category === "both" && l.lawyerCategory !== "both") {
          return false;
        }
        if (specialty) {
          const allSpecs = [
            ...(l.civilSpecialties ?? []),
            ...(l.criminalSpecialties ?? []),
            ...(l.practiceAreas ?? []),
          ].map((s) => s.toLowerCase());
          if (!allSpecs.some((s) => s.includes(specialty.toLowerCase())))
            return false;
        }
        if (Number(minExp) > 0 && (l.yearsExperience ?? 0) < Number(minExp))
          return false;
        if (location.trim()) {
          const loc = `${l.city} ${l.jurisdiction ?? ""}`.toLowerCase();
          if (!loc.includes(location.trim().toLowerCase())) return false;
        }
        if (maxFee.trim() && Number(maxFee) > 0) {
          const eff = l.feeMin ?? l.feeMax;
          if (typeof eff !== "number" || eff > Number(maxFee)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "fee_asc") {
          return (
            (a.feeMin ?? Number.MAX_SAFE_INTEGER) -
            (b.feeMin ?? Number.MAX_SAFE_INTEGER)
          );
        }
        if (sortBy === "fee_desc") {
          return (b.feeMax ?? b.feeMin ?? -1) - (a.feeMax ?? a.feeMin ?? -1);
        }
        if (sortBy === "exp_desc") {
          return (b.yearsExperience ?? 0) - (a.yearsExperience ?? 0);
        }
        return a.fullName.localeCompare(b.fullName);
      });
  }, [
    aiMatchesOrder,
    serverLawyers,
    state.profiles,
    query,
    category,
    specialty,
    minExp,
    location,
    maxFee,
    sortBy,
  ]);

  return (
    <div className="space-y-8 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#9A742B] flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" strokeWidth={1.5} />
            Advocate Directory · Private Browsing
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Find Verified Advocates
          </h1>
          <p className="text-[14px] text-[#555961] max-w-2xl">
            Browse verified advocates by Civil or Criminal classification,
            specialty, hearing fee, jurisdiction, and experience without
            disclosing private case details publicly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/legal-aid"
            className="nyaya-interactive h-9 px-3.5 rounded-lg border border-[#E5E2DA] bg-white text-[#15191F] text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#F7F6F2] w-fit"
          >
            Free Legal Aid (NALSA / DLSA)
          </Link>
          <Link
            href="/citizen"
            className="nyaya-interactive h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] w-fit"
          >
            <Briefcase className="w-3.5 h-3.5" strokeWidth={1.5} />
            Submit Case Offer (Tender)
          </Link>
        </div>
      </div>

      {/* Equal Access Banner: Free Legal Aid & Guided Triage */}
      <section className="rounded-xl border border-[#265E43]/25 bg-[#E6F2EC]/55 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-[13px] font-medium text-[#15191F]">
            Cannot afford private legal fees or unsure where to begin?
          </div>
          <p className="text-[12px] text-[#435166]">
            Check whether you qualify for completely free legal aid (NALSA / DLSA / Tele-Law) or run Guided Problem Triage before hiring an advocate.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Link
            href="/triage"
            className="h-8 px-3 rounded-lg border border-[#14243A]/20 bg-white text-[12px] font-medium text-[#14243A] inline-flex items-center hover:bg-[#F7F6F2]"
          >
            Guided Triage
          </Link>
          <Link
            href="/legal-aid"
            className="h-8 px-3 rounded-lg bg-[#265E43] text-white text-[12px] font-medium inline-flex items-center hover:opacity-90"
          >
            Find Free Legal Aid
          </Link>
        </div>
      </section>

      {/* Natural-Language Smart Search & AI Matching */}
      <section className="nyaya-surface rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[12px] font-medium text-[#9A742B]">
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>AI Smart Search & Objective Advocate Matching</span>
          </div>
          {aiCriteria && (
            <button
              type="button"
              onClick={clearSmartMatch}
              className="text-[12px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Reset AI filters
            </button>
          )}
        </div>
        <form
          onSubmit={handleSmartMatch}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe your need naturally, e.g. 'Cheque bounce criminal case in Delhi under 4000 per hearing'"
            className="flex-1 h-10 px-3.5 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
          />
          <button
            type="submit"
            disabled={aiMatching}
            className="nyaya-interactive h-10 px-4 rounded-lg bg-[#14243A] hover:bg-[#1E3352] disabled:opacity-50 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
            {aiMatching ? "Matching..." : "Smart AI Match"}
          </button>
        </form>
        {aiError && (
          <div className="text-[12px] text-[#9E2A2B]">{aiError}</div>
        )}
        {aiCriteria && (
          <div className="rounded-lg border border-[#E5C98B] bg-[#FAF6EC] px-3.5 py-2.5 text-[12px] text-[#15191F] space-y-1">
            <div className="font-medium">{aiCriteria.rationale}</div>
            <div className="text-[#555961]">
              Objective compatibility ranking considers practice category,
              specialties, jurisdiction, and declared fee budgets — never paid
              promotions.
            </div>
          </div>
        )}
      </section>

      {/* Product-Style Search, Filter & Sort Toolbar */}
      <section className="nyaya-surface rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="w-4 h-4 text-[#7C8088] absolute left-3 top-3"
              strokeWidth={1.5}
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search advocate name, Advocate ID (e.g., AD001), or keyword..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
          </div>

          <div className="md:col-span-3 relative">
            <MapPin
              className="w-4 h-4 text-[#7C8088] absolute left-3 top-3"
              strokeWidth={1.5}
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or jurisdiction..."
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <ArrowUpDown
              className="w-4 h-4 text-[#7C8088] shrink-0"
              strokeWidth={1.5}
            />
            <select
              aria-label="Sort advocates"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as
                    | "fee_asc"
                    | "fee_desc"
                    | "exp_desc"
                    | "name_asc"
                )
              }
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            >
              <option value="fee_asc">Fee: Cheapest to most expensive</option>
              <option value="fee_desc">Fee: Most expensive to cheapest</option>
              <option value="exp_desc">Experience: Highest first</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          {/* Category Filter */}
          <select
            aria-label="Filter by legal category"
            value={category}
            onChange={(e) => {
              setCategory(
                e.target.value as "all" | "civil" | "criminal" | "both"
              );
              setSpecialty("");
            }}
            className="h-9 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px]"
          >
            <option value="all">All Laws (Civil & Criminal)</option>
            <option value="civil">Civil Law</option>
            <option value="criminal">Criminal Law</option>
            <option value="both">Both Civil & Criminal</option>
          </select>

          {/* Specialty Filter */}
          <select
            aria-label="Filter by legal specialty"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px]"
          >
            <option value="">All specialties</option>
            {specialtyOptions.map((sp) => (
              <option key={sp} value={sp}>
                {sp}
              </option>
            ))}
          </select>

          {/* Experience Filter */}
          <select
            aria-label="Filter by experience"
            value={minExp}
            onChange={(e) => setMinExp(e.target.value)}
            className="h-9 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px]"
          >
            <option value="0">Any experience</option>
            <option value="2">2+ years experience</option>
            <option value="5">5+ years experience</option>
            <option value="10">10+ years experience</option>
            <option value="15">15+ years experience</option>
          </select>

          {/* Price per Hearing Filter */}
          <input
            type="number"
            min={0}
            value={maxFee}
            onChange={(e) => setMaxFee(e.target.value)}
            placeholder="Max fee per hearing (INR)"
            className="h-9 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px] font-mono-meta"
          />
        </div>
      </section>

      {/* BCI Rule 36 Objective Ranking Disclosure */}
      <div className="text-[12px] text-[#7C8088] flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3">
        <span>
          Showing {displayedLawyers.length} advocate
          {displayedLawyers.length === 1 ? "" : "s"} · Sorted purely by your
          selected objective criteria (no paid boosts or promotional ranking)
        </span>
        {!dockerDbReady && (
          <span className="font-mono-meta text-[#8F530B]">
            Database offline — live directory updates once PostgreSQL is running
          </span>
        )}
      </div>

      {/* Product-Style Directory Grid */}
      {loading ? (
        <div className="py-12 text-center text-[14px] text-[#7C8088]">
          Loading advocate listings...
        </div>
      ) : displayedLawyers.length === 0 ? (
        <div className="nyaya-surface rounded-xl p-10 text-center space-y-3">
          <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
            No registered advocates match these filters yet
          </h2>
          <p className="text-[14px] text-[#555961] max-w-md mx-auto">
            NYAY does not display synthetic or placeholder advocate profiles.
            Only genuine registered advocates appear in this directory.
          </p>
          <div className="pt-2">
            <Link
              href="/auth?mode=create"
              className="h-9 px-4 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center"
            >
              Register an Advocate account
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {displayedLawyers.map((lawyer) => (
            <div
              key={lawyer.id}
              className="nyaya-surface rounded-xl p-6 flex flex-col justify-between gap-5 hover:border-[#14243A]/30 transition-colors"
            >
              <div className="space-y-3.5">
                {/* Top Row: ID, Name, Price */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta text-[#9A742B]">
                      <span>{lawyer.uniqueCode || "AD-REG"}</span>
                      <span>·</span>
                      <span>{formatCategoryLabel(lawyer.lawyerCategory)}</span>
                    </div>
                    <Link
                      href={`/lawyer/${lawyer.id}`}
                      className="block text-[18px] font-medium text-[#15191F] hover:text-[#9A742B] mt-0.5 transition-colors"
                    >
                      {lawyer.fullName}
                    </Link>
                    <div className="text-[12px] text-[#555961] mt-0.5">
                      {lawyer.qualifications || "Advocate"} ·{" "}
                      {lawyer.yearsExperience ?? 0} yrs ·{" "}
                      {lawyer.jurisdiction || lawyer.city}
                    </div>
                    {typeof lawyer.reviewCount === "number" &&
                      lawyer.reviewCount > 0 &&
                      typeof lawyer.averageRating === "number" && (
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-meta text-[#7D5C1E] mt-1">
                          <Star className="w-3 h-3 fill-[#9A742B] text-[#9A742B]" strokeWidth={1.5} />
                          <span>{lawyer.averageRating.toFixed(1)}</span>
                          <span className="text-[#555961]">
                            ({lawyer.reviewCount} verified review
                            {lawyer.reviewCount === 1 ? "" : "s"})
                          </span>
                        </div>
                      )}
                  </div>

                  {lawyer.verified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EEF5F1] text-[#2D6A4F] text-[11px] font-medium shrink-0">
                      <ShieldCheck className="w-3 h-3" strokeWidth={1.5} />
                      Bar Verified
                    </span>
                  )}
                </div>

                {/* Hearing Fee Highlight */}
                <div className="rounded-lg bg-[#F7F6F2] border border-[#E5E2DA] px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="text-[12px] text-[#555961]">
                    Standard hearing fee
                  </span>
                  <span className="font-mono-meta text-[13px] font-medium text-[#15191F]">
                    {formatFeeRange(lawyer.feeMin, lawyer.feeMax)}
                  </span>
                </div>

                {aiMatchReasons[lawyer.id] &&
                  aiMatchReasons[lawyer.id].length > 0 && (
                    <div className="rounded-lg border border-[#E5C98B] bg-[#FAF6EC] px-3 py-2 text-[12px] text-[#15191F]">
                      <span className="font-medium">Compatibility: </span>
                      <span className="text-[#555961]">
                        {aiMatchReasons[lawyer.id].join(" · ")}
                      </span>
                    </div>
                  )}

                {/* Civil & Criminal Separate Specialties */}
                <div className="space-y-2">
                  {(lawyer.civilSpecialties ?? []).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono-meta text-[#7C8088] mr-1">
                        Civil:
                      </span>
                      {lawyer.civilSpecialties!.map((sp) => (
                        <span
                          key={sp}
                          className="px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F] text-[11px]"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  )}
                  {(lawyer.criminalSpecialties ?? []).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-mono-meta text-[#7C8088] mr-1">
                        Criminal:
                      </span>
                      {lawyer.criminalSpecialties!.map((sp) => (
                        <span
                          key={sp}
                          className="px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F] text-[11px]"
                        >
                          {sp}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {lawyer.bio && (
                  <p className="text-[13px] text-[#555961] line-clamp-2 leading-relaxed">
                    {lawyer.bio}
                  </p>
                )}

                {/* Verified Outcome Stats ONLY when backed by explicit definition */}
                {(typeof lawyer.casesWon === "number" ||
                  typeof lawyer.casesLost === "number") && (
                  <div className="text-[11px] text-[#555961] border-l-2 border-[#E5E2DA] pl-2.5">
                    Verified records: {lawyer.casesWon ?? 0} won ·{" "}
                    {lawyer.casesLost ?? 0} lost
                    {lawyer.outcomeDefinitionNote && (
                      <span className="block text-[#7C8088]">
                        Basis: {lawyer.outcomeDefinitionNote}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Dual Contact Methods: Direct Contact vs NYAY CaseLink */}
              <div className="pt-4 border-t border-[#E5E2DA] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  {lawyer.publicContactEmail && (
                    <a
                      href={`mailto:${lawyer.publicContactEmail}`}
                      className="h-8 px-2.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[#15191F] inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
                      Email
                    </a>
                  )}
                  {lawyer.publicContactPhone && (
                    <a
                      href={`tel:${lawyer.publicContactPhone}`}
                      className="h-8 px-2.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[#15191F] inline-flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
                      Call
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/lawyer/${lawyer.id}`}
                    className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium text-[#15191F] inline-flex items-center"
                  >
                    Full profile
                  </Link>
                  <Link
                    href="/citizen"
                    className="h-8 px-3 rounded-md bg-[#14243A] hover:bg-[#1E3352] text-[12px] font-medium text-white inline-flex items-center"
                  >
                    NYAY CaseLink
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
