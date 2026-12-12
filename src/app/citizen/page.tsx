"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Plus, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";
import { formatDate } from "@/lib/format";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";
import type { RequestUrgency } from "@/types/nyaya";

export default function CitizenHubPage() {
  const router = useRouter();
  const {
    state,
    activeUser,
    switchActiveUser,
    createLegalRequest,
    acceptLawyerInterest,
    declineLawyerInterest,
    getProfile,
  } = useNyaya();

  const [newReqOpen, setNewReqOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Consumer Protection");
  const [jurisdictionCity, setJurisdictionCity] = useState("New Delhi");
  const [courtForum, setCourtForum] = useState("");
  const [anonymisedSummary, setAnonymisedSummary] = useState("");
  const [privateFacts, setPrivateFacts] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency>("standard");

  const [consentTarget, setConsentTarget] = useState<{
    requestId: string;
    lawyerId: string;
  } | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const citizenId =
    activeUser.role === "citizen" ? activeUser.id : DEMO_USERS.citizen;

  const myRequests = state.requests.filter((r) => r.citizenId === citizenId);
  const openRequests = myRequests.filter((r) => r.status === "open");

  const interestsByRequest = (reqId: string) =>
    state.interests.filter(
      (i) =>
        i.requestId === reqId &&
        i.decision === "interested" &&
        i.citizenDecision === "pending"
    );

  const openWithoutInterest = openRequests.filter(
    (r) => interestsByRequest(r.id).length === 0
  );
  const openWithInterest = openRequests.filter(
    (r) => interestsByRequest(r.id).length > 0
  );

  const activeWorkspaces = state.cases.filter(
    (c) => c.citizenId === citizenId && c.connectionStatus !== "closed"
  );
  const closedWorkspaces = state.cases.filter(
    (c) => c.citizenId === citizenId && c.connectionStatus === "closed"
  );

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !anonymisedSummary.trim()) return;
    if (activeUser.role !== "citizen") {
      switchActiveUser(DEMO_USERS.citizen);
    }
    createLegalRequest({
      title,
      category,
      jurisdictionCity,
      courtForum,
      anonymisedSummary,
      privateFacts,
      urgency,
    });
    setTitle("");
    setCourtForum("");
    setAnonymisedSummary("");
    setPrivateFacts("");
    setNewReqOpen(false);
  };

  const handleConfirmAccept = () => {
    if (!consentTarget) return;
    const res = acceptLawyerInterest(
      consentTarget.requestId,
      consentTarget.lawyerId,
      consentChecked
    );
    if (res.error || !res.caseId) {
      setConsentError(res.error ?? "Unable to activate CaseLink workspace.");
      return;
    }
    setConsentTarget(null);
    setConsentChecked(false);
    setConsentError(null);
    router.push(`/cases/${res.caseId}`);
  };

  const selectedLawyerProfile = consentTarget
    ? getProfile(consentTarget.lawyerId)
    : undefined;

  return (
    <div className="space-y-10 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Legal requests
          </h1>
          <p className="text-[14px] text-[#555961]">
            Anonymised legal requests, advocate decisions, and CaseLink
            workspaces
          </p>
        </div>

        <div className="flex items-center gap-3">
          {activeUser.role !== "citizen" && (
            <button
              type="button"
              onClick={() => switchActiveUser(DEMO_USERS.citizen)}
              className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] cursor-pointer"
            >
              Switch to Citizen
            </button>
          )}
          <button
            type="button"
            onClick={() => setNewReqOpen(true)}
            className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
            New legal request
          </button>
        </div>
      </div>

      {/* Inline Metric Strip (no boxy cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
        {[
          { label: "Awaiting interest", value: openWithoutInterest.length },
          {
            label: "Awaiting decision",
            value: openWithInterest.reduce(
              (acc, r) => acc + interestsByRequest(r.id).length,
              0
            ),
          },
          { label: "Active CaseLink", value: activeWorkspaces.length },
          { label: "Archived", value: closedWorkspaces.length },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[12px] text-[#7C8088]">{s.label}</div>
            <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* 1. Interests awaiting decision */}
      <section className="space-y-4">
        <div className="space-y-0.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Advocate interests awaiting your decision
          </h2>
          <p className="text-[13px] text-[#7C8088]">
            Accepting opens one unique CaseLink workspace with explicit consent.
          </p>
        </div>

        {openWithInterest.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No pending advocate interests.
          </p>
        ) : (
          <div className="space-y-6">
            {openWithInterest.map((req) => {
              const pendingList = interestsByRequest(req.id);
              return (
                <div
                  key={req.id}
                  className="nyaya-surface rounded-xl p-6 space-y-5"
                >
                  <div className="border-b border-[#E5E2DA] pb-4 space-y-1">
                    <div className="text-[12px] text-[#9A742B]">
                      {req.category} · {req.jurisdictionCity}
                    </div>
                    <h3 className="text-[17px] font-medium text-[#15191F]">
                      {req.title}
                    </h3>
                    <p className="text-[13px] text-[#555961]">
                      {req.anonymisedSummary}
                    </p>
                  </div>

                  <div className="divide-y divide-[#E5E2DA]">
                    {pendingList.map((interest) => {
                      const lawyer = getProfile(interest.lawyerId);
                      if (!lawyer) return null;
                      return (
                        <div
                          key={interest.id}
                          className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 max-w-2xl">
                            <div className="flex flex-wrap items-baseline gap-2">
                              <span className="text-[15px] font-medium text-[#15191F]">
                                {lawyer.fullName}
                              </span>
                              <span className="font-mono-meta text-[12px] text-[#7C8088]">
                                {lawyer.barCouncilId} · {lawyer.yearsExperience}{" "}
                                yrs · {lawyer.city}
                              </span>
                            </div>
                            <p className="text-[13px] text-[#555961]">
                              “{interest.coverNote}”
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setConsentTarget({
                                  requestId: req.id,
                                  lawyerId: lawyer.id,
                                });
                                setConsentChecked(false);
                                setConsentError(null);
                              }}
                              className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                              Accept & open CaseLink
                            </button>
                            <button
                              type="button"
                              onClick={() => declineLawyerInterest(interest.id)}
                              className="h-9 px-3 rounded-md border border-[#E5E2DA] text-[13px] text-[#555961] hover:text-[#15191F] cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Active CaseLink Workspaces */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Active CaseLink workspaces
          </h2>
          <Link
            href="/cases"
            className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
          >
            All cases
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {activeWorkspaces.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No active CaseLink workspaces yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {activeWorkspaces.map((c) => {
              const lawyer = getProfile(c.lawyerId);
              return (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <span className="font-mono-meta text-[12px] text-[#9A742B]">
                        {c.caseReference}
                      </span>
                      <ConnectionStatusBadge status={c.connectionStatus} />
                      <StatusPill status={c.caseStatus} />
                    </div>
                    <div className="text-[16px] font-medium text-[#15191F]">
                      {c.title}
                    </div>
                    <div className="text-[13px] text-[#555961]">
                      {lawyer?.fullName} · {c.courtName}
                    </div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="text-[11px] text-[#7C8088]">Next hearing</div>
                    <div className="font-mono-meta text-[14px] text-[#15191F] tabular-nums">
                      {formatDate(c.nextHearingDate)}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Open requests awaiting interest */}
      <section className="space-y-3">
        <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
          Open requests awaiting advocate interest
        </h2>
        {openWithoutInterest.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            All open requests have advocate interest or active workspaces.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {openWithoutInterest.map((req) => (
              <div key={req.id} className="py-4 space-y-1">
                <div className="text-[12px] text-[#7C8088]">
                  {req.category} · {req.jurisdictionCity}
                </div>
                <div className="text-[15px] font-medium text-[#15191F]">
                  {req.title}
                </div>
                <p className="text-[13px] text-[#555961]">
                  {req.anonymisedSummary}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Closed or archived */}
      {closedWorkspaces.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
            Closed or archived connections
          </h2>
          <div className="divide-y divide-[#E5E2DA]">
            {closedWorkspaces.map((c) => (
              <Link
                key={c.id}
                href={`/cases/${c.id}`}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg"
              >
                <div>
                  <div className="font-mono-meta text-[12px] text-[#7C8088]">
                    {c.caseReference}
                  </div>
                  <div className="text-[15px] font-medium text-[#15191F]">
                    {c.title}
                  </div>
                </div>
                <span className="text-[12px] text-[#7C8088]">
                  Closed {formatDate(c.closedAt)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Modal: New Anonymised Request */}
      {newReqOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
                  Submit anonymised legal request
                </h2>
                <p className="text-[13px] text-[#555961]">
                  Private details stay redacted until you accept an advocate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewReqOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="space-y-3.5">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Matter title"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                >
                  <option>Consumer Protection</option>
                  <option>Real Estate & RERA</option>
                  <option>Tenancy & Property</option>
                  <option>Civil Recovery</option>
                  <option>Employment Disputes</option>
                  <option>Family Law</option>
                  <option>Intellectual Property</option>
                </select>
                <input
                  required
                  value={jurisdictionCity}
                  onChange={(e) => setJurisdictionCity(e.target.value)}
                  placeholder="City"
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={courtForum}
                  onChange={(e) => setCourtForum(e.target.value)}
                  placeholder="Likely forum (optional)"
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                  className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                >
                  <option value="standard">Standard</option>
                  <option value="time_sensitive">Time-sensitive</option>
                </select>
              </div>
              <textarea
                required
                rows={3}
                value={anonymisedSummary}
                onChange={(e) => setAnonymisedSummary(e.target.value)}
                placeholder="Anonymised summary (visible during advocate discovery)"
                className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />
              <textarea
                rows={2}
                value={privateFacts}
                onChange={(e) => setPrivateFacts(e.target.value)}
                placeholder="Private details (revealed only after CaseLink acceptance)"
                className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewReqOpen(false)}
                  className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium cursor-pointer"
                >
                  Publish request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Informed Consent */}
      {consentTarget && selectedLawyerProfile && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  Authorise CaseLink workspace
                </h2>
                <p className="text-[12px] text-[#7C8088]">
                  Connecting with {selectedLawyerProfile.fullName} (
                  {selectedLawyerProfile.barCouncilId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConsentTarget(null)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <p className="text-[13px] text-[#555961] leading-relaxed">
              Accepting opens one private NYAY CaseLink workspace restricted
              exclusively to you and {selectedLawyerProfile.fullName}.
            </p>

            <label className="flex items-start gap-2.5 text-[13px] text-[#15191F] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  setConsentError(null);
                }}
                className="mt-1 accent-[#14243A]"
              />
              <span>
                I consent to share my case request and collaborate with{" "}
                {selectedLawyerProfile.fullName} inside NYAY CaseLink.
              </span>
            </label>

            {consentError && (
              <div className="text-[13px] text-[#9E2A2B]">{consentError}</div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConsentTarget(null)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAccept}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium cursor-pointer"
              >
                Confirm & create workspace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
