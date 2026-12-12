"use client";

import React, { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";

interface CaseSummaryResult {
  overview: string;
  hearingSummary: string;
  keyUpdates: string[];
  pendingActions: string[];
  limitations: string;
  mode: "gemini_ai" | "structured_synthesis";
}

export function CaseAiSummaryCard({ caseId }: { caseId: string }) {
  const { state } = useNyaya();
  const [summary, setSummary] = useState<CaseSummaryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSummarize = async () => {
    const caseItem = state.cases.find((c) => c.id === caseId);
    if (!caseItem) return;

    const hearings = state.hearings
      .filter((h) => h.caseId === caseId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const updates = state.updates
      .filter((u) => u.caseId === caseId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const messages = state.messages
      .filter((m) => m.caseId === caseId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/summarize-case", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId,
          fallbackCaseData: {
            caseTitle: caseItem.title,
            caseReference: caseItem.caseReference,
            category: caseItem.category,
            caseStatus: caseItem.caseStatus,
            courtName: caseItem.courtName,
            agreedFee: caseItem.agreedFee ?? null,
            nextHearingDate: caseItem.nextHearingDate,
            hearings: hearings.map((h) => ({
              hearingDate: h.hearingDate,
              hearingStatus: h.hearingStatus,
              outcome: h.outcome,
              adjournmentReason: h.adjournmentReason,
              nextHearingDate: h.nextHearingDate,
              nextActionRequired: h.nextActionRequired,
            })),
            updates: updates.map((u) => ({
              title: u.title,
              content: u.content,
              priority: u.priority,
              reviewStatus: u.reviewStatus,
              updateType: u.updateType,
              createdAt: u.createdAt,
            })),
            messages: messages.map((m) => ({
              message: m.message,
              messageKind: m.messageKind,
              createdAt: m.createdAt,
            })),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Unable to summarize case records.");
        return;
      }
      setSummary(data.summary);
    } catch {
      setError("Network error while summarizing case records.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="nyaya-surface rounded-xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DA] pb-3.5">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#9A742B]">
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>AI Case Update Summarisation</span>
          </div>
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Plain-language case brief
          </h2>
        </div>

        <button
          type="button"
          onClick={handleSummarize}
          disabled={loading}
          className="nyaya-interactive h-9 px-4 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            strokeWidth={1.5}
          />
          {loading
            ? "Summarizing..."
            : summary
            ? "Refresh AI summary"
            : "Summarize case updates"}
        </button>
      </div>

      {error && <div className="text-[13px] text-[#9E2A2B]">{error}</div>}

      {!summary ? (
        <p className="text-[13px] text-[#555961]">
          Generate an easy-to-understand summary covering recent case updates,
          hearing dates, adjournments, pending actions, and lawyer–client
          communications recorded in this CaseLink workspace.
        </p>
      ) : (
        <div className="space-y-4 text-[13px]">
          <div className="space-y-1">
            <div className="text-[11px] font-mono-meta text-[#7C8088] uppercase">
              Overall Status (
              {summary.mode === "gemini_ai"
                ? "Gemini AI"
                : "Structured Record Synthesis"}
              )
            </div>
            <p className="text-[#15191F] leading-relaxed">{summary.overview}</p>
          </div>

          <div className="rounded-lg bg-[#F7F6F2] border border-[#E5E2DA] p-3.5 space-y-1">
            <div className="text-[11px] font-mono-meta text-[#9A742B] uppercase">
              Hearings & Adjournments
            </div>
            <p className="text-[#15191F]">{summary.hearingSummary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-[#15191F]">
                Recent Updates & Communications
              </div>
              <ul className="space-y-1 text-[#555961] list-disc pl-4">
                {summary.keyUpdates.map((u, idx) => (
                  <li key={idx}>{u}</li>
                ))}
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-[#15191F]">
                Pending Actions
              </div>
              <ul className="space-y-1 text-[#555961] list-disc pl-4">
                {summary.pendingActions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="text-[12px] text-[#7C8088] border-t border-[#E5E2DA] pt-2.5">
            {summary.limitations}
          </div>
        </div>
      )}
    </section>
  );
}
