"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FileText, Lock, Star, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { daysUntil, formatDate, formatDateTime } from "@/lib/format";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { CaseAiSummaryCard } from "@/components/caselink/CaseAiSummaryCard";
import { CaseTimelineView } from "@/components/caselink/CaseTimelineView";
import { CaseLinkReviewForm } from "@/components/reviews/LawyerReviewSection";
import { AccessRestricted } from "@/components/ui/AccessRestricted";
import { DateVerificationBadges, PriorityBadge } from "@/components/ui/Badges";
import { LegalSafeguardNotice } from "@/components/ui/LegalSafeguardBanner";

export default function CitizenCaseDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    state,
    activeUser,
    canAccessCase,
    getProfile,
    closeConnection,
    syncCaseFromServer,
    dockerDbReady,
  } = useNyaya();

  useEffect(() => {
    if (dockerDbReady) {
      void syncCaseFromServer(id);
    }
  }, [id, dockerDbReady, syncCaseFromServer]);

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [closeReason, setCloseReason] = useState("");
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [reviewState, setReviewState] = useState<{
    eligible: boolean;
    existingReview: {
      reviewId: string;
      caseLinkId: string;
      overallRating: number;
      communicationRating: number;
      professionalismRating: number;
      responsivenessRating: number;
      feeTransparencyRating: number;
      reviewText: string;
      showClientName: boolean;
      isEdited: boolean;
    } | null;
  }>({ eligible: false, existingReview: null });

  const refreshCaseReview = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/reviews?caseLinkId=${encodeURIComponent(id)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setReviewState({
          eligible: Boolean(data.eligible),
          existingReview: data.existingReview ?? null,
        });
      }
    } catch {
      // ignore offline error
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?caseLinkId=${encodeURIComponent(id)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.ok) return;
        setReviewState({
          eligible: Boolean(data.eligible),
          existingReview: data.existingReview ?? null,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id]);

  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !canAccessCase(id, activeUser.id)) {
    return (
      <AccessRestricted
        backHref="/cases"
        backLabel="Return to CaseLink"
        reason="This CaseLink matter is restricted to authorised participants with explicit client consent."
      />
    );
  }

  const lawyer = getProfile(caseItem.lawyerId);
  const originalRequest = state.requests.find(
    (r) => r.id === caseItem.requestId
  );

  const hearings = state.hearings
    .filter((h) => h.caseId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const latestAdjourned = hearings.find((h) => h.hearingStatus === "adjourned");

  const updates = state.updates
    .filter((u) => u.caseId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const pendingRequestsFromLawyer = updates.filter(
    (u) =>
      (u.updateType === "document_request" ||
        u.updateType === "instruction" ||
        u.reviewStatus === "clarification_requested") &&
      u.reviewStatus !== "archived"
  );

  const documents = state.attachments.filter(
    (a) => a.caseId === id && !a.deletedAt
  );

  const timelineEvents = state.timeline.filter((t) => t.caseId === id);
  const daysLeft = daysUntil(caseItem.nextHearingDate);

  const handleClose = (e: React.FormEvent) => {
    e.preventDefault();
    closeConnection(id, closeReason);
    setCloseModalOpen(false);
  };

  return (
    <div className="space-y-8 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="citizen" />

      {/* Adjournment Notification */}
      {latestAdjourned && (
        <div className="rounded-xl border border-[#9E2A2B]/25 bg-[#FBF0F0] p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-[14px] font-medium text-[#9E2A2B]">
              <AlertTriangle className="w-4 h-4" strokeWidth={1.6} />
              Hearing adjournment notice
            </div>
            <span className="font-mono-meta text-[12px] text-[#9E2A2B]">
              {formatDateTime(latestAdjourned.createdAt)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px] pt-1">
            <div>
              <div className="text-[12px] text-[#7C8088]">Previous date</div>
              <div className="font-medium text-[#15191F] tabular-nums">
                {formatDate(
                  latestAdjourned.previousHearingDate ??
                    latestAdjourned.hearingDate
                )}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[#7C8088]">New date</div>
              <div className="font-medium text-[#15191F] tabular-nums">
                {latestAdjourned.nextHearingDate
                  ? `${formatDate(latestAdjourned.nextHearingDate)} (${latestAdjourned.dateConfirmation})`
                  : "Pending court confirmation"}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[#7C8088]">Reason</div>
              <div className="font-medium text-[#15191F]">
                {latestAdjourned.adjournmentReason || "Not specified"}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Prominent Next Hearing Folio */}
      <section className="nyaya-surface rounded-xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-3 text-[13px] text-[#7C8088]">
            <span>Next hearing date</span>
            {daysLeft !== null && daysLeft >= 0 && (
              <span className="font-mono-meta text-[12px] text-[#9A742B] tabular-nums">
                · {daysLeft === 0 ? "Today" : `In ${daysLeft} days`}
              </span>
            )}
          </div>

          <div className="font-editorial text-[38px] sm:text-[44px] leading-none text-[#15191F] tabular-nums">
            {formatDate(caseItem.nextHearingDate)}
          </div>

          <div className="text-[14px] text-[#555961]">{caseItem.courtName}</div>

          {caseItem.nextHearingDate ? (
            <DateVerificationBadges
              confirmation={caseItem.nextHearingConfirmation}
              source={caseItem.nextHearingSource}
            />
          ) : (
            <p className="text-[13px] text-[#7C8088]">
              Counsel has not entered a listing date yet.
            </p>
          )}

          {hearings[0]?.nextActionRequired && (
            <p className="text-[13px] text-[#555961] pt-2 border-t border-[#E5E2DA]">
              <span className="font-medium text-[#15191F]">Next action: </span>
              {hearings[0].nextActionRequired}
            </p>
          )}
        </div>

        <div className="lg:col-span-5 lg:border-l lg:border-[#E5E2DA] lg:pl-6 space-y-4">
          <div>
            <div className="text-[12px] text-[#7C8088]">Assigned counsel</div>
            <div className="text-[16px] font-medium text-[#15191F] mt-0.5">
              {lawyer?.fullName}
            </div>
            <div className="font-mono-meta text-[12px] text-[#7C8088]">
              {lawyer?.barCouncilId} · {lawyer?.city}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Link
              href={`/cases/${id}/updates`}
              className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center hover:bg-[#1E3352] transition-colors"
            >
              Share an Update
            </Link>
            <Link
              href={`/cases/${id}/messages`}
              className="h-9 px-4 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[#15191F] text-[13px] font-medium inline-flex items-center transition-colors"
            >
              Message Counsel
            </Link>
            {reviewState.eligible && (
              <button
                type="button"
                onClick={() => setRateModalOpen(true)}
                className="h-9 px-4 rounded-md border border-[#9A742B]/40 bg-[#FAF6EC] hover:bg-[#F5EEDC] text-[#7D5C1E] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 fill-[#9A742B] text-[#9A742B]" strokeWidth={1.5} />
                {reviewState.existingReview ? "Edit Verified Review" : "Rate Lawyer"}
              </button>
            )}
          </div>
          {lawyer && (
            <Link
              href={`/lawyer/${lawyer.id}`}
              className="inline-block text-[12px] text-[#7C8088] hover:text-[#15191F] underline underline-offset-4"
            >
              View counsel public profile &amp; verified reviews
            </Link>
          )}
        </div>
      </section>

      {/* Two-Column Ruled Lists: Pending Requests & Shared Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F]">
              Requests & updates
            </h2>
            <Link
              href={`/cases/${id}/updates`}
              className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
            >
              Open all
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {pendingRequestsFromLawyer.length === 0 && updates.length === 0 ? (
            <p className="py-3 text-[13px] text-[#7C8088]">
              No pending instructions or document requests.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E2DA]">
              {(pendingRequestsFromLawyer.length > 0
                ? pendingRequestsFromLawyer
                : updates
              )
                .slice(0, 4)
                .map((u) => (
                  <div key={u.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-[#9A742B] capitalize">
                        {u.updateType.replace(/_/g, " ")}
                      </span>
                      <PriorityBadge priority={u.priority} />
                    </div>
                    <div className="text-[14px] font-medium text-[#15191F]">
                      {u.title}
                    </div>
                    <p className="text-[13px] text-[#555961] line-clamp-2">
                      {u.content}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F]">
              Shared documents ({documents.length})
            </h2>
            <Link
              href={`/cases/${id}/documents`}
              className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
            >
              Repository
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          {documents.length === 0 ? (
            <p className="py-3 text-[13px] text-[#7C8088]">
              No documents uploaded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E2DA]">
              {documents.slice(0, 4).map((d) => (
                <div
                  key={d.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText
                      className="w-4 h-4 text-[#7C8088] shrink-0"
                      strokeWidth={1.5}
                    />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-[#15191F] truncate">
                        {d.fileName}
                      </div>
                      <div className="text-[12px] text-[#7C8088]">
                        {d.category}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-meta text-[12px] text-[#7C8088] shrink-0">
                    {formatDate(d.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {originalRequest && (
            <div className="pt-3 border-t border-[#E5E2DA] space-y-1 text-[13px]">
              <div className="text-[12px] text-[#7C8088]">
                Original request ({originalRequest.id})
              </div>
              <div className="font-medium text-[#15191F]">
                {originalRequest.title}
              </div>
              <p className="text-[#555961]">
                {originalRequest.anonymisedSummary}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* AI Case Update Summarisation */}
      <CaseAiSummaryCard caseId={id} />

      {/* Unified Chronological Timeline */}
      <CaseTimelineView
        caseId={id}
        events={timelineEvents}
        isClosed={caseItem.connectionStatus === "closed"}
      />

      {/* Footer Safeguard & Archive Control */}
      <div className="space-y-4">
        <LegalSafeguardNotice />
        {caseItem.connectionStatus !== "closed" && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCloseModalOpen(true)}
              className="text-[13px] text-[#7C8088] hover:text-[#9E2A2B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              End / archive CaseLink connection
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
            <p className="text-[13px] text-[#555961]">
              Records remain preserved in read-only archive for legal retention.
            </p>
            <textarea
              required
              rows={3}
              value={closeReason}
              onChange={(e) => setCloseReason(e.target.value)}
              placeholder="Reason for closing connection..."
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

      {rateModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between border-b border-[#E5E2DA] pb-3">
              <div>
                <div className="text-[11px] font-mono-meta text-[#9A742B]">
                  Verified CaseLink Feedback · {caseItem.caseReference}
                </div>
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  {reviewState.existingReview
                    ? "Edit Your Verified Client Review"
                    : "Rate Assigned Advocate"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setRateModalOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <CaseLinkReviewForm
              caseLinkId={id}
              lawyerName={lawyer?.fullName}
              existingReview={reviewState.existingReview}
              onSuccess={() => {
                void refreshCaseReview();
              }}
              onCancel={() => setRateModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
