"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Flag,
  Lock,
  ShieldCheck,
  Star,
} from "lucide-react";

interface PublicReview {
  reviewId: string;
  lawyerId: string;
  overallRating: number;
  communicationRating: number;
  professionalismRating: number;
  responsivenessRating: number;
  feeTransparencyRating: number;
  reviewText: string;
  displayAuthor: string;
  isVerifiedCaseLink: boolean;
  isEdited: boolean;
  editedAt: string | null;
  createdAt: string;
  moderationStatus: string;
}

interface ReviewSummary {
  averageOverall: number | null;
  totalReviews: number;
  breakdown: {
    communication: number | null;
    professionalism: number | null;
    responsiveness: number | null;
    feeTransparency: number | null;
  };
}

interface EligibilityInfo {
  isAuthenticated: boolean;
  canRate: boolean;
  eligibleCaseLinkId: string | null;
  myExistingReview: {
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
  message: string;
}

function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[13px] text-[#15191F]">{label}</span>
      <div className="flex items-center gap-1" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-label={`${label}: ${n} out of 5 stars`}
            className="p-0.5 cursor-pointer"
          >
            <Star
              className={`w-4 h-4 ${
                n <= value
                  ? "fill-[#9A742B] text-[#9A742B]"
                  : "text-[#D4D0C7]"
              }`}
              strokeWidth={1.5}
            />
          </button>
        ))}
        <span className="font-mono-meta text-[12px] text-[#555961] ml-1.5 w-6 text-right">
          {value}/5
        </span>
      </div>
    </div>
  );
}

