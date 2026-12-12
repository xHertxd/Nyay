"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate } from "@/lib/format";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";

export default function LawyerCasesListPage() {
  const { state, activeUser, canAccessCase, getProfile } = useNyaya();

  const authorisedCases = state.cases.filter(
    (c) => c.lawyerId === activeUser.id && canAccessCase(c.id, activeUser.id)
  );
  const activeList = authorisedCases.filter(
    (c) => c.connectionStatus !== "closed"
  );
  const closedList = authorisedCases.filter(
    (c) => c.connectionStatus === "closed"
  );

  return (
    <div className="space-y-8 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Authorised case matters
          </h1>
          <p className="text-[14px] text-[#555961]">
            Only matters accepted by the citizen with granted consent appear
            here
          </p>
        </div>

        <Link
          href="/lawyer/discover"
          className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] w-fit"
        >
          Anonymous Case Offers
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      {authorisedCases.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
            No active CaseLink matters for {activeUser.fullName}
          </h2>
          <p className="text-[14px] text-[#555961] max-w-md mx-auto">
            Review anonymised client offers, consult via pre-CaseLink chat, and
            issue single-use CaseLink codes once accepted.
          </p>
          <Link
            href="/lawyer/discover"
            className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
          >
            Open Case Offers Queue
          </Link>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-2">
            <h2 className="text-[13px] text-[#7C8088] border-b border-[#E5E2DA] pb-2">
              Active matters ({activeList.length})
            </h2>
            <div className="divide-y divide-[#E5E2DA]">
              {activeList.map((c) => {
                const citizen = getProfile(c.citizenId);
                return (
                  <Link
                    key={c.id}
                    href={`/lawyer/cases/${c.id}`}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono-meta text-[12px] text-[#9A742B]">
                          {c.caseReference}
                        </span>
                        <ConnectionStatusBadge status={c.connectionStatus} />
                        <StatusPill status={c.caseStatus} />
                      </div>
                      <div className="text-[17px] font-medium text-[#15191F]">
                        {c.title}
                      </div>
                      <div className="text-[13px] text-[#555961]">
                        Client: {citizen?.fullName ?? "Authorised Citizen"}
                        {citizen?.uniqueCode ? ` (${citizen.uniqueCode})` : ""} ·{" "}
                        {c.courtName}
                        {typeof c.agreedFee === "number" && c.agreedFee > 0
                          ? ` · INR ${c.agreedFee.toLocaleString("en-IN")} / hearing`
                          : ""}
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="text-[11px] text-[#7C8088]">
                        Next hearing
                      </div>
                      <div className="font-mono-meta text-[14px] text-[#15191F] tabular-nums">
                        {formatDate(c.nextHearingDate)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {closedList.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-[13px] text-[#7C8088] border-b border-[#E5E2DA] pb-2">
                Archived ({closedList.length})
              </h2>
              <div className="divide-y divide-[#E5E2DA]">
                {closedList.map((c) => (
                  <Link
                    key={c.id}
                    href={`/lawyer/cases/${c.id}`}
                    className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg"
                  >
                    <div>
                      <div className="font-mono-meta text-[12px] text-[#7C8088]">
                        {c.caseReference}
                      </div>
                      <div className="text-[15px] font-medium text-[#15191F]">
                        {c.title}
                      </div>
                    </div>
                    <span className="text-[12px] text-[#7C8088]">
                      Read-only archive
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
