"use client";

import React from "react";
import { CheckCircle2, Info, Lock } from "lucide-react";
import type { CaseWorkspace } from "@/types/nyaya";
import { formatDateTime } from "@/lib/format";

export function LegalSafeguardNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`border-t border-[#E5E2DA] text-[#555961] ${
        compact ? "pt-3 text-[12px]" : "pt-4 text-[13px]"
      } leading-relaxed flex items-start gap-2.5`}
    >
      <Info className="w-4 h-4 text-[#7C8088] shrink-0 mt-0.5" strokeWidth={1.5} />
      <p>
        <span className="font-medium text-[#15191F]">Legal notice: </span>
        NYAY CaseLink notifications and date displays are not formal service of
        court process or official court records. Always verify certified cause
        lists and orders issued by the respective court or tribunal.
      </p>
    </div>
  );
}

export function OnboardingBanner({
  caseItem,
  role,
  onAcknowledge,
}: {
  caseItem: CaseWorkspace;
  role: "citizen" | "lawyer";
  onAcknowledge: () => void;
}) {
  if (caseItem.connectionStatus !== "onboarding") return null;

  const myDone =
    role === "citizen"
      ? caseItem.onboardingAcknowledgedByCitizen
      : caseItem.onboardingAcknowledgedByLawyer;

  return (
    <div className="rounded-lg border border-[#D4D0C5] bg-white px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="space-y-0.5">
        <div className="text-[14px] font-medium text-[#15191F]">
          Connection onboarding pending
        </div>
        <p className="text-[13px] text-[#555961]">
          {myDone
            ? "You have acknowledged CaseLink terms. Waiting for co-participant confirmation."
            : "Confirm scope and confidentiality terms to establish this engagement."}
        </p>
      </div>
      {!myDone ? (
        <button
          type="button"
          onClick={onAcknowledge}
          className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] transition-colors shrink-0 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
          Acknowledge onboarding
        </button>
      ) : (
        <span className="text-[12px] font-medium text-[#9A742B] shrink-0">
          Acknowledgement recorded
        </span>
      )}
    </div>
  );
}

export function ClosedConnectionBanner({ caseItem }: { caseItem: CaseWorkspace }) {
  if (caseItem.connectionStatus !== "closed") return null;
  return (
    <div className="rounded-lg border border-[#E5E2DA] bg-[#EFEDE7] px-5 py-3.5 flex items-start gap-2.5 text-[13px]">
      <Lock className="w-4 h-4 text-[#7C8088] shrink-0 mt-0.5" strokeWidth={1.5} />
      <div className="text-[#555961]">
        <span className="font-medium text-[#15191F]">
          Connection archived ({formatDateTime(caseItem.closedAt)}):{" "}
        </span>
        {caseItem.closedReason ? `${caseItem.closedReason} ` : ""}
        Records are preserved in read-only mode.
      </div>
    </div>
  );
}
