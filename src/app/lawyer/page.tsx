"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";
import { formatDate } from "@/lib/format";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";

export default function LawyerHubPage() {
  const { state, activeUser, switchActiveUser, getProfile } = useNyaya();

  const lawyerId =
    activeUser.role === "lawyer" ? activeUser.id : DEMO_USERS.lawyer;
  const lawyerProfile = getProfile(lawyerId);

  const openRequests = state.requests.filter((r) => r.status === "open");
  const unreviewedForDiscovery = openRequests.filter(
    (r) =>
      !state.interests.some(
        (i) => i.requestId === r.id && i.lawyerId === lawyerId
      )
  );

  const myExpressedInterests = state.interests.filter(
    (i) => i.lawyerId === lawyerId && i.decision === "interested"
  );
  const pendingInterests = myExpressedInterests.filter(
    (i) => i.citizenDecision === "pending"
  );
  const acceptedInterests = myExpressedInterests.filter(
    (i) => i.citizenDecision === "accepted"
  );

  const myActiveCases = state.cases.filter(
    (c) => c.lawyerId === lawyerId && c.connectionStatus !== "closed"
  );

  return (
    <div className="space-y-10 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <div className="font-mono-meta text-[12px] text-[#7C8088]">
            {lawyerProfile?.barCouncilId ?? "Verified"}
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            {lawyerProfile?.fullName ?? "Advocate Hub"}
          </h1>
          <p className="text-[14px] text-[#555961]">
            Discovery queue, expressed interests, accepted connections, and
            CaseLink matters
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeUser.role !== "lawyer" && (
            <button
              type="button"
              onClick={() => switchActiveUser(DEMO_USERS.lawyer)}
              className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] cursor-pointer"
            >
              Switch to Counsel
            </button>
          )}
          <Link
            href="/lawyer/discover"
            className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352]"
          >
            Discovery deck ({unreviewedForDiscovery.length})
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </div>

      {/* Clean Tabular Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
        {[
          { label: "Available for discovery", value: unreviewedForDiscovery.length },
          { label: "Interests expressed", value: pendingInterests.length },
          { label: "Accepted connections", value: acceptedInterests.length },
          { label: "Active CaseLink", value: myActiveCases.length },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[12px] text-[#7C8088]">{s.label}</div>
            <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Expressed Interests */}
      <section className="space-y-3">
        <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
          Interests expressed · Awaiting citizen decision
        </h2>
        {pendingInterests.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No pending expressed interests.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {pendingInterests.map((interest) => {
              const req = state.requests.find((r) => r.id === interest.requestId);
              if (!req) return null;
              return (
                <div key={interest.id} className="py-4 space-y-1">
                  <div className="text-[12px] text-[#9A742B]">
                    {req.category} · {req.jurisdictionCity} · Private facts locked
                  </div>
                  <div className="text-[15px] font-medium text-[#15191F]">
                    {req.title}
                  </div>
                  <p className="text-[13px] text-[#555961]">
                    {req.anonymisedSummary}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active CaseLink Workspaces */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Active CaseLink workspaces
          </h2>
          <Link
            href="/lawyer/cases"
            className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
          >
            All cases
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {myActiveCases.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No authorised CaseLink matters assigned to {lawyerProfile?.fullName}.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {myActiveCases.map((c) => {
              const citizen = getProfile(c.citizenId);
              return (
                <Link
                  key={c.id}
                  href={`/lawyer/cases/${c.id}`}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-meta text-[12px] text-[#9A742B]">
                        {c.caseReference}
                      </span>
                      <ConnectionStatusBadge status={c.connectionStatus} />
                      <StatusPill status={c.caseStatus} />
                    </div>
                    <div className="text-[16px] font-medium text-[#15191F]">
                      {c.title}
                    </div>
                    <div className="text-[13px] text-[#555961]">
                      Client: {citizen?.fullName} · {c.courtName}
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="text-[11px] text-[#7C8088]">Next hearing</div>
                    <div className="font-mono-meta text-[14px] text-[#15191F] tabular-nums">
                      {formatDate(c.nextHearingDate)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
