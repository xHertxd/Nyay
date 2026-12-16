"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  HandHeart,
  PhoneCall,
  Scale,
  ShieldAlert,
} from "lucide-react";

interface TriageResponse {
  urgency: "emergency" | "high" | "timely" | "routine";
  isEmergencyPriority: boolean;
  emergencyContacts: { name: string; number: string; whenToUse: string }[];
  classification: "civil" | "criminal" | "both";
  primarySpecialty: string;
  assistanceType: string;
  plainExplanation: string;
  immediateNextSteps: string[];
  recommendedAidProviders: { id: string; name: string; reason: string }[];
  relevantRightsSlug: string;
  disclaimer: string;
  mode: "gemini_ai" | "rule_assisted";
}

const STATES = [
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
  "Other State / UT",
];

export default function LegalProblemTriagePage() {
  const [description, setDescription] = useState("");
  const [isImmediateDanger, setIsImmediateDanger] = useState(false);
  const [cannotAffordLawyer, setCannotAffordLawyer] = useState(true);
  const [stateUt, setStateUt] = useState("Delhi (NCT)");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TriageResponse | null>(null);

  const handleTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          isImmediateDanger,
          cannotAffordLawyer,
          stateUt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to complete guided triage.");
        return;
      }
      setResult(data as TriageResponse);
    } catch {
      setError("Network error while reaching NYAY triage.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-1.5">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5" strokeWidth={1.5} />
          Legal Problem Triage · Guided First Step
        </div>
        <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
          Not sure where to begin?
        </h1>
        <p className="text-[14px] text-[#435166] max-w-2xl">
          Describe what happened in everyday words — in English or Hindi. We
          check for immediate safety needs first, explain what type of help fits
          best, and point you toward free legal aid or affordable options before
          suggesting private lawyers.
        </p>
      </div>

      {/* Guided Triage Form */}
      <form
        onSubmit={handleTriage}
        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm"
      >
        <label className="flex items-start gap-3 rounded-xl border border-[#9E2A2B]/25 bg-[#FCEDEE]/65 p-4 cursor-pointer">
          <input
            type="checkbox"
            checked={isImmediateDanger}
            onChange={(e) => setIsImmediateDanger(e.target.checked)}
            className="mt-1"
          />
          <div className="space-y-0.5">
            <div className="text-[13px] font-medium text-[#7A1D1E] flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />
              Immediate safety threat, arrest/custody, domestic violence, or ongoing financial scam
            </div>
            <p className="text-[12px] text-[#7A1D1E]/90">
              Tick this if someone is in immediate danger or an online payment scam happened just now. We will prioritise official emergency helplines immediately.
            </p>
          </div>
        </label>

        <div className="space-y-1.5">
          <label className="text-[13px] font-medium text-[#0F1E33]">
            Tell us what happened in simple words
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Example: My landlord locked our rented room and kept our security deposit without notice, or My husband/in-laws are threatening me and I cannot afford a lawyer..."
            className="w-full p-3.5 rounded-xl border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px] text-[#0F1E33]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div className="space-y-1">
            <label className="text-[12px] font-medium text-[#435166]">
              State / Union Territory
            </label>
            <select
              value={stateUt}
              onChange={(e) => setStateUt(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            >
              {STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 h-10 px-3.5 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[13px] text-[#0F1E33] cursor-pointer">
            <input
              type="checkbox"
              checked={cannotAffordLawyer}
              onChange={(e) => setCannotAffordLawyer(e.target.checked)}
            />
            <span>Show free &amp; subsidised legal aid options first</span>
          </label>
        </div>

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setDescription(
                "My employer did not pay my last 2 months wages and I cannot afford a private lawyer to send a legal notice."
              )
            }
            className="text-[12px] px-3 py-1.5 rounded-md bg-[#F3EFE6] text-[#435166] hover:text-[#0F1E33] cursor-pointer"
          >
            Try wage dispute example
          </button>

          <button
            type="submit"
            disabled={loading}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer"
          >
            <Scale className="w-4 h-4" strokeWidth={1.5} />
            {loading ? "Assessing situation..." : "Find the right support path"}
          </button>
        </div>
      </form>

      {/* Triage Guidance Output */}
      {result && (
        <div className="space-y-5">
          {result.isEmergencyPriority && (
            <div className="rounded-2xl border-2 border-[#9E2A2B] bg-[#FCEDEE] p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <PhoneCall className="w-5 h-5 text-[#9E2A2B] shrink-0 mt-0.5" strokeWidth={1.5} />
                <div className="space-y-1">
                  <div className="text-[11px] font-mono-meta font-medium text-[#9E2A2B] uppercase">
                    Priority: Official Emergency &amp; Helpline Services First
                  </div>
                  <h2 className="font-editorial text-[22px] font-medium text-[#7A1D1E]">
                    Please reach emergency support right away
                  </h2>
                  <p className="text-[13px] text-[#7A1D1E]">
                    Online lawyer discovery is NOT an emergency service. Use these verified official 24x7 toll-free numbers immediately:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.emergencyContacts.map((c) => (
                  <div
                    key={c.number}
                    className="rounded-xl bg-white border border-[#9E2A2B]/20 p-3.5 space-y-1"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#0F1E33]">
                        {c.name}
                      </span>
                      <span className="font-mono-meta text-[16px] font-semibold text-[#9E2A2B]">
                        {c.number}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#435166]">{c.whenToUse}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0F1E33]/8 pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                  <span
                    className={`px-2 py-0.5 rounded uppercase ${
                      result.urgency === "emergency"
                        ? "bg-[#FCEDEE] text-[#9E2A2B]"
                        : result.urgency === "high"
                        ? "bg-[#FBF2E4] text-[#9A580A]"
                        : "bg-[#E6F2EC] text-[#265E43]"
                    }`}
                  >
                    Urgency: {result.urgency}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#0F1E33] text-white uppercase">
                    {result.classification} · {result.primarySpecialty}
                  </span>
                </div>
                <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
                  Guided Support Plan
                </h2>
              </div>
            </div>

            <p className="text-[14px] text-[#0F1E33] leading-relaxed">
              {result.plainExplanation}
            </p>

            <div className="space-y-2">
              <div className="text-[13px] font-medium text-[#0F1E33]">
                Recommended steps
              </div>
              <ol className="space-y-1.5 text-[13px] text-[#435166] list-decimal pl-5">
                {result.immediateNextSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="space-y-2.5">
              <div className="text-[13px] font-medium text-[#0F1E33] flex items-center gap-1.5">
                <HandHeart className="w-4 h-4 text-[#265E43]" strokeWidth={1.5} />
                Free &amp; verified statutory resources matching your situation
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.recommendedAidProviders.map((prov) => (
                  <div
                    key={prov.id}
                    className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-1"
                  >
                    <div className="text-[13px] font-medium text-[#0F1E33]">
                      {prov.name}
                    </div>
                    <div className="text-[12px] text-[#435166]">{prov.reason}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#0F1E33]/8">
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/legal-aid?issue=${encodeURIComponent(result.primarySpecialty)}&state=${encodeURIComponent(stateUt)}`}
                  className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D]"
                >
                  Open Free Legal Aid Finder &amp; Assessment
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Link>
                <Link
                  href={`/rights#${result.relevantRightsSlug}`}
                  className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] font-medium text-[#0F1E33] inline-flex items-center hover:bg-[#F3EFE6]"
                >
                  Read Know Your Rights
                </Link>
              </div>

              {!result.isEmergencyPriority && (
                <Link
                  href={`/connect?type=${
                    result.classification === "criminal" ? "criminal" : "civil"
                  }&specialty=${encodeURIComponent(result.primarySpecialty)}`}
                  className="text-[12px] font-medium text-[#7D5C1E] hover:underline inline-flex items-center gap-1"
                >
                  Or browse Advocates in Marketplace
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Link>
              )}
            </div>

            <div className="rounded-xl bg-[#F3EFE6] border border-[#0F1E33]/10 p-3 text-[12px] text-[#435166] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#7D5C1E] shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{result.disclaimer}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
