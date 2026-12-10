"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Compass,
  Scale,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";

export default function NyayaConnectPage() {
  const { state, switchActiveUser } = useNyaya();
  const lawyers = state.profiles.filter((p) => p.role === "lawyer");
  const openCount = state.requests.filter((r) => r.status === "open").length;

  return (
    <div className="space-y-8 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-2">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
          <Scale className="w-3.5 h-3.5" strokeWidth={1.5} />
          NYAYA Connect · Consent-Based Professional Discovery
        </div>
        <h1 className="font-editorial text-[34px] font-medium text-[#0F1E33]">
          Consent-first citizen & advocate matching
        </h1>
        <p className="text-[14px] text-[#435166] max-w-2xl">
          Designed around Indian Bar Council Rule 36 principles: no paid
          visibility ranking, no solicitation, and no CaseLink workspace
          creation before explicit citizen acceptance.
        </p>
      </div>

      {/* Dual Entry Paths */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="nyaya-surface rounded-2xl p-6 space-y-4 nyaya-shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-[#F5EEDC] text-[#7D5C1E] flex items-center justify-center">
            <UserCheck className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
              For Citizens
            </h2>
            <p className="text-[14px] text-[#435166] leading-relaxed">
              Submit an anonymised legal request, compare advocates who express
              interest, and grant informed consent to open a private CaseLink
              workspace.
            </p>
          </div>
          <Link
            href="/citizen"
            onClick={() => switchActiveUser(DEMO_USERS.citizen)}
            className="h-10 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D]"
          >
            Open Citizen Hub
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>

        <div className="nyaya-surface rounded-2xl p-6 space-y-4 nyaya-shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-[#F3EFE6] text-[#0F1E33] flex items-center justify-center">
            <Compass className="w-5 h-5" strokeWidth={1.5} />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
              For Advocates ({openCount} open briefs)
            </h2>
            <p className="text-[14px] text-[#435166] leading-relaxed">
              Review anonymised requests using smooth swipe or keyboard
              controls. Expressing interest never creates a CaseLink workspace
              or exposes client identity prematurely.
            </p>
          </div>
          <Link
            href="/lawyer/discover"
            onClick={() => switchActiveUser(DEMO_USERS.lawyer)}
            className="h-10 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D]"
          >
            Launch Discovery Deck
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* BCI Compliance Banner */}
      <div className="rounded-2xl border border-[#0F1E33]/10 bg-[#F3EFE6] p-5 text-[13px] text-[#435166] leading-relaxed">
        <span className="font-medium text-[#0F1E33]">
          Indian professional-conduct safeguards (BCI Rule 36):{" "}
        </span>
        Profiles below are fictional demonstration advocates. NYAYA does not
        rank advocates by payment, display promotional success percentages, or
        treat a discovery swipe as an established advocate–client relationship.
      </div>

      {/* Directory of Demo Advocates */}
      <section className="space-y-4">
        <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
          Verified advocate profiles (demo roster)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lawyers.map((l) => (
            <Link
              key={l.id}
              href={`/lawyer/${l.id}`}
              className="nyaya-surface rounded-2xl p-5 hover:border-[#0F1E33]/25 transition-colors nyaya-shadow-sm space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[17px] font-medium text-[#0F1E33]">
                    {l.fullName}
                  </div>
                  <div className="font-mono-meta text-[12px] text-[#6F7B8C] mt-0.5">
                    Bar ID {l.barCouncilId} · {l.yearsExperience} yrs · {l.city}
                  </div>
                </div>
                {l.verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECF5F0] text-[#1E6B47] text-[11px] font-medium">
                    <ShieldCheck className="w-3 h-3" strokeWidth={1.5} />
                    Verified
                  </span>
                )}
              </div>

              <p className="text-[13px] text-[#435166] leading-relaxed">
                {l.bio}
              </p>

              {l.practiceAreas && (
                <div className="flex flex-wrap gap-1.5">
                  {l.practiceAreas.map((area) => (
                    <span
                      key={area}
                      className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#0F1E33]/10 text-[11px] text-[#435166]"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              )}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
