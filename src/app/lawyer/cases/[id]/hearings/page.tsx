"use client";

import React, { use, useState } from "react";
import { CalendarClock, CheckCircle2, FileText } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate, formatDateTime } from "@/lib/format";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { AccessRestricted } from "@/components/ui/AccessRestricted";
import { DateVerificationBadges } from "@/components/ui/Badges";
import { LegalSafeguardNotice } from "@/components/ui/LegalSafeguardBanner";
import type {
  DateConfirmation,
  DateSource,
  HearingStatus,
} from "@/types/nyaya";

export default function LawyerCaseHearingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { state, activeUser, isCaseLawyer, recordHearing } = useNyaya();

  const caseItem = state.cases.find((c) => c.id === id);

  const [hearingDate, setHearingDate] = useState(
    caseItem?.nextHearingDate || "2026-12-20"
  );
  const [courtName, setCourtName] = useState(caseItem?.courtName || "");
  const [caseReference, setCaseReference] = useState(
    caseItem?.caseReference || ""
  );
  const [hearingStatus, setHearingStatus] =
    useState<HearingStatus>("scheduled");
  const [adjournmentReason, setAdjournmentReason] = useState("");
  const [nextHearingDate, setNextHearingDate] = useState("");
  const [outcome, setOutcome] = useState("");
  const [nextActionRequired, setNextActionRequired] = useState("");
  const [dateConfirmation, setDateConfirmation] =
    useState<DateConfirmation>("confirmed");
  const [dateSource, setDateSource] = useState<DateSource>("lawyer_entered");
  const [supportingAttachmentId, setSupportingAttachmentId] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  if (!caseItem || !isCaseLawyer(id, activeUser.id)) {
    return <AccessRestricted backHref="/lawyer/cases" />;
  }

  const isClosed = caseItem.connectionStatus === "closed";
  const caseDocs = state.attachments.filter(
    (a) => a.caseId === id && !a.deletedAt
  );
  const hearings = state.hearings
    .filter((h) => h.caseId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) return;
    recordHearing(id, {
      courtName: courtName || caseItem.courtName,
      caseReference: caseReference || caseItem.caseReference,
      hearingDate,
      hearingStatus,
      adjournmentReason:
        hearingStatus === "adjourned" ? adjournmentReason : undefined,
      nextHearingDate:
        hearingStatus === "scheduled" ? hearingDate : nextHearingDate,
      outcome,
      nextActionRequired,
      dateConfirmation,
      dateSource,
      supportingAttachmentId: supportingAttachmentId || null,
    });
    setSavedNotice(
      hearingStatus === "adjourned"
        ? "Adjournment recorded. Citizen dashboard updated and client notified."
        : "Hearing record saved. Client dashboard updated automatically."
    );
    setAdjournmentReason("");
    setOutcome("");
    setNextActionRequired("");
  };

  return (
    <div className="space-y-6 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="lawyer" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Record Hearing Form */}
        <div className="lg:col-span-6 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
          <div>
            <h2 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
              Record hearing or adjournment
            </h2>
            <p className="text-[13px] text-[#435166] mt-1">
              Updates sync automatically to the client dashboard, timeline, and
              notification ledger.
            </p>
          </div>

          {savedNotice && (
            <div className="rounded-xl border border-[#1E6B47]/25 bg-[#ECF5F0] px-4 py-3 text-[13px] text-[#1E6B47] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              {savedNotice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  Hearing date
                </label>
                <input
                  required
                  disabled={isClosed}
                  type="date"
                  value={hearingDate}
                  onChange={(e) => setHearingDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  Case reference
                </label>
                <input
                  required
                  disabled={isClosed}
                  value={caseReference}
                  onChange={(e) => setCaseReference(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px] font-mono-meta"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Court or tribunal name
              </label>
              <input
                required
                disabled={isClosed}
                value={courtName}
                onChange={(e) => setCourtName(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1.5">
                Hearing status
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "scheduled", label: "Scheduled" },
                    { id: "completed", label: "Completed" },
                    { id: "adjourned", label: "Adjourned" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    disabled={isClosed}
                    onClick={() => setHearingStatus(st.id)}
                    className={`h-9 rounded-lg border text-[13px] font-medium cursor-pointer transition-colors ${
                      hearingStatus === st.id
                        ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                        : "bg-[#FAF8F4] text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {hearingStatus === "adjourned" && (
              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  Adjournment reason
                </label>
                <input
                  required
                  disabled={isClosed}
                  value={adjournmentReason}
                  onChange={(e) => setAdjournmentReason(e.target.value)}
                  placeholder="e.g., Opposite counsel sought time for written version"
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
                />
              </div>
            )}

            {hearingStatus !== "scheduled" && (
              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  New / next hearing date (if available)
                </label>
                <input
                  disabled={isClosed}
                  type="date"
                  value={nextHearingDate}
                  onChange={(e) => setNextHearingDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  Date status
                </label>
                <select
                  disabled={isClosed}
                  value={dateConfirmation}
                  onChange={(e) =>
                    setDateConfirmation(e.target.value as DateConfirmation)
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
                >
                  <option value="confirmed">Confirmed date</option>
                  <option value="tentative">Tentative date</option>
                </select>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                  Date verification source
                </label>
                <select
                  disabled={isClosed}
                  value={dateSource}
                  onChange={(e) => setDateSource(e.target.value as DateSource)}
                  className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
                >
                  <option value="lawyer_entered">Entered by counsel</option>
                  <option value="court_order_supported">
                    Supported by court document
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Hearing outcome / order summary
              </label>
              <textarea
                disabled={isClosed}
                rows={2}
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                placeholder="State what transpired before the court or tribunal..."
                className="w-full p-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Next action required
              </label>
              <input
                disabled={isClosed}
                value={nextActionRequired}
                onChange={(e) => setNextActionRequired(e.target.value)}
                placeholder="e.g., Prepare evidence affidavit 5 days prior"
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Supporting court order attachment (optional)
              </label>
              <select
                disabled={isClosed}
                value={supportingAttachmentId}
                onChange={(e) => setSupportingAttachmentId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              >
                <option value="">None attached</option>
                {caseDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fileName} ({d.category})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={isClosed}
              className="w-full h-10 rounded-lg bg-[#0F1E33] text-white text-[14px] font-medium hover:bg-[#1A2F4D] disabled:opacity-50 cursor-pointer"
            >
              Record hearing & notify client
            </button>
          </form>
        </div>

        {/* Hearing History */}
        <div className="lg:col-span-6 space-y-5">
          <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
            <div className="flex items-center justify-between border-b border-[#0F1E33]/8 pb-3">
              <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                Hearing ledger ({hearings.length})
              </h2>
              <CalendarClock className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
            </div>

            {hearings.length === 0 ? (
              <p className="text-[14px] text-[#6F7B8C] py-4">
                No hearing records entered yet.
              </p>
            ) : (
              <div className="space-y-3">
                {hearings.map((h) => {
                  const doc = caseDocs.find(
                    (d) => d.id === h.supportingAttachmentId
                  );
                  return (
                    <div
                      key={h.id}
                      className="rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-meta text-[13px] font-medium text-[#0F1E33] tabular-nums">
                          {formatDate(h.hearingDate)} ·{" "}
                          <span className="capitalize">{h.hearingStatus}</span>
                        </span>
                        <span className="font-mono-meta text-[11px] text-[#6F7B8C]">
                          Logged {formatDateTime(h.createdAt)}
                        </span>
                      </div>

                      <div className="text-[13px] text-[#435166]">
                        {h.courtName} ({h.caseReference})
                      </div>

                      <DateVerificationBadges
                        confirmation={h.dateConfirmation}
                        source={h.dateSource}
                      />

                      {h.adjournmentReason && (
                        <div className="rounded-lg bg-[#FCEDEE] border border-[#9E2A2B]/20 px-3 py-2 text-[12px] text-[#9E2A2B]">
                          Adjournment reason: {h.adjournmentReason}
                        </div>
                      )}

                      {h.outcome && (
                        <p className="text-[13px] text-[#0F1E33]">
                          <span className="font-medium">Outcome: </span>
                          {h.outcome}
                        </p>
                      )}

                      {h.nextHearingDate && (
                        <div className="text-[13px] text-[#0F1E33]">
                          <span className="font-medium">Next listing: </span>
                          <span className="tabular-nums">
                            {formatDate(h.nextHearingDate)}
                          </span>
                        </div>
                      )}

                      {h.nextActionRequired && (
                        <div className="text-[12px] text-[#435166]">
                          <span className="font-medium">Action: </span>
                          {h.nextActionRequired}
                        </div>
                      )}

                      {doc && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-[#0F1E33]/12 text-[12px] text-[#0F1E33]">
                          <FileText className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                          {doc.fileName}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <LegalSafeguardNotice compact />
        </div>
      </div>
    </div>
  );
}
