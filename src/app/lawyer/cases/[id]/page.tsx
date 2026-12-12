"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckSquare, Lock, Plus, Square, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate, formatDateTime } from "@/lib/format";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { CaseAiSummaryCard } from "@/components/caselink/CaseAiSummaryCard";
import { CaseTimelineView } from "@/components/caselink/CaseTimelineView";
import { AccessRestricted } from "@/components/ui/AccessRestricted";
import { DateVerificationBadges } from "@/components/ui/Badges";
import { LegalSafeguardNotice } from "@/components/ui/LegalSafeguardBanner";
import type { CaseStatus } from "@/types/nyaya";

const CASE_STATUSES: CaseStatus[] = [
  "Onboarding",
  "Active",
  "Awaiting Hearing",
  "Adjourned",
  "Evidence & Filings",
  "Reserved for Order",
  "Resolved",
];

export default function LawyerCaseDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    state,
    activeUser,
    isCaseLawyer,
    updateCaseStatus,
    addLawyerNote,
    addReminder,
    toggleReminder,
    closeConnection,
    syncCaseFromServer,
    dockerDbReady,
  } = useNyaya();

  useEffect(() => {
    if (dockerDbReady) {
      void syncCaseFromServer(id);
    }
  }, [id, dockerDbReady, syncCaseFromServer]);

  const [newStatus, setNewStatus] = useState<CaseStatus | "">("");
  const [statusNote, setStatusNote] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [remTitle, setRemTitle] = useState("");
  const [remDate, setRemDate] = useState("");
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeReason, setCloseReason] = useState("");

  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !isCaseLawyer(id, activeUser.id)) {
    return (
      <AccessRestricted
        backHref="/lawyer/cases"
        backLabel="Return to Advocate CaseLink"
        reason="Access restricted to the authorised counsel on this CaseLink matter."
      />
    );
  }

  const isClosed = caseItem.connectionStatus === "closed";
  const originalRequest = state.requests.find(
    (r) => r.id === caseItem.requestId
  );
  const notes = state.notes.filter((n) => n.caseId === id);
  const reminders = state.reminders.filter((r) => r.caseId === id);
  const pendingSubmissions = state.updates.filter(
    (u) =>
      u.caseId === id &&
      u.updateType === "client_submission" &&
      u.reviewStatus === "submitted"
  );
  const timelineEvents = state.timeline.filter((t) => t.caseId === id);

  const handleStatusSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStatus || isClosed) return;
    updateCaseStatus(id, newStatus, statusNote.trim() || undefined);
    setStatusNote("");
  };

  const handleNoteAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    addLawyerNote(id, noteInput);
    setNoteInput("");
  };

  const handleReminderAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remDate) return;
    addReminder(id, remTitle, remDate);
    setRemTitle("");
    setRemDate("");
  };

  const handleClose = (e: React.FormEvent) => {
    e.preventDefault();
    closeConnection(id, closeReason);
    setCloseModalOpen(false);
  };

  return (
    <div className="space-y-8 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="lawyer" />

      {/* Hearing Folio + Status Control */}
      <section className="nyaya-surface rounded-xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] text-[#7C8088]">
              Next hearing date
            </span>
            <Link
              href={`/lawyer/cases/${id}/hearings`}
              className="text-[13px] font-medium text-[#15191F] hover:text-[#9A742B] inline-flex items-center gap-1"
            >
              Manage hearings
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="font-editorial text-[36px] leading-none text-[#15191F] tabular-nums">
            {formatDate(caseItem.nextHearingDate)}
          </div>
          <div className="text-[14px] text-[#555961]">{caseItem.courtName}</div>
          {caseItem.nextHearingDate && (
            <DateVerificationBadges
              confirmation={caseItem.nextHearingConfirmation}
              source={caseItem.nextHearingSource}
            />
          )}

          {originalRequest && (
            <div className="pt-3 border-t border-[#E5E2DA] text-[13px] space-y-1">
              <div className="text-[12px] text-[#9A742B]">
                Authorised client facts
              </div>
              <p className="text-[#15191F]">
                {originalRequest.privateFacts ||
                  originalRequest.anonymisedSummary}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-[#E5E2DA] lg:pl-6 space-y-4">
          <div className="text-[14px] font-medium text-[#15191F]">
            Update case status
          </div>
          <form onSubmit={handleStatusSave} className="space-y-2.5">
            <select
              disabled={isClosed}
              value={newStatus || caseItem.caseStatus}
              onChange={(e) => setNewStatus(e.target.value as CaseStatus)}
              className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            >
              {CASE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <input
              disabled={isClosed}
              value={statusNote}
              onChange={(e) => setStatusNote(e.target.value)}
              placeholder="Optional stage note"
              className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
            <button
              type="submit"
              disabled={isClosed || !newStatus}
              className="w-full h-9 rounded-md bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] disabled:opacity-50 cursor-pointer"
            >
              Save status
            </button>
          </form>

          {pendingSubmissions.length > 0 && (
            <Link
              href={`/lawyer/cases/${id}/updates`}
              className="block border-l-2 border-[#9A742B] pl-3 py-1 text-[13px] text-[#15191F] hover:text-[#9A742B]"
            >
              {pendingSubmissions.length} client update
              {pendingSubmissions.length > 1 ? "s" : ""} awaiting review →
            </Link>
          )}
        </div>
      </section>

      {/* Reminders & Private Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F]">
              Reminders
            </h2>
            <span className="font-mono-meta text-[12px] text-[#7C8088]">
              {reminders.filter((r) => !r.completed).length} open
            </span>
          </div>

          {!isClosed && (
            <form onSubmit={handleReminderAdd} className="flex gap-2">
              <input
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Add reminder..."
                className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
              />
              <input
                required
                type="date"
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
                className="h-9 px-2.5 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-md bg-[#14243A] text-white text-[13px] inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </form>
          )}

          <div className="divide-y divide-[#E5E2DA]">
            {reminders.length === 0 ? (
              <p className="py-3 text-[13px] text-[#7C8088]">No reminders.</p>
            ) : (
              reminders.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => toggleReminder(r.id)}
                  className="w-full text-left py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-[13px]">
                    {r.completed ? (
                      <CheckSquare
                        className="w-4 h-4 text-[#2D6A4F]"
                        strokeWidth={1.5}
                      />
                    ) : (
                      <Square
                        className="w-4 h-4 text-[#7C8088]"
                        strokeWidth={1.5}
                      />
                    )}
                    <span
                      className={
                        r.completed
                          ? "line-through text-[#7C8088]"
                          : "text-[#15191F]"
                      }
                    >
                      {r.title}
                    </span>
                  </span>
                  <span className="font-mono-meta text-[12px] text-[#7C8088] tabular-nums">
                    {formatDate(r.dueDate)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F]">
              Private counsel notes
            </h2>
            <span className="text-[12px] text-[#7C8088]">Counsel-only</span>
          </div>

          {!isClosed && (
            <form onSubmit={handleNoteAdd} className="space-y-2">
              <textarea
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Private litigation or statutory note..."
                className="w-full p-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[12px] font-medium cursor-pointer"
              >
                Save note
              </button>
            </form>
          )}

          <div className="divide-y divide-[#E5E2DA]">
            {notes.length === 0 ? (
              <p className="py-3 text-[13px] text-[#7C8088]">No notes yet.</p>
            ) : (
              notes.map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <p className="text-[13px] text-[#15191F] leading-relaxed">
                    {n.content}
                  </p>
                  <div className="font-mono-meta text-[11px] text-[#7C8088]">
                    {formatDateTime(n.createdAt)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <CaseAiSummaryCard caseId={id} />

      <CaseTimelineView
        caseId={id}
        events={timelineEvents}
        isClosed={isClosed}
      />

      <div className="space-y-4">
        <LegalSafeguardNotice />
        {!isClosed && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCloseModalOpen(true)}
              className="text-[13px] text-[#7C8088] hover:text-[#9E2A2B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              Close / archive connection
            </button>
          </div>
        )}
      </div>

      {closeModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleClose}
            className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                Close CaseLink connection
              </h2>
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <textarea
              required
              rows={3}
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="Reason for concluding engagement..."
              className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCloseModalOpen(false)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-9 px-3.5 rounded-md bg-[#9E2A2B] text-white text-[13px] font-medium cursor-pointer"
              >
                Archive workspace
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