function RatingDisplayStars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${score} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-3.5 h-3.5 ${
            n <= Math.round(score)
              ? "fill-[#9A742B] text-[#9A742B]"
              : "text-[#D4D0C7]"
          }`}
          strokeWidth={1.5}
        />
      ))}
    </span>
  );
}

export function CaseLinkReviewForm({
  caseLinkId,
  lawyerName,
  existingReview,
  onSuccess,
  onCancel,
}: {
  caseLinkId: string;
  lawyerName?: string;
  existingReview?: EligibilityInfo["myExistingReview"];
  onSuccess: () => void;
  onCancel?: () => void;
}) {
  const [overallRating, setOverallRating] = useState(
    existingReview?.overallRating ?? 5
  );
  const [communicationRating, setCommunicationRating] = useState(
    existingReview?.communicationRating ?? 5
  );
  const [professionalismRating, setProfessionalismRating] = useState(
    existingReview?.professionalismRating ?? 5
  );
  const [responsivenessRating, setResponsivenessRating] = useState(
    existingReview?.responsivenessRating ?? 5
  );
  const [feeTransparencyRating, setFeeTransparencyRating] = useState(
    existingReview?.feeTransparencyRating ?? 5
  );
  const [reviewText, setReviewText] = useState(existingReview?.reviewText ?? "");
  const [showClientName, setShowClientName] = useState(
    existingReview?.showClientName ?? false
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedMsg, setConfirmedMsg] = useState<string | null>(null);

  const isEdit = Boolean(existingReview?.reviewId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setConfirmedMsg(null);

    try {
      const res = await fetch("/api/reviews", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isEdit
            ? {
                reviewId: existingReview!.reviewId,
                overallRating,
                communicationRating,
                professionalismRating,
                responsivenessRating,
                feeTransparencyRating,
                reviewText,
                showClientName,
              }
            : {
                caseLinkId,
                overallRating,
                communicationRating,
                professionalismRating,
                responsivenessRating,
                feeTransparencyRating,
                reviewText,
                showClientName,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save verified rating.");
        return;
      }
      setConfirmedMsg(
        isEdit
          ? "Your verified review has been updated."
          : "Thank you — your Verified Client Review is now published."
      );
      onSuccess();
    } catch {
      setError("Network error while submitting review.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {lawyerName && (
        <div className="text-[13px] text-[#555961]">
          Verified CaseLink rating for{" "}
          <span className="font-medium text-[#15191F]">{lawyerName}</span>
        </div>
      )}

      <div className="rounded-xl bg-[#FAF8F4] border border-[#E5E2DA] p-4 space-y-2.5">
        <StarPicker
          label="Overall rating"
          value={overallRating}
          onChange={setOverallRating}
        />
        <StarPicker
          label="Communication"
          value={communicationRating}
          onChange={setCommunicationRating}
        />
        <StarPicker
          label="Professionalism"
          value={professionalismRating}
          onChange={setProfessionalismRating}
        />
        <StarPicker
          label="Responsiveness"
          value={responsivenessRating}
          onChange={setResponsivenessRating}
        />
        <StarPicker
          label="Transparency regarding fees"
          value={feeTransparencyRating}
          onChange={setFeeTransparencyRating}
        />
      </div>

      <div className="space-y-1">
        <label className="text-[12px] text-[#555961]">
          Written review (optional — do not include private case details or documents)
        </label>
        <textarea
          rows={3}
          maxLength={1500}
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          placeholder="Describe communication clarity, timeliness, and fee transparency..."
          className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] text-[#15191F]"
        />
      </div>

      <label className="flex items-start gap-2.5 text-[12px] text-[#555961] cursor-pointer">
        <input
          type="checkbox"
          checked={showClientName}
          onChange={(e) => setShowClientName(e.target.checked)}
          className="mt-0.5"
        />
        <span>
          Show my display name publicly (unticked displays{" "}
          <strong className="text-[#15191F]">Verified NYAY Client</strong> to protect privacy).
        </span>
      </label>

      {error && (
        <div className="text-[12px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
          {error}
        </div>
      )}

      {confirmedMsg && (
        <div className="text-[12px] text-[#265E43] bg-[#E6F2EC] px-3 py-2 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
          {confirmedMsg}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-3.5 rounded-lg border border-[#E5E2DA] text-[13px] text-[#555961] cursor-pointer"
          >
            Close
          </button>
        )}
        <button
          type="submit"
          disabled={saving}
          className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] disabled:opacity-60 cursor-pointer"
        >
          {saving
            ? "Saving..."
            : isEdit
            ? "Update verified review"
            : "Submit verified review"}
        </button>
      </div>
    </form>
  );
}

export function LawyerReviewSection({
  lawyerId,
  lawyerName,
}: {
  lawyerId: string;
  lawyerName: string;
}) {
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [eligibility, setEligibility] = useState<EligibilityInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  // Report review state
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportStatusMsg, setReportStatusMsg] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/reviews?lawyerId=${encodeURIComponent(lawyerId)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setSummary(data.summary);
        setReviews(data.reviews ?? []);
        setEligibility(data.eligibility ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [lawyerId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?lawyerId=${encodeURIComponent(lawyerId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.ok) return;
        setSummary(data.summary);
        setReviews(data.reviews ?? []);
        setEligibility(data.eligibility ?? null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lawyerId]);

  const handleReportSubmit = async (reviewId: string) => {
    if (reportReason.trim().length < 8) return;
    const res = await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report",
        reviewId,
        reason: reportReason,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setReportingId(null);
      setReportReason("");
      setReportStatusMsg(
        "Report submitted to NYAY moderation. Reviews are only hidden if verified abusive or fraudulent."
      );
      await loadReviews();
    } else {
      setReportStatusMsg(data.error || "Sign in to report a review.");
    }
  };

  return (
    <section className="nyaya-surface rounded-xl p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5E2DA] pb-5">
        <div className="space-y-1">
          <div className="text-[12px] font-mono-meta text-[#9A742B] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            CaseLink-Verified Client Ratings
          </div>
          <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
            Verified Client Reviews
          </h2>
        </div>

        {summary && (
          <div className="flex items-baseline gap-3">
            <div className="font-editorial text-[34px] text-[#15191F] tabular-nums leading-none">
              {summary.averageOverall !== null
                ? summary.averageOverall.toFixed(1)
                : "—"}
            </div>
            <div className="text-[12px] text-[#555961]">
              <div>
                {summary.totalReviews} verified review
                {summary.totalReviews === 1 ? "" : "s"}
              </div>
              {summary.averageOverall !== null && (
                <RatingDisplayStars score={summary.averageOverall} />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Breakdown Metrics */}
      {summary && summary.totalReviews > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-[#F7F6F2] border border-[#E5E2DA] p-4 text-[12px]">
          {[
            ["Communication", summary.breakdown.communication],
            ["Professionalism", summary.breakdown.professionalism],
            ["Responsiveness", summary.breakdown.responsiveness],
            ["Fee Transparency", summary.breakdown.feeTransparency],
          ].map(([label, val]) => (
            <div key={String(label)}>
              <div className="text-[#7C8088]">{label}</div>
              <div className="font-mono-meta text-[15px] font-medium text-[#15191F] mt-0.5">
                {typeof val === "number" ? `${val.toFixed(1)} / 5` : "—"}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Eligibility & Rate Lawyer Trigger */}
      {eligibility && (
        <div className="rounded-xl border border-[#E5E2DA] bg-[#FAF8F4] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-[13px] text-[#555961]">
              <Lock className="w-4 h-4 text-[#9A742B] shrink-0 mt-0.5" strokeWidth={1.5} />
              <span>{eligibility.message}</span>
            </div>

            {eligibility.canRate && eligibility.eligibleCaseLinkId && (
              <button
                type="button"
                onClick={() => setFormOpen((v) => !v)}
                className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] shrink-0 cursor-pointer"
              >
                {formOpen
                  ? "Hide review form"
                  : eligibility.myExistingReview
                  ? "Edit Your Review"
                  : "Rate Lawyer"}
              </button>
            )}
          </div>

          {formOpen &&
            eligibility.canRate &&
            eligibility.eligibleCaseLinkId && (
              <div className="pt-3 border-t border-[#E5E2DA]">
                <CaseLinkReviewForm
                  caseLinkId={eligibility.eligibleCaseLinkId}
                  lawyerName={lawyerName}
                  existingReview={eligibility.myExistingReview}
                  onSuccess={() => {
                    void loadReviews();
                  }}
                  onCancel={() => setFormOpen(false)}
                />
              </div>
            )}
        </div>
      )}

      {reportStatusMsg && (
        <div className="rounded-lg bg-[#FAF8F4] border border-[#E5E2DA] px-3.5 py-2.5 text-[12px] text-[#15191F]">
          {reportStatusMsg}
        </div>
      )}

      {/* Individual Reviews */}
      {loading ? (
        <div className="text-[13px] text-[#7C8088]">
          Loading verified client reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="py-4 text-[13px] text-[#7C8088]">
          No verified client reviews yet. Only clients who have an established
          CaseLink with {lawyerName} can leave a rating.
        </div>
      ) : (
        <div className="divide-y divide-[#E5E2DA]">
          {reviews.map((rev) => (
            <article key={rev.reviewId} className="py-5 space-y-2.5 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="px-2 py-0.5 rounded bg-[#EEF5F1] text-[#2D6A4F] font-medium">
                    Verified Client Review
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F5EEDC] text-[#7D5C1E] font-mono-meta text-[11px]">
                    Verified CaseLink
                  </span>
                  <span className="font-medium text-[#15191F]">
                    {rev.displayAuthor}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[12px] text-[#7C8088]">
                  <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                  {rev.isEdited && rev.editedAt && (
                    <span className="font-mono-meta text-[11px] text-[#9A742B]">
                      · Edited {new Date(rev.editedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#555961]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#15191F]">
                  <RatingDisplayStars score={rev.overallRating} />
                  {rev.overallRating}/5
                </span>
                <span>Communication: {rev.communicationRating}/5</span>
                <span>Professionalism: {rev.professionalismRating}/5</span>
                <span>Responsiveness: {rev.responsivenessRating}/5</span>
                <span>Fee Transparency: {rev.feeTransparencyRating}/5</span>
              </div>

              {rev.reviewText && (
                <p className="text-[14px] text-[#15191F] leading-relaxed">
                  {rev.reviewText}
                </p>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setReportingId(
                      reportingId === rev.reviewId ? null : rev.reviewId
                    )
                  }
                  className="text-[11px] text-[#7C8088] hover:text-[#9E2A2B] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flag className="w-3 h-3" strokeWidth={1.5} />
                  Report inappropriate or fraudulent review
                </button>
              </div>

              {reportingId === rev.reviewId && (
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <input
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Reason for reporting (min 8 chars)..."
                    className="flex-1 h-8 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleReportSubmit(rev.reviewId)}
                    className="h-8 px-3 rounded-lg bg-[#9E2A2B] text-white text-[12px] font-medium cursor-pointer"
                  >
                    Submit report
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
