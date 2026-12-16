"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Flag, X } from "lucide-react";

interface ModerationReportItem {
  reportId: string;
  reviewId: string;
  reason: string;
  reportStatus: "open" | "dismissed" | "actioned";
  moderatorNote: string;
  reportCreatedAt: string;
  reviewedAt: string | null;
  overallRating: number;
  reviewText: string;
  moderationStatus: string;
  lawyerName: string;
  lawyerCode: string;
  reporterName: string;
  reporterRole: string;
}

export function ReportedReviewsModerationPanel() {
  const [reports, setReports] = useState<ModerationReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesByReport, setNotesByReport] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      const res = await fetch("/api/reviews?moderation=1", {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setReports(data.reports ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/reviews?moderation=1", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok) {
          setReports(data.reports ?? []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleModerate = async (
    rep: ModerationReportItem,
    decision: "dismiss_report" | "hide_abusive"
  ) => {
    const note = (notesByReport[rep.reportId] ?? "").trim();
    if (note.length < 5) {
      setErrorMsg(
        "Enter an audit note (at least 5 characters) explaining why this report was dismissed or actioned."
      );
      return;
    }

    setBusyReportId(rep.reportId);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "moderate",
          reportId: rep.reportId,
          reviewId: rep.reviewId,
          decision,
          moderatorNote: note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Moderation update failed.");
        return;
      }
      await loadReports();
    } finally {
      setBusyReportId(null);
    }
  };

  return (
    <div className="space-y-3 pt-4 border-t border-[#E5E2DA]">
      <div className="flex items-center justify-between border-b border-[#E5E2DA] pb-2">
        <h3 className="font-editorial text-[20px] font-normal text-[#15191F] flex items-center gap-2">
          <Flag className="w-4 h-4 text-[#9A742B]" strokeWidth={1.5} />
          Reported Advocate Reviews Moderation ({reports.length})
        </h3>
        <span className="text-[12px] text-[#7C8088]">
          Never hide critical reviews unless abusive or fraudulent
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-[#FBF0F0] border border-[#9E2A2B]/25 px-3 py-2 text-[12px] text-[#9E2A2B]">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <p className="text-[13px] text-[#7C8088]">Loading review reports...</p>
      ) : reports.length === 0 ? (
        <p className="text-[13px] text-[#7C8088]">
          No client review reports pending moderation.
        </p>
      ) : (
        <div className="divide-y divide-[#E5E2DA]">
          {reports.map((rep) => (
            <div key={rep.reportId} className="py-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <div className="space-x-2">
                  <span className="font-medium text-[#15191F]">
                    {rep.lawyerName} ({rep.lawyerCode})
                  </span>
                  <span className="text-[#7C8088]">
                    · Overall {rep.overallRating}/5 · Status:{" "}
                    {rep.moderationStatus}
                  </span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded font-mono-meta text-[11px] ${
                    rep.reportStatus === "open"
                      ? "bg-[#FAF2E6] text-[#8F530B]"
                      : rep.reportStatus === "dismissed"
                      ? "bg-[#EEF5F1] text-[#2D6A4F]"
                      : "bg-[#FBF0F0] text-[#9E2A2B]"
                  }`}
                >
                  Report {rep.reportStatus}
                </span>
              </div>

              {rep.reviewText && (
                <div className="rounded-lg bg-[#FAF8F4] border border-[#E5E2DA] px-3 py-2 text-[13px] text-[#15191F]">
                  &ldquo;{rep.reviewText}&rdquo;
                </div>
              )}

              <div className="text-[12px] text-[#555961]">
                Reported by {rep.reporterName} ({rep.reporterRole}):{" "}
                <span className="font-medium text-[#15191F]">{rep.reason}</span>
              </div>

              {rep.reportStatus === "open" ? (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    value={notesByReport[rep.reportId] ?? ""}
                    onChange={(e) =>
                      setNotesByReport((prev) => ({
                        ...prev,
                        [rep.reportId]: e.target.value,
                      }))
                    }
                    placeholder="Moderator audit reason (min 5 chars)..."
                    className="flex-1 h-8 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px]"
                  />
                  <button
                    type="button"
                    disabled={busyReportId === rep.reportId}
                    onClick={() => handleModerate(rep, "dismiss_report")}
                    className="h-8 px-3 rounded-md border border-[#2D6A4F]/30 bg-[#EEF5F1] text-[#2D6A4F] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Keep review (dismiss)
                  </button>
                  <button
                    type="button"
                    disabled={busyReportId === rep.reportId}
                    onClick={() => handleModerate(rep, "hide_abusive")}
                    className="h-8 px-3 rounded-md border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Hide abusive/fraudulent
                  </button>
                </div>
              ) : (
                rep.moderatorNote && (
                  <div className="text-[11px] font-mono-meta text-[#7C8088]">
                    Decision note: {rep.moderatorNote}
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
