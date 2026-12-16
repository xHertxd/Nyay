"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate, formatDateTime } from "@/lib/format";
import { DateVerificationBadges, StatusPill } from "@/components/ui/Badges";

function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function CitizenOverviewDashboardPage() {
  const { state, activeUser, canAccessCase, getProfile } = useNyaya();

  const myCases = state.cases.filter((c) => canAccessCase(c.id, activeUser.id));
  const activeCases = myCases.filter((c) => c.connectionStatus !== "closed");
  const recentDocs = state.attachments
    .filter((a) => !a.deletedAt && canAccessCase(a.caseId, activeUser.id))
    .slice(0, 4);
  const recentEvents = state.timeline
    .filter((t) => canAccessCase(t.caseId, activeUser.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const upcomingDeadlines = activeCases
    .filter((c) => c.nextHearingDate)
    .sort((a, b) =>
      (a.nextHearingDate ?? "").localeCompare(b.nextHearingDate ?? "")
    );

  return (
    <div className="space-y-10 nyaya-enter">
      <div className="border-b border-[#E5E2DA] pb-6 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono-meta text-[#9A742B]">
          <span>ID: {activeUser.uniqueCode || "Pending"}</span>
          <span>·</span>
          <span>
            {activeUser.aadhaarVerified
              ? "Identity Verified"
              : "Document Review Pending"}
          </span>
        </div>
        <h1 className="font-editorial text-[36px] leading-tight font-normal text-[#15191F]">
          {timeGreeting()}, {activeUser.fullName.split(" ")[0]}.
        </h1>
        <p className="text-[15px] text-[#555961]">
          What can we help you with today?
        </p>
      </div>

      {/* Four Clean Action Links */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-b border-[#E5E2DA] pb-8">
        {[
          {
            href: "/triage",
            title: "Guided problem triage",
            desc: "Understand urgency & support path",
          },
          {
            href: "/legal-aid",
            title: "Free legal aid finder",
            desc: "NALSA, DLSA eligibility & tracker",
          },
          {
            href: "/rights",
            title: "Know your rights",
            desc: "Civil & criminal guides (EN / HI)",
          },
          {
            href: "/assistant",
            title: "NYAI Chat & Voice",
            desc: "Conversational Hindi & English AI",
          },
          {
            href: "/connect",
            title: "Find an advocate",
            desc: "Consent-based marketplace & offers",
          },
          {
            href: "/analyze",
            title: "Explain a document",
            desc: "Photo/PDF OCR, terms & deadlines",
          },
          {
            href: "/deadlines",
            title: "Deadline guardian",
            desc: "Confirmed vs estimated dates",
          },
          {
            href: "/vault",
            title: "Evidence vault",
            desc: "SHA-256 original record storage",
          },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="nyaya-surface rounded-xl p-4 hover:border-[#14243A]/35 transition-colors space-y-1"
          >
            <div className="text-[14px] font-medium text-[#15191F] flex items-center justify-between">
              {action.title}
              <ArrowRight className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
            </div>
            <p className="text-[12px] text-[#7C8088]">{action.desc}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-3">
            <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2">
              <h2 className="font-editorial text-[21px] font-normal text-[#15191F]">
                Active CaseLink matters ({activeCases.length})
              </h2>
              <Link
                href={activeUser.role === "lawyer" ? "/lawyer/cases" : "/cases"}
                className="text-[13px] text-[#555961] hover:text-[#15191F]"
              >
                Open CaseLink →
              </Link>
            </div>

            {activeCases.length === 0 ? (
              <p className="text-[13px] text-[#7C8088] py-2">
                No active CaseLink workspaces yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {activeCases.map((c) => {
                  const lawyer = getProfile(c.lawyerId);
                  return (
                    <Link
                      key={c.id}
                      href={
                        activeUser.role === "lawyer"
                          ? `/lawyer/cases/${c.id}`
                          : `/cases/${c.id}`
                      }
                      className="block py-3.5 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-meta text-[12px] text-[#9A742B]">
                          {c.caseReference}
                        </span>
                        <StatusPill status={c.caseStatus} />
                      </div>
                      <div className="text-[15px] font-medium text-[#15191F]">
                        {c.title}
                      </div>
                      <div className="text-[12px] text-[#555961]">
                        {lawyer?.fullName} · {c.courtName}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-editorial text-[21px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
              Upcoming hearing dates
            </h2>
            {upcomingDeadlines.length === 0 ? (
              <p className="text-[13px] text-[#7C8088]">
                No upcoming dates recorded.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {upcomingDeadlines.map((c) => (
                  <div
                    key={c.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-mono-meta text-[14px] font-medium text-[#15191F] tabular-nums">
                        {formatDate(c.nextHearingDate)}
                      </div>
                      <div className="text-[12px] text-[#555961]">
                        {c.caseReference} · {c.courtName}
                      </div>
                    </div>
                    <DateVerificationBadges
                      confirmation={c.nextHearingConfirmation}
                      source={c.nextHearingSource}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5 space-y-8">
          <section className="space-y-3">
            <h2 className="font-editorial text-[21px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
              Recent documents
            </h2>
            {recentDocs.length === 0 ? (
              <p className="text-[13px] text-[#7C8088]">No documents yet.</p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {recentDocs.map((d) => (
                  <div
                    key={d.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-[13px]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#15191F] truncate">
                        {d.fileName}
                      </div>
                      <div className="text-[12px] text-[#7C8088]">
                        {d.category}
                      </div>
                    </div>
                    <span className="font-mono-meta text-[11px] text-[#7C8088] shrink-0">
                      {formatDate(d.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-editorial text-[21px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
              Recent activity
            </h2>
            {recentEvents.length === 0 ? (
              <p className="text-[13px] text-[#7C8088]">No recent activity.</p>
            ) : (
              <div className="space-y-3">
                {recentEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="border-l border-[#D4D0C5] pl-3 text-[13px] space-y-0.5"
                  >
                    <p className="text-[#15191F]">{ev.eventDescription}</p>
                    <div className="font-mono-meta text-[11px] text-[#7C8088]">
                      {formatDateTime(ev.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
