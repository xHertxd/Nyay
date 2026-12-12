"use client";

import React, { useState } from "react";
import { CheckCircle2, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";

export default function AuthOnboardingPage() {
  const { activeUser, switchActiveUser, updateAadhaarProfile } = useNyaya();
  const [roleTab, setRoleTab] = useState<"citizen" | "lawyer">(activeUser.role);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const [aadhaarName, setAadhaarName] = useState(
    activeUser.aadhaarMatchedName || activeUser.fullName
  );
  const [aadhaarLast4, setAadhaarLast4] = useState(
    activeUser.aadhaarLast4 || "4821"
  );
  const [aadhaarConsent, setAadhaarConsent] = useState(true);
  const [city, setCity] = useState(activeUser.city || "New Delhi");
  const [barCouncil, setBarCouncil] = useState("Bar Council of Delhi");
  const [barNumber, setBarNumber] = useState(activeUser.barCouncilId || "");
  const [enrolDate, setEnrolDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = aadhaarLast4.replace(/\D/g, "");
    if (!aadhaarName.trim() || digits.length !== 4) {
      setError(
        "Enter your full legal name exactly as printed on your Aadhaar card and the last 4 digits."
      );
      return;
    }
    if (!aadhaarConsent) {
      setError(
        "Confirm that the account name matches your Aadhaar card before saving."
      );
      return;
    }

    updateAadhaarProfile({
      aadhaarMatchedName: aadhaarName,
      aadhaarLast4: digits,
      city,
    });

    if (roleTab === "citizen") {
      setSubmittedNotice(
        `Account updated to Aadhaar-matched name "${aadhaarName.trim()}" (XXXX XXXX ${digits}). Visible in the top-right account holder.`
      );
    } else {
      setSubmittedNotice(
        `Advocate Aadhaar identity saved as "${aadhaarName.trim()}" (XXXX XXXX ${digits}). Bar enrolment (${barCouncil}${
          barNumber ? ` · ${barNumber}` : ""
        }) remains pending administrative verification.`
      );
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 nyaya-enter">
      <div className="border-b border-[#E5E2DA] pb-6 space-y-1.5">
        <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
          Aadhaar identity & onboarding
        </h1>
        <p className="text-[14px] text-[#555961]">
          Account names must match the person’s Aadhaar card. Full 12-digit
          Aadhaar numbers are never stored in plaintext.
        </p>
      </div>

      {/* Quick Demo Persona Switch */}
      <div className="nyaya-surface rounded-xl p-5 space-y-3">
        <div className="text-[13px] font-medium text-[#15191F]">
          Active account: {activeUser.aadhaarMatchedName} (Aadhaar XXXX{" "}
          {activeUser.aadhaarLast4})
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              switchActiveUser(DEMO_USERS.citizen);
              setRoleTab("citizen");
              setAadhaarName("Ananya Sharma");
              setAadhaarLast4("4821");
            }}
            className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium cursor-pointer"
          >
            Ananya Sharma (Citizen · 4821)
          </button>
          <button
            type="button"
            onClick={() => {
              switchActiveUser(DEMO_USERS.lawyer);
              setRoleTab("lawyer");
              setAadhaarName("Vikramaditya Rao");
              setAadhaarLast4("7390");
            }}
            className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[13px] font-medium text-[#15191F] cursor-pointer"
          >
            Vikramaditya Rao (Counsel · 7390)
          </button>
          <button
            type="button"
            onClick={() => {
              switchActiveUser(DEMO_USERS.unauthorisedLawyer);
              setRoleTab("lawyer");
              setAadhaarName("Meera Nair");
              setAadhaarLast4("1954");
            }}
            className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[13px] font-medium text-[#15191F] cursor-pointer"
          >
            Meera Nair (Advocate · 1954)
          </button>
        </div>
      </div>

      {/* Aadhaar-Matched Onboarding Form */}
      <div className="nyaya-surface rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-4 border-b border-[#E5E2DA] pb-3">
          <button
            type="button"
            onClick={() => setRoleTab("citizen")}
            className={`pb-2 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
              roleTab === "citizen"
                ? "border-[#14243A] text-[#15191F] font-medium"
                : "border-transparent text-[#7C8088]"
            }`}
          >
            Citizen onboarding
          </button>
          <button
            type="button"
            onClick={() => setRoleTab("lawyer")}
            className={`pb-2 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
              roleTab === "lawyer"
                ? "border-[#14243A] text-[#15191F] font-medium"
                : "border-transparent text-[#7C8088]"
            }`}
          >
            Advocate onboarding
          </button>
        </div>

        {submittedNotice && (
          <div className="border-l-2 border-[#2D6A4F] pl-3 py-1 text-[13px] text-[#2D6A4F] flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
            <span>{submittedNotice}</span>
          </div>
        )}

        {error && (
          <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Full name (exactly as on Aadhaar card)
              </label>
              <input
                required
                value={aadhaarName}
                onChange={(e) => setAadhaarName(e.target.value)}
                placeholder="e.g., Hemang Luthra"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Aadhaar last 4 digits
              </label>
              <input
                required
                maxLength={4}
                pattern="\d{4}"
                value={aadhaarLast4}
                onChange={(e) =>
                  setAadhaarLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="4821"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#15191F] mb-1">
              City & jurisdiction
            </label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
            />
          </div>

          {roleTab === "lawyer" && (
            <div className="space-y-4 pt-2 border-t border-[#E5E2DA]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    State Bar Council
                  </label>
                  <input
                    required
                    value={barCouncil}
                    onChange={(e) => setBarCouncil(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Bar enrolment number
                  </label>
                  <input
                    required
                    value={barNumber}
                    onChange={(e) => setBarNumber(e.target.value)}
                    placeholder="e.g., D/2847/2014"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Enrolment date
                  </label>
                  <input
                    type="date"
                    value={enrolDate}
                    onChange={(e) => setEnrolDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
              </div>

              <div className="border-l-2 border-[#9A742B] pl-3 py-0.5 text-[12px] text-[#555961] flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  Uploaded certificates alone never grant verified advocate
                  status until reviewed by an administrator.
                </span>
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-[13px] text-[#15191F] cursor-pointer">
            <input
              type="checkbox"
              checked={aadhaarConsent}
              onChange={(e) => setAadhaarConsent(e.target.checked)}
              className="mt-1 accent-[#14243A]"
            />
            <span>
              I confirm this name matches my Aadhaar card. Full 12-digit
              Aadhaar numbers are never stored or displayed publicly (forum
              posts can still be submitted anonymously).
            </span>
          </label>

          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
          >
            {roleTab === "citizen" ? (
              <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            )}
            Save Aadhaar-matched account
          </button>
        </form>
      </div>
    </div>
  );
}
