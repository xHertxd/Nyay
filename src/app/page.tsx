"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate } from "@/lib/format";
import { DateVerificationBadges, StatusPill } from "@/components/ui/Badges";

export default function HomePage() {
  const router = useRouter();
  const { state, activeUser } = useNyaya();
  const [quickQuery, setQuickQuery] = useState("");

  const sampleCase =
    state.cases.find((c) => c.connectionStatus === "active") ?? state.cases[0];

  const handleQuickExplore = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    router.push(q ? `/assistant?q=${encodeURIComponent(q)}` : "/assistant");
  };

  return (
    <div className="space-y-20 nyaya-enter">
      {/* Calm Editorial Hero */}
      <section className="pt-6 sm:pt-12 max-w-2xl space-y-6">
        <div className="text-[13px] text-[#7C8088]">
          NYAY. न्याय · UN SDG 16
        </div>

        <h1 className="font-editorial text-[44px] sm:text-[60px] leading-[1.03] tracking-[-0.025em] font-normal text-[#15191F]">
          Justice, within reach.
        </h1>

        <p className="text-[17px] leading-[1.6] text-[#555961] max-w-xl">
          Understand your rights in plain language, connect with verified
          advocates by consent, and collaborate inside private post-match
          CaseLink workspaces.
        </p>

        {/* Single-line interactive legal brief prompt */}
        <form
          onSubmit={handleQuickExplore}
          className="flex flex-col sm:flex-row gap-2.5 pt-1"
        >
          <input
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Describe a legal question (e.g. delayed possession or unpaid invoice)"
            className="flex-1 h-11 px-4 rounded-lg border border-[#E5E2DA] bg-white text-[14px] text-[#15191F] placeholder:text-[#7C8088]"
          />
          <button
            type="submit"
            className="h-11 px-5 rounded-lg bg-[#14243A] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1E3352] transition-colors shrink-0 cursor-pointer"
          >
            Ask NYAI
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px] pt-1">
          {activeUser.role === "lawyer" ? (
            <Link
              href="/lawyer/discover"
              className="text-[#15191F] font-medium hover:text-[#9A742B] inline-flex items-center gap-1 transition-colors"
            >
              Anonymous Case Offers
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          ) : (
            <Link
              href="/citizen"
              className="text-[#15191F] font-medium hover:text-[#9A742B] inline-flex items-center gap-1 transition-colors"
            >
              Post or manage legal requests
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          )}
          <Link
            href="/triage"
            className="text-[#15191F] font-medium hover:text-[#9A742B] inline-flex items-center gap-1 transition-colors"
          >
            Start guided triage
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
          <Link
            href="/legal-aid"
            className="text-[#15191F] font-medium hover:text-[#9A742B] inline-flex items-center gap-1 transition-colors"
          >
            Free legal aid
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
          <Link
            href="/rights"
            className="text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1 transition-colors"
          >
            Know your rights
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
          <Link
            href="/forum"
            className="text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1 transition-colors"
          >
            Legal Forum
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
          <Link
            href={activeUser.role === "lawyer" ? "/lawyer/cases" : "/cases"}
            className="text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1 transition-colors"
          >
            CaseLink
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </section>

      {/* One Crisp Product Folio: CaseLink Hearing Ledger */}
      <section className="nyaya-surface rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 border-b border-[#E5E2DA] pb-4">
          <div>
            <div className="font-mono-meta text-[12px] text-[#7C8088]">
              NYAY CaseLink · {sampleCase?.caseReference ?? "CC/412/2026"}
            </div>
            <h2 className="font-editorial text-[24px] font-normal text-[#15191F] mt-1">
              {sampleCase?.title ?? "Sharma Diagnostics v. Apex MedTech Systems"}
            </h2>
          </div>
          <StatusPill status={sampleCase?.caseStatus ?? "Awaiting Hearing"} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 space-y-2">
            <div className="text-[12px] text-[#7C8088]">Next hearing</div>
            <div className="font-editorial text-[34px] leading-none text-[#15191F] tabular-nums">
              {formatDate(sampleCase?.nextHearingDate ?? "2026-12-18")}
            </div>
            <div className="text-[13px] text-[#555961]">
              {sampleCase?.courtName}
            </div>
            <div className="pt-1">
              <DateVerificationBadges
                confirmation={sampleCase?.nextHearingConfirmation ?? "confirmed"}
                source={
                  sampleCase?.nextHearingSource ?? "court_order_supported"
                }
              />
            </div>
          </div>

          <div className="md:col-span-7 md:border-l md:border-[#E5E2DA] md:pl-6 space-y-3">
            <div className="text-[12px] text-[#7C8088]">
              Recent docket activity
            </div>
            <div className="divide-y divide-[#E5E2DA] text-[13px]">
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-[#15191F]">
                  Admission order uploaded supporting next listing
                </span>
                <span className="font-mono-meta text-[12px] text-[#7C8088] shrink-0">
                  26 Nov
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-[#555961]">
                  Counsel issued evidence preservation instruction
                </span>
                <span className="font-mono-meta text-[12px] text-[#7C8088] shrink-0">
                  27 Nov
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-4">
                <span className="text-[#555961]">
                  Citizen consent & CaseLink authorisation recorded
                </span>
                <span className="font-mono-meta text-[12px] text-[#7C8088] shrink-0">
                  12 Nov
                </span>
              </div>
            </div>
            <div className="pt-1">
              <Link
                href={sampleCase ? `/cases/${sampleCase.id}` : "/cases"}
                className="text-[13px] font-medium text-[#15191F] hover:text-[#9A742B] inline-flex items-center gap-1"
              >
                Inspect live CaseLink workspace
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Borderless Typographic Pillars */}
      <section className="border-t border-[#E5E2DA] pt-10 grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          {
            num: "01",
            title: "NYAI",
            body: "Plain-language statutory clarity in English and Hindi, plus side-by-side document extraction.",
            href: "/assistant",
            cta: "Ask NYAI",
          },
          {
            num: "02",
            title: "NYAYA Connect",
            body: "Anonymised citizen briefs meet verified advocates. Swipes signal interest; only citizen consent opens CaseLink.",
            href: "/connect",
            cta: "Explore Connect",
          },
          {
            num: "03",
            title: "NYAYA CaseLink",
            body: "Post-match workspaces for hearing dates, adjournments, Share an Update, documents, and immutable timelines.",
            href: "/cases",
            cta: "Open CaseLink",
          },
        ].map((p) => (
          <div key={p.num} className="space-y-2.5">
            <div className="font-mono-meta text-[12px] text-[#9A742B]">
              {p.num}
            </div>
            <h3 className="font-editorial text-[22px] font-normal text-[#15191F]">
              {p.title}
            </h3>
            <p className="text-[14px] text-[#555961] leading-relaxed">
              {p.body}
            </p>
            <Link
              href={p.href}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#15191F] hover:text-[#9A742B] pt-1"
            >
              {p.cta}
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        ))}
      </section>
    </div>
  );
}
