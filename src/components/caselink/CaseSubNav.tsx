"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { CaseWorkspace } from "@/types/nyaya";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";
import {
  ClosedConnectionBanner,
  OnboardingBanner,
} from "@/components/ui/LegalSafeguardBanner";
import { useNyaya } from "@/lib/nyaya-context";

export function CaseSubNav({
  caseItem,
  mode,
}: {
  caseItem: CaseWorkspace;
  mode: "citizen" | "lawyer";
}) {
  const pathname = usePathname();
  const { getProfile, acknowledgeOnboarding } = useNyaya();

  const citizen = getProfile(caseItem.citizenId);
  const lawyer = getProfile(caseItem.lawyerId);

  const base =
    mode === "lawyer" ? `/lawyer/cases/${caseItem.id}` : `/cases/${caseItem.id}`;

  const tabs =
    mode === "lawyer"
      ? [
          { href: base, label: "Overview", exact: true },
          { href: `${base}/hearings`, label: "Hearings", exact: false },
          { href: `${base}/updates`, label: "Updates", exact: false },
          { href: `${base}/documents`, label: "Documents", exact: false },
          { href: `${base}/messages`, label: "Messages", exact: false },
        ]
      : [
          { href: base, label: "Overview", exact: true },
          { href: `${base}/updates`, label: "Updates", exact: false },
          { href: `${base}/documents`, label: "Documents", exact: false },
          { href: `${base}/messages`, label: "Messages", exact: false },
        ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={mode === "lawyer" ? "/lawyer/cases" : "/cases"}
          className="inline-flex items-center gap-1.5 text-[13px] text-[#555961] hover:text-[#15191F]"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          All cases
        </Link>
        <div className="flex items-center gap-4">
          <ConnectionStatusBadge status={caseItem.connectionStatus} />
          <StatusPill status={caseItem.caseStatus} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 font-mono-meta text-[12px] text-[#7C8088]">
          <span>
            {caseItem.caseReference} · {caseItem.category}
          </span>
          {typeof caseItem.agreedFee === "number" && caseItem.agreedFee > 0 && (
            <span className="px-2 py-0.5 rounded bg-[#FAF6EC] text-[#9A742B]">
              Agreed Fee: INR {caseItem.agreedFee.toLocaleString("en-IN")} / hearing
            </span>
          )}
        </div>
        <h1 className="font-editorial text-[28px] sm:text-[34px] leading-tight font-normal text-[#15191F]">
          {caseItem.title}
        </h1>
        <p className="text-[14px] text-[#555961]">
          {caseItem.courtName} ·{" "}
          {mode === "lawyer"
            ? `Client: ${citizen?.fullName ?? "Citizen"}${citizen?.uniqueCode ? ` (${citizen.uniqueCode})` : ""}`
            : `Counsel: ${lawyer?.fullName ?? "Assigned Advocate"}${lawyer?.uniqueCode ? ` (${lawyer.uniqueCode})` : ""}${lawyer?.barCouncilId ? ` · ${lawyer.barCouncilId}` : ""}`}
        </p>
      </div>

      {/* Underline Tab Bar */}
      <nav
        aria-label="CaseLink sections"
        className="flex items-center gap-6 border-b border-[#E5E2DA] overflow-x-auto"
      >
        {tabs.map((t) => {
          const active = t.exact
            ? pathname === t.href
            : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`pb-3 -mb-px text-[14px] whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? "border-[#14243A] text-[#15191F] font-medium"
                  : "border-transparent text-[#7C8088] hover:text-[#15191F]"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      <OnboardingBanner
        caseItem={caseItem}
        role={mode}
        onAcknowledge={() => acknowledgeOnboarding(caseItem.id)}
      />

      <ClosedConnectionBanner caseItem={caseItem} />
    </div>
  );
}
