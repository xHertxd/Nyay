"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  HandHeart,
  Info,
  Scale,
} from "lucide-react";

interface AssessmentResult {
  eligibilityStatus:
    | "likely_entitled_statutory"
    | "income_threshold_check"
    | "check_state_rules";
  headline: string;
  summary: string;
  matchedSection12: { clause: string; reason: string }[];
  channels: { name: string; url: string; description: string }[];
  checklist: string[];
  disclaimer: string;
}

const INDIAN_STATES_UTS = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Delhi (NCT)",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu & Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Other State / UT",
];

export default function FreeLegalAidFinderPage() {
  const [stateUt, setStateUt] = useState("Delhi (NCT)");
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
  const [annualIncomeInput, setAnnualIncomeInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  const handleAssess = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const parsedIncome = annualIncomeInput.trim()
      ? Number.parseInt(annualIncomeInput.replace(/[^\d]/g, ""), 10)
      : null;

    try {
      const res = await fetch("/api/legal-aid/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stateUt,
          matterForum,
          isWomanOrChild,
          isScOrSt,
          hasDisability,
          isIndustrialWorkman,
          isInCustody,
          isDisasterOrTraffickingVictim,
          isSeniorCitizen,
          annualIncomeInr: Number.isNaN(parsedIncome) ? null : parsedIncome,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to assess eligibility.");
        return;
      }
      setResult(data as AssessmentResult);
    } catch {
      setError("Network error while checking eligibility.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <HandHeart className="w-3.5 h-3.5" strokeWidth={1.5} />
            Free Legal Aid Finder · Section 12, LSA Act 1987
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Free Legal Aid Finder
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Answer a few simple questions to see whether you may qualify for
            free legal representation through NALSA, your State Legal Services
            Authority (SLSA), or District Legal Services Authority (DLSA).
          </p>
        </div>

        <Link
          href="/navigator"
          className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center w-fit"
        >
          Justice Navigator directory
        </Link>
      </div>

      <form
        onSubmit={handleAssess}
        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-6 nyaya-shadow-sm"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#435166]">
              State / Union Territory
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
              Forum where matter lies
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
              <option value="district_or_state">
                District Court / Tribunal / Lok Adalat (DLSA)
              </option>
              <option value="high_court">High Court (HCLSC / SLSA)</option>
              <option value="supreme_court">Supreme Court of India (SCLSC)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-[13px] font-medium text-[#0F1E33]">
            Do any of these Section 12 categories apply to the applicant?
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[13px] text-[#0F1E33]">
            {[
              [isWomanOrChild, setIsWomanOrChild, "Woman or Child (under 18)"],
              [
                isScOrSt,
                setIsScOrSt,
                "Member of Scheduled Caste (SC) or Scheduled Tribe (ST)",
              ],
              [
                hasDisability,
                setHasDisability,
                "Person with a disability (statutory disability certificate)",
              ],
              [isIndustrialWorkman, setIsIndustrialWorkman, "Industrial workman"],
              [
                isInCustody,
                setIsInCustody,
                "Person currently in custody / protective or juvenile home",
              ],
              [
                isDisasterOrTraffickingVictim,
                setIsDisasterOrTraffickingVictim,
                "Victim of trafficking, forced labour, or mass disaster",
              ],
              [isSeniorCitizen, setIsSeniorCitizen, "Senior citizen (60+ years)"],
            ].map(([checked, setter, label]) => (
              <label
                key={String(label)}
                className="flex items-start gap-2.5 rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] px-3.5 py-2.5 cursor-pointer hover:border-[#0F1E33]/25"
              >
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  onChange={(e) =>
                    (setter as React.Dispatch<React.SetStateAction<boolean>>)(
                      e.target.checked
                    )
                  }
                  className="mt-0.5"
                />
                <span>{String(label)}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-1 max-w-sm">
          <label className="text-[12px] font-medium text-[#435166]">
            Approximate annual household/personal income in INR (optional if a category above applies)
          </label>
          <input
            type="number"
            min={0}
            value={annualIncomeInput}
            onChange={(e) => setAnnualIncomeInput(e.target.value)}
            placeholder="e.g., 180000"
            className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
          />
        </div>

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer"
          >
            <Scale className="w-4 h-4" strokeWidth={1.5} />
            {loading ? "Checking criteria..." : "Check free legal aid eligibility"}
          </button>
        </div>
      </form>

      {result && (
        <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
          <div className="space-y-1.5 border-b border-[#0F1E33]/8 pb-4">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-meta px-2.5 py-0.5 rounded bg-[#E6F2EC] text-[#265E43]">
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              PRELIMINARY ASSESSMENT
            </div>
            <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
              {result.headline}
            </h2>
            <p className="text-[14px] text-[#435166] leading-relaxed">
              {result.summary}
            </p>
          </div>

          {result.matchedSection12.length > 0 && (
            <div className="space-y-2">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Relevant Legal Services Authorities Act provisions
              </div>
              <div className="space-y-2">
                {result.matchedSection12.map((m) => (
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
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2.5">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Official channels to apply
              </div>
              <ul className="space-y-2.5 text-[13px]">
                {result.channels.map((ch) => (
                  <li key={ch.url} className="space-y-0.5">
                    <a
                      href={ch.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0F1E33] font-medium hover:text-[#7D5C1E] inline-flex items-center gap-1 underline underline-offset-4"
                    >
                      {ch.name}
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </a>
                    <div className="text-[12px] text-[#435166]">{ch.description}</div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-[#0F1E33]/10 p-4 space-y-2.5">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Documents to prepare before applying
              </div>
              <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-5">
                {result.checklist.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl bg-[#F3EFE6] border border-[#0F1E33]/10 p-3.5 text-[12px] text-[#435166] flex items-start gap-2">
            <Info className="w-4 h-4 text-[#7D5C1E] shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{result.disclaimer}</span>
          </div>
        </div>
      )}
    </div>
  );
}
