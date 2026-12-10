"use client";

import React, { useState } from "react";
import { CheckCircle2, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";

export default function AuthOnboardingPage() {
  const { activeUser, switchActiveUser } = useNyaya();
  const [roleTab, setRoleTab] = useState<"citizen" | "lawyer">("citizen");
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [city, setCity] = useState("New Delhi");
  const [barCouncil, setBarCouncil] = useState("Bar Council of Delhi");
  const [barNumber, setBarNumber] = useState("");
  const [enrolDate, setEnrolDate] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (roleTab === "citizen") {
      setSubmittedNotice(
        `Citizen onboarding recorded for ${name || "new user"} (${city}). In Demo Mode, switch perspectives in the top bar.`
      );
    } else {
      setSubmittedNotice(
        `Advocate application submitted for ${name || "Counsel"} (${barCouncil}, ${barNumber}). Status remains "Pending credential verification" until reviewed by an administrator.`
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-1.5">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E]">
          Account & Role Onboarding
        </div>
        <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
          Sign in or complete onboarding
        </h1>
        <p className="text-[14px] text-[#435166]">
          Separate onboarding flows for Citizens and Advocates. Advocate
          enrolment remains unverified until reviewed against Bar Council
          records.
        </p>
      </div>

      {/* Quick Demo Role Switch */}
      <div className="nyaya-surface rounded-2xl p-5 space-y-3 nyaya-shadow-sm">
        <div className="text-[13px] font-medium text-[#0F1E33]">
          Instant demo personas (currently: {activeUser.fullName})
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchActiveUser(DEMO_USERS.citizen)}
            className="h-9 px-3.5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium cursor-pointer"
          >
            Ananya Sharma (Citizen)
          </button>
          <button
            type="button"
            onClick={() => switchActiveUser(DEMO_USERS.lawyer)}
            className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white hover:bg-[#F3EFE6] text-[13px] font-medium text-[#0F1E33] cursor-pointer"
          >
            Adv. Vikramaditya Rao (Authorised Counsel)
          </button>
          <button
            type="button"
            onClick={() => switchActiveUser(DEMO_USERS.unauthorisedLawyer)}
            className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white hover:bg-[#F3EFE6] text-[13px] font-medium text-[#0F1E33] cursor-pointer"
          >
            Adv. Meera Nair (Third-party Advocate)
          </button>
        </div>
      </div>

      {/* Separate Onboarding Form */}
      <div className="nyaya-surface rounded-2xl p-6 space-y-5 nyaya-shadow-sm">
        <div className="flex items-center gap-2 border-b border-[#0F1E33]/8 pb-4">
          <button
            type="button"
            onClick={() => setRoleTab("citizen")}
            className={`h-9 px-4 rounded-lg text-[13px] font-medium cursor-pointer ${
              roleTab === "citizen"
                ? "bg-[#0F1E33] text-white"
                : "bg-[#FAF8F4] text-[#435166]"
            }`}
          >
            Citizen onboarding
          </button>
          <button
            type="button"
            onClick={() => setRoleTab("lawyer")}
            className={`h-9 px-4 rounded-lg text-[13px] font-medium cursor-pointer ${
              roleTab === "lawyer"
                ? "bg-[#0F1E33] text-white"
                : "bg-[#FAF8F4] text-[#435166]"
            }`}
          >
            Advocate onboarding
          </button>
        </div>

        {submittedNotice && (
          <div className="rounded-xl border border-[#1E6B47]/25 bg-[#ECF5F0] p-4 text-[13px] text-[#1E6B47] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{submittedNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                {roleTab === "citizen" ? "Full name" : "Full legal name"}
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  roleTab === "citizen"
                    ? "e.g., Rohan Verma"
                    : "e.g., Adv. Priya Deshmukh"
                }
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                City & jurisdiction
              </label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
              />
            </div>
          </div>

          {roleTab === "lawyer" && (
            <div className="space-y-4 pt-2 border-t border-[#0F1E33]/8">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#435166] mb-1">
                    State Bar Council
                  </label>
                  <input
                    required
                    value={barCouncil}
                    onChange={(e) => setBarCouncil(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#435166] mb-1">
                    Bar enrolment number
                  </label>
                  <input
                    required
                    value={barNumber}
                    onChange={(e) => setBarNumber(e.target.value)}
                    placeholder="e.g., MAH/4102/2018"
                    className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] font-mono-meta"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#435166] mb-1">
                    Enrolment date
                  </label>
                  <input
                    required
                    type="date"
                    value={enrolDate}
                    onChange={(e) => setEnrolDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#FBF2E4] border border-[#9A580A]/20 p-3.5 text-[12px] text-[#7D4707] flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  Verification safeguard: Uploaded certificates alone never
                  grant verified status. Every advocate remains{" "}
                  <span className="font-medium text-[#0F1E33]">Unverified</span>{" "}
                  until an administrator reviews Bar Council enrolment.
                </span>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[14px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] cursor-pointer"
          >
            {roleTab === "citizen" ? (
              <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            )}
            {roleTab === "citizen"
              ? "Complete citizen onboarding"
              : "Submit for credential verification"}
          </button>
        </form>
      </div>
    </div>
  );
}
