"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";
import { DemoSimulatedBanner } from "@/components/ui/LegalSafeguardBanner";

const DEMO_STEPS = [
  {
    num: 1,
    actor: "Advocate",
    title: "Create a simulated CaseLink workspace",
    desc: "Opens a fictional post-acceptance workspace between Adv. Vikramaditya Rao and Ananya Sharma.",
  },
  {
    num: 2,
    actor: "Advocate",
    title: "Enter an upcoming hearing date (22 Dec 2026)",
    desc: "Advocate enters a confirmed listing date at Saket District Court.",
  },
  {
    num: 3,
    actor: "Citizen",
    title: "Verify immediate sync on Citizen Dashboard",
    desc: "Switches to Citizen view so Ananya sees 22 Dec 2026 on her CaseLink dashboard.",
  },
  {
    num: 4,
    actor: "Advocate",
    title: "Mark hearing as Adjourned with reason",
    desc: "Records adjournment due to Presiding Officer administrative training.",
  },
  {
    num: 5,
    actor: "Citizen",
    title: "Citizen receives adjournment notification",
    desc: "In-app notification unread count increments and the adjournment banner appears.",
  },
  {
    num: 6,
    actor: "Advocate",
    title: "Enter new confirmed hearing date (19 Jan 2027)",
    desc: "Updates the next hearing date following fresh cause list publication.",
  },
  {
    num: 7,
    actor: "Citizen",
    title: "Upload an additional invoice",
    desc: "Uploads Supplementary_Courier_Invoice_04Dec2026.pdf under Invoices and receipts.",
  },
  {
    num: 8,
    actor: "Citizen",
    title: "Submit Share an Update marked Routine",
    desc: "Classifies the supplementary invoice note as Routine for normal-hours review.",
  },
  {
    num: 9,
    actor: "Advocate",
    title: "Lawyer reviews the Routine submission",
    desc: "Marks submission reviewed and attaches it to the permanent case record.",
  },
  {
    num: 10,
    actor: "Both",
    title: "Verify complete chronological Case Timeline",
    desc: "All events appear in order with actor, timestamp, and immutable audit trail.",
  },
];

export default function DemoModePage() {
  const {
    state,
    executeDemoStep,
    resetDemoScenario,
    switchActiveUser,
    activeUser,
  } = useNyaya();

  const [lastResult, setLastResult] = useState<string | null>(null);

  const handleRunStep = (step: number) => {
    const res = executeDemoStep(step);
    setLastResult(res.message);
  };

  const handleRunNext = () => {
    const next = Math.min(10, state.demoStepIndex + 1);
    handleRunStep(next);
  };

  const demoCase = state.demoCaseId
    ? state.cases.find((c) => c.id === state.demoCaseId)
    : undefined;

  return (
    <div className="max-w-4xl mx-auto space-y-6 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E]">
            Guided Scenario · Fictional Demonstration
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            NYAY CaseLink 10-step demo
          </h1>
          <p className="text-[14px] text-[#435166]">
            Execute every step live against the CaseLink state engine and
            inspect both Citizen and Advocate dashboards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              resetDemoScenario();
              setLastResult("Demo checklist reset. Click Step 1 to run.");
            }}
            className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white hover:bg-[#F3EFE6] text-[13px] text-[#435166] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            Reset steps
          </button>

          {state.demoStepIndex < 10 && (
            <button
              type="button"
              onClick={handleRunNext}
              className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" strokeWidth={1.6} />
              Run Step {state.demoStepIndex + 1}
            </button>
          )}
        </div>
      </div>

      <DemoSimulatedBanner isDemoSimulated />

      {lastResult && (
        <div className="rounded-xl border border-[#1E6B47]/25 bg-[#ECF5F0] px-4 py-3 text-[13px] text-[#1E6B47] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>{lastResult}</span>
          {demoCase && (
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href={`/cases/${demoCase.id}`}
                onClick={() => switchActiveUser(DEMO_USERS.citizen)}
                className="font-medium underline underline-offset-4"
              >
                Open Citizen view
              </Link>
              <Link
                href={`/lawyer/cases/${demoCase.id}`}
                onClick={() => switchActiveUser(DEMO_USERS.lawyer)}
                className="font-medium underline underline-offset-4"
              >
                Open Advocate view
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 10 Steps Checklist */}
      <div className="nyaya-surface rounded-2xl divide-y divide-[#0F1E33]/8 nyaya-shadow-sm overflow-hidden">
        {DEMO_STEPS.map((st) => {
          const done = state.demoStepIndex >= st.num;
          const isNext = state.demoStepIndex + 1 === st.num;
          return (
            <div
              key={st.num}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isNext ? "bg-[#F5EEDC]/45" : "bg-white"
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`w-7 h-7 rounded-lg text-[12px] font-mono-meta font-medium flex items-center justify-center shrink-0 mt-0.5 ${
                    done
                      ? "bg-[#ECF5F0] text-[#1E6B47]"
                      : isNext
                      ? "bg-[#0F1E33] text-white"
                      : "bg-[#F3EFE6] text-[#6F7B8C]"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.6} />
                  ) : (
                    st.num
                  )}
                </span>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-medium text-[#0F1E33]">
                      {st.title}
                    </span>
                    <span className="text-[11px] font-mono-meta px-2 py-0.5 rounded bg-[#F3EFE6] text-[#435166]">
                      {st.actor}
                    </span>
                  </div>
                  <p className="text-[13px] text-[#435166]">{st.desc}</p>
                </div>
              </div>

              <button
                type="button"
                disabled={done || st.num > state.demoStepIndex + 1}
                onClick={() => handleRunStep(st.num)}
                className={`h-8 px-3 rounded-lg text-[12px] font-medium shrink-0 cursor-pointer ${
                  done
                    ? "bg-[#ECF5F0] text-[#1E6B47] cursor-default"
                    : isNext
                    ? "bg-[#0F1E33] text-white hover:bg-[#1A2F4D]"
                    : "border border-[#0F1E33]/12 text-[#6F7B8C] opacity-50 cursor-not-allowed"
                }`}
              >
                {done ? "Completed" : "Execute"}
              </button>
            </div>
          );
        })}
      </div>

      {/* Access Control Verification Box */}
      <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-3 nyaya-shadow-sm">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="w-5 h-5 text-[#9E2A2B] shrink-0 mt-0.5"
            strokeWidth={1.5}
          />
          <div className="space-y-1.5">
            <h2 className="text-[16px] font-medium text-[#0F1E33]">
              Verify participant-only access control
            </h2>
            <p className="text-[13px] text-[#435166] leading-relaxed">
              Test Row Level Security boundaries by switching to an
              unauthorised third-party advocate (Adv. Meera Nair) and trying to
              open case <span className="font-mono-meta">CC/412/2026</span>.
              Private records remain blocked.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => switchActiveUser(DEMO_USERS.unauthorisedLawyer)}
                className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] font-medium text-[#0F1E33] cursor-pointer"
              >
                Switch to Adv. Meera Nair (Unauthorised)
              </button>
              <Link
                href="/lawyer/cases/case-201"
                className="h-9 px-3.5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                Test access on case-201
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
              </Link>
              <span className="text-[12px] text-[#6F7B8C]">
                Currently: {activeUser.fullName}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
