"use client";

import React, { useState } from "react";
import { Check, Eye, FileText, ShieldCheck, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { VerificationSubmission } from "@/types/nyaya";

export default function AdminDashboardPage() {
  const { state, reviewVerificationSubmission } = useNyaya();

  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [inspecting, setInspecting] = useState<VerificationSubmission | null>(
    null
  );
  const [matchedAadhaarCheck, setMatchedAadhaarCheck] = useState(false);
  const [matchedBarCheck, setMatchedBarCheck] = useState(false);
  const [adminNote, setAdminNote] = useState("");
  const [inspectError, setInspectError] = useState<string | null>(null);

  const submissions = state.verificationSubmissions.filter((s) =>
    statusFilter === "all" ? true : s.status === statusFilter
  );

  const pendingCount = state.verificationSubmissions.filter(
    (s) => s.status === "pending"
  ).length;

  const openInspector = (sub: VerificationSubmission) => {
    setInspecting(sub);
    setMatchedAadhaarCheck(false);
    setMatchedBarCheck(false);
    setAdminNote("");
    setInspectError(null);
  };

  const handleDecision = (decision: "approved" | "rejected") => {
    if (!inspecting) return;
    if (decision === "approved") {
      if (!matchedAadhaarCheck) {
        setInspectError(
          "Confirm that the entered name and Aadhaar ending match the uploaded Aadhaar card copy."
        );
        return;
      }
      if (inspecting.role === "lawyer" && !matchedBarCheck) {
        setInspectError(
          "Confirm that the Bar Council Certificate matches the entered enrolment details."
        );
        return;
      }
    }
    reviewVerificationSubmission(inspecting.id, decision, adminNote);
    setInspecting(null);
  };

  return (
    <div className="space-y-8 nyaya-enter">
      <div className="border-b border-[#E5E2DA] pb-6 space-y-1.5">
        <div className="text-[12px] text-[#9A742B] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
          Admin Governance & Document Inspection
        </div>
        <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
          Aadhaar & Bar verification queue
        </h1>
        <p className="text-[14px] text-[#555961]">
          Inspect uploaded Aadhaar copies and Bar Council certificates side by
          side with entered applicant details before verifying accounts.
        </p>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
        {[
          { label: "Registered accounts", value: state.profiles.length },
          { label: "Pending inspection", value: pendingCount },
          { label: "CaseLink workspaces", value: state.cases.length },
          { label: "Forum posts", value: state.forumPosts.length },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[12px] text-[#7C8088]">{s.label}</div>
            <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Verification Queue */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DA] pb-3">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Verification submissions ({submissions.length})
          </h2>

          <div className="flex items-center gap-4 text-[13px]">
            {(["all", "pending", "approved", "rejected"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`capitalize cursor-pointer ${
                  statusFilter === st
                    ? "text-[#15191F] font-medium"
                    : "text-[#7C8088] hover:text-[#15191F]"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {submissions.length === 0 ? (
          <p className="py-6 text-[14px] text-[#7C8088]">
            No verification submissions in this filter.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA] border-b border-[#E5E2DA]">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-[15px] font-medium text-[#15191F]">
                      {sub.role === "lawyer"
                        ? `Adv. ${sub.enteredAadhaarName}`
                        : sub.enteredAadhaarName}
                    </span>
                    <span className="text-[11px] font-mono-meta px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                      {sub.role === "lawyer" ? "Advocate" : "Member"}
                    </span>
                    <span
                      className={`text-[12px] font-medium capitalize ${
                        sub.status === "approved"
                          ? "text-[#2D6A4F]"
                          : sub.status === "rejected"
                          ? "text-[#9E2A2B]"
                          : "text-[#8F530B]"
                      }`}
                    >
                      · {sub.status}
                    </span>
                  </div>

                  <div className="text-[13px] text-[#555961]">
                    Aadhaar ending{" "}
                    <span className="font-mono-meta">
                      XXXX {sub.enteredAadhaarLast4}
                    </span>{" "}
                    · {sub.city}
                    {sub.barCouncilId && (
                      <>
                        {" "}
                        · {sub.stateBarCouncil} (
                        <span className="font-mono-meta">
                          {sub.barCouncilId}
                        </span>
                        )
                      </>
                    )}
                  </div>

                  <div className="text-[11px] font-mono-meta text-[#7C8088]">
                    Submitted {formatDateTime(sub.submittedAt)} · Aadhaar:{" "}
                    {sub.aadhaarDocument.fileName}
                    {sub.barCertificateDocument
                      ? ` · Bar Cert: ${sub.barCertificateDocument.fileName}`
                      : ""}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openInspector(sub)}
                    className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Inspect & match
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Audit Logs */}
      <section className="space-y-3">
        <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
          Administrative audit log
        </h2>
        <div className="divide-y divide-[#E5E2DA]">
          {state.adminAuditLogs.map((log) => (
            <div
              key={log.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
            >
              <span className="text-[#15191F]">{log.action}</span>
              <span className="font-mono-meta text-[11px] text-[#7C8088] shrink-0">
                {formatDateTime(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Side-by-Side Document Inspector Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E2DA] flex items-center justify-between gap-4">
              <div>
                <div className="text-[12px] text-[#9A742B] font-medium">
                  Admin Verification Inspector ·{" "}
                  {inspecting.role === "lawyer" ? "Advocate" : "Member"}
                </div>
                <div className="font-editorial text-[22px] text-[#15191F]">
                  {inspecting.enteredAadhaarName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="p-1.5 rounded-md text-[#7C8088] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Entered Details */}
              <div className="lg:col-span-5 space-y-4">
                <div className="text-[13px] font-medium text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Entered applicant details
                </div>

                <dl className="space-y-3 text-[13px]">
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      Entered Aadhaar name
                    </dt>
                    <dd className="font-medium text-[#15191F]">
                      {inspecting.enteredAadhaarName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      Aadhaar last 4 digits
                    </dt>
                    <dd className="font-mono-meta text-[#15191F]">
                      XXXX XXXX {inspecting.enteredAadhaarLast4}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      City & jurisdiction
                    </dt>
                    <dd className="text-[#15191F]">{inspecting.city}</dd>
                  </div>

                  {inspecting.role === "lawyer" && (
                    <>
                      <div>
                        <dt className="text-[11px] text-[#7C8088]">
                          State Bar Council
                        </dt>
                        <dd className="text-[#15191F]">
                          {inspecting.stateBarCouncil}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#7C8088]">
                          Bar enrolment number
                        </dt>
                        <dd className="font-mono-meta text-[#15191F]">
                          {inspecting.barCouncilId}
                        </dd>
                      </div>
                      {inspecting.enrollmentDate && (
                        <div>
                          <dt className="text-[11px] text-[#7C8088]">
                            Enrolment date
                          </dt>
                          <dd className="font-mono-meta text-[#15191F]">
                            {inspecting.enrollmentDate}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>

                {/* Admin Match Checkboxes */}
                <div className="pt-3 border-t border-[#E5E2DA] space-y-2.5">
                  <label className="flex items-start gap-2 text-[13px] text-[#15191F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={matchedAadhaarCheck}
                      onChange={(e) => {
                        setMatchedAadhaarCheck(e.target.checked);
                        setInspectError(null);
                      }}
                      className="mt-1 accent-[#14243A]"
                    />
                    <span>
                      Entered name & last 4 digits match the uploaded Aadhaar
                      card copy
                    </span>
                  </label>

                  {inspecting.role === "lawyer" && (
                    <label className="flex items-start gap-2 text-[13px] text-[#15191F] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={matchedBarCheck}
                        onChange={(e) => {
                          setMatchedBarCheck(e.target.checked);
                          setInspectError(null);
                        }}
                        className="mt-1 accent-[#14243A]"
                      />
                      <span>
                        Bar Council certificate matches State Bar Council &
                        enrolment number
                      </span>
                    </label>
                  )}
                </div>

                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Verification / rejection note
                  </label>
                  <input
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Optional inspection remark..."
                    className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>

                {inspectError && (
                  <div className="border-l-2 border-[#9E2A2B] pl-3 text-[12px] text-[#9E2A2B]">
                    {inspectError}
                  </div>
                )}
              </div>

              {/* Right: Uploaded Document Previews */}
              <div className="lg:col-span-7 space-y-4">
                <div className="text-[13px] font-medium text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Uploaded documents for inspection
                </div>

                {/* Aadhaar Card Copy */}
                <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#15191F] inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Aadhaar Card Copy · {inspecting.aadhaarDocument.fileName}
                    </span>
                    <span className="font-mono-meta text-[#7C8088]">
                      {formatBytes(inspecting.aadhaarDocument.sizeBytes)}
                    </span>
                  </div>

                  {inspecting.aadhaarDocument.dataUrl &&
                  inspecting.aadhaarDocument.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={inspecting.aadhaarDocument.dataUrl}
                      alt="Uploaded Aadhaar card copy"
                      className="max-h-56 rounded border border-[#E5E2DA] bg-white"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono-meta text-[12px] bg-white p-3 rounded border border-[#E5E2DA] text-[#15191F]">
                      {inspecting.aadhaarDocument.previewText ||
                        "Uploaded Aadhaar PDF attached."}
                    </pre>
                  )}
                </div>

                {/* Bar Council Certificate (Advocates) */}
                {inspecting.barCertificateDocument && (
                  <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#15191F] inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Bar Certificate ·{" "}
                        {inspecting.barCertificateDocument.fileName}
                      </span>
                      <span className="font-mono-meta text-[#7C8088]">
                        {formatBytes(
                          inspecting.barCertificateDocument.sizeBytes
                        )}
                      </span>
                    </div>

                    {inspecting.barCertificateDocument.dataUrl &&
                    inspecting.barCertificateDocument.mimeType.startsWith(
                      "image/"
                    ) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={inspecting.barCertificateDocument.dataUrl}
                        alt="Uploaded Bar Council certificate"
                        className="max-h-56 rounded border border-[#E5E2DA] bg-white"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-mono-meta text-[12px] bg-white p-3 rounded border border-[#E5E2DA] text-[#15191F]">
                        {inspecting.barCertificateDocument.previewText ||
                          "Uploaded Bar Certificate PDF attached."}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E5E2DA] bg-[#F7F6F2] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDecision("rejected")}
                className="h-9 px-4 rounded-md border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleDecision("approved")}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                Approve & verify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
