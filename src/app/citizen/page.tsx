"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Check,
  KeyRound,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate } from "@/lib/format";
import {
  CIVIL_SPECIALTIES,
  CRIMINAL_SPECIALTIES,
  formatFeeRange,
} from "@/lib/legal-classifications";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";
import type {
  CaseLinkInvitation,
  CaseOffer,
  CaseOfferMessage,
} from "@/types/nyaya";

interface ApiCaseItem {
  id: string;
  caseReference: string;
  title: string;
  category: string;
  courtName?: string | null;
  agreedFee?: number | null;
  caseStatus: string;
  connectionStatus: string;
  nextHearingDate: string | null;
  citizenName?: string;
  citizenCode?: string;
  lawyerName?: string;
  lawyerCode?: string;
}

export default function CitizenHubPage() {
  const router = useRouter();
  const {
    state,
    activeUser,
    emailAndPhoneVerified,
    switchRandomLawyerFromCitizen,
    getProfile,
    refreshServerState,
  } = useNyaya();

  const [offers, setOffers] = useState<CaseOffer[]>([]);
  const [invitations, setInvitations] = useState<CaseLinkInvitation[]>([]);
  const [dbCases, setDbCases] = useState<ApiCaseItem[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // New Case Offer Modal State
  const [newOfferOpen, setNewOfferOpen] = useState(false);
  const [caseType, setCaseType] = useState<"civil" | "criminal">("civil");
  const [specialty, setSpecialty] = useState<string>(CIVIL_SPECIALTIES[0]);
  const [title, setTitle] = useState("");
  const [anonymisedDescription, setAnonymisedDescription] = useState("");
  const [confidentialFacts, setConfidentialFacts] = useState("");
  const [jurisdictionCity, setJurisdictionCity] = useState(
    activeUser.city || ""
  );
  const [proposedFee, setProposedFee] = useState("2500");
  const [offerSubmitting, setOfferSubmitting] = useState(false);
  const [offerFormError, setOfferFormError] = useState<string | null>(null);
  const [aiClassifying, setAiClassifying] = useState(false);
  const [aiClassifyNote, setAiClassifyNote] = useState<{
    classification: "civil" | "criminal" | "both";
    primarySpecialty: string;
    rationale: string;
  } | null>(null);

  // Pre-CaseLink Consultation Chat per (offerId:lawyerId)
  const [openThreadKey, setOpenThreadKey] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<
    Record<string, CaseOfferMessage[]>
  >({});
  const [threadDrafts, setThreadDrafts] = useState<Record<string, string>>({});
  const [sendingThreadKey, setSendingThreadKey] = useState<string | null>(null);

  // Warning Popup Modal 1: Citizen Accepts Advocate & Initiates CaseLink Eligibility
  const [selectTarget, setSelectTarget] = useState<{
    offerId: string;
    lawyerId: string;
    lawyerName: string;
    lawyerCode?: string;
    agreedFee?: number | null;
  } | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [selectSubmitting, setSelectSubmitting] = useState(false);
  const [selectError, setSelectError] = useState<string | null>(null);

  // CaseLink Code Verification + Warning Popup Modal 2
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [verifyWarnOpen, setVerifyWarnOpen] = useState(false);
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    ok: boolean;
    message: string;
    invalidated?: boolean;
    remainingAttempts?: number;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setStatusError(null);
    try {
      const [offersRes, invRes, casesRes] = await Promise.all([
        fetch("/api/offers", { cache: "no-store" }),
        fetch("/api/caselink/invitations", { cache: "no-store" }),
        fetch("/api/cases", { cache: "no-store" }),
      ]);

      if (offersRes.ok) {
        const data = (await offersRes.json()) as {
          connected?: boolean;
          offers?: CaseOffer[];
        };
        setDbConnected(Boolean(data.connected));
        setOffers(data.offers ?? []);
      } else if (offersRes.status === 401 || offersRes.status === 403) {
        const err = (await offersRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setStatusError(
          err.error ??
            "Sign in with a verified email & mobile account to manage Case Offers and CaseLink."
        );
      }

      if (invRes.ok) {
        const data = (await invRes.json()) as {
          invitations?: CaseLinkInvitation[];
        };
        setInvitations(data.invitations ?? []);
      }

      if (casesRes.ok) {
        const data = (await casesRes.json()) as { cases?: ApiCaseItem[] };
        setDbCases(data.cases ?? []);
      }
    } catch {
      setStatusError("Unable to reach server API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    Promise.all([
      fetch("/api/offers", { cache: "no-store" }),
      fetch("/api/caselink/invitations", { cache: "no-store" }),
      fetch("/api/cases", { cache: "no-store" }),
    ])
      .then(async ([offersRes, invRes, casesRes]) => {
        if (ignore) return;
        if (offersRes.ok) {
          const data = (await offersRes.json()) as {
            connected?: boolean;
            offers?: CaseOffer[];
          };
          setDbConnected(Boolean(data.connected));
          setOffers(data.offers ?? []);
        }
        if (invRes.ok) {
          const data = (await invRes.json()) as {
            invitations?: CaseLinkInvitation[];
          };
          setInvitations(data.invitations ?? []);
        }
        if (casesRes.ok) {
          const data = (await casesRes.json()) as { cases?: ApiCaseItem[] };
          setDbCases(data.cases ?? []);
        }
      })
      .catch(() => {
        if (!ignore) setStatusError("Unable to load offers and workspaces.");
      });
    return () => {
      ignore = true;
    };
  }, [activeUser.id]);

  const loadThreadMessages = async (offerId: string, lawyerId: string) => {
    const key = `${offerId}:${lawyerId}`;
    try {
      const res = await fetch(
        `/api/offers/${offerId}/messages?lawyerId=${encodeURIComponent(lawyerId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { messages?: CaseOfferMessage[] };
        setThreadMessages((prev) => ({
          ...prev,
          [key]: data.messages ?? [],
        }));
      }
    } catch {
      // silent
    }
  };

  const handleSendThreadMessage = async (
    e: React.FormEvent,
    offerId: string,
    lawyerId: string
  ) => {
    e.preventDefault();
    const key = `${offerId}:${lawyerId}`;
    const text = (threadDrafts[key] ?? "").trim();
    if (!text) return;
    setSendingThreadKey(key);
    setStatusError(null);
    try {
      const res = await fetch(`/api/offers/${offerId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lawyerId, message: text }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatusError(data.error ?? "Failed to send chat message.");
        return;
      }
      setThreadDrafts((prev) => ({ ...prev, [key]: "" }));
      await loadThreadMessages(offerId, lawyerId);
      await loadData();
    } catch {
      setStatusError("Network error while sending message.");
    } finally {
      setSendingThreadKey(null);
    }
  };

  const specialtiesForSelection =
    caseType === "civil" ? CIVIL_SPECIALTIES : CRIMINAL_SPECIALTIES;

  const handleCaseTypeChange = (nextType: "civil" | "criminal") => {
    setCaseType(nextType);
    const list =
      nextType === "civil" ? CIVIL_SPECIALTIES : CRIMINAL_SPECIALTIES;
    setSpecialty(list[0]);
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferFormError(null);
    const fee = Number(proposedFee);
    if (!Number.isFinite(fee) || fee <= 0) {
      setOfferFormError("Proposed fee per hearing must be a positive INR amount.");
      return;
    }

    setOfferSubmitting(true);
    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseType,
          specialty,
          title,
          anonymisedDescription,
          confidentialFacts,
          jurisdictionCity,
          proposedFee: fee,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setOfferFormError(data.error ?? "Failed to publish case offer.");
        return;
      }
      setTitle("");
      setAnonymisedDescription("");
      setConfidentialFacts("");
      setNewOfferOpen(false);
      await loadData();
    } catch {
      setOfferFormError("Network error while creating case offer.");
    } finally {
      setOfferSubmitting(false);
    }
  };

  const handleConfirmSelectAdvocate = async () => {
    if (!selectTarget) return;
    if (!consentChecked) {
      setSelectError(
        "Explicit consent and fee confirmation are required before allowing CaseLink code issuance."
      );
      return;
    }
    setSelectSubmitting(true);
    setSelectError(null);
    try {
      const res = await fetch(`/api/offers/${selectTarget.offerId}/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lawyerId: selectTarget.lawyerId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setSelectError(data.error ?? "Failed to select advocate.");
        return;
      }
      setSelectTarget(null);
      setConsentChecked(false);
      await loadData();
    } catch {
      setSelectError("Network error while selecting advocate.");
    } finally {
      setSelectSubmitting(false);
    }
  };

  const handleRequestVerifyPopup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) return;
    setVerifyFeedback(null);
    setVerifyWarnOpen(true);
  };

  const handleConfirmVerifyInviteCode = async () => {
    setVerifyWarnOpen(false);
    setVerifySubmitting(true);
    setVerifyFeedback(null);

    try {
      const res = await fetch("/api/caselink/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: inviteCodeInput.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        caseId?: string;
        caseReference?: string;
        error?: string;
        invalidated?: boolean;
        remainingAttempts?: number;
      };

      if (res.ok && data.ok && data.caseId) {
        setVerifyFeedback({
          ok: true,
          message: `Verified! CaseLink workspace ${data.caseReference ?? ""} is now active.`,
        });
        setInviteCodeInput("");
        await loadData();
        await refreshServerState();
        router.push(`/cases/${data.caseId}`);
        return;
      }

      setVerifyFeedback({
        ok: false,
        message: data.error ?? "Verification failed.",
        invalidated: data.invalidated,
        remainingAttempts: data.remainingAttempts,
      });
      await loadData();
    } catch {
      setVerifyFeedback({
        ok: false,
        message: "Network error while verifying CaseLink code.",
      });
    } finally {
      setVerifySubmitting(false);
    }
  };

  const citizenId = activeUser.id;
  const openOffers = offers.filter((o) => o.status === "open");
  const selectedOffers = offers.filter((o) => o.status === "selected");

  const localCases = state.cases.filter(
    (c) => c.citizenId === citizenId && c.connectionStatus !== "closed"
  );
  const mergedActiveCases: ApiCaseItem[] =
    dbCases.length > 0
      ? dbCases.filter((c) => c.connectionStatus !== "closed")
      : localCases.map((c) => ({
          id: c.id,
          caseReference: c.caseReference,
          title: c.title,
          category: c.category,
          courtName: c.courtName,
          agreedFee: c.agreedFee,
          caseStatus: c.caseStatus,
          connectionStatus: c.connectionStatus,
          nextHearingDate: c.nextHearingDate,
          lawyerName: getProfile(c.lawyerId)?.fullName,
        }));

  const closedCases = dbCases.filter((c) => c.connectionStatus === "closed");
  const totalResponses = offers.reduce(
    (acc, o) => acc + (o.responses?.length ?? 0),
    0
  );

  return (
    <div className="space-y-10 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 text-[12px] text-[#7C8088]">
            <span>Citizen Case Tender & CaseLink</span>
            {activeUser.uniqueCode && (
              <span className="font-mono-meta px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                ID: {activeUser.uniqueCode}
              </span>
            )}
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Case Offers & CaseLink
          </h1>
          <p className="text-[14px] text-[#555961]">
            Submit anonymised legal requests with your proposed per-hearing fee,
            chat privately with interested advocates to align on scope and fees,
            and verify your CaseLink code once accepted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeUser.role === "citizen" &&
            state.profiles.some((p) => p.role === "lawyer") && (
              <button
                type="button"
                onClick={() => {
                  const switched = switchRandomLawyerFromCitizen();
                  if (switched) router.push("/lawyer");
                }}
                className="nyaya-interactive h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Briefcase
                  className="w-3.5 h-3.5 text-[#9A742B]"
                  strokeWidth={1.5}
                />
                Switch to my lawyer
              </button>
            )}
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] text-[#555961] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setOfferFormError(null);
              setNewOfferOpen(true);
            }}
            className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] hover:bg-[#1E3352] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={1.6} />
            Submit anonymous request
          </button>
        </div>
      </div>

      {/* Verification / DB Warnings */}
      {!emailAndPhoneVerified && activeUser.id && (
        <div className="border border-[#E5C98B] bg-[#FAF6EC] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[13px] text-[#15191F]">
            <AlertTriangle className="w-4 h-4 text-[#9A742B] shrink-0 mt-0.5" />
            <span>
              Mandatory email & mobile OTP verification must be completed before
              submitting Case Offers or verifying CaseLink codes.
            </span>
          </div>
          <Link
            href="/auth"
            className="text-[13px] font-medium text-[#14243A] underline underline-offset-4 shrink-0"
          >
            Verify account
          </Link>
        </div>
      )}

      {!dbConnected && (
        <div className="border border-[#E5E2DA] bg-white rounded-lg px-4 py-3 text-[13px] text-[#555961]">
          PostgreSQL database persistence (`DATABASE_URL`) is not currently
          configured on this server. Connect PostgreSQL to store Case Offers,
          pre-CaseLink consultation chats, and CaseLink workspaces.
        </div>
      )}

      {statusError && (
        <div className="border border-[#E8C5C5] bg-[#FDF6F6] rounded-lg px-4 py-3 text-[13px] text-[#9E2A2B]">
          {statusError}
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
        {[
          { label: "Open requests", value: openOffers.length },
          { label: "Advocate fee proposals", value: totalResponses },
          { label: "Accepted awaiting link", value: selectedOffers.length },
          { label: "Active CaseLinks", value: mergedActiveCases.length },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[12px] text-[#7C8088]">{s.label}</div>
            <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* 1. Verify Advocate CaseLink Code */}
      <section className="nyaya-surface rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[12px] text-[#9A742B]">
              <KeyRound className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Single-Use CaseLink Activation</span>
            </div>
            <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
              Verify CaseLink invitation code
            </h2>
            <p className="text-[13px] text-[#555961]">
              After chatting with an advocate on your anonymous request and
              clicking Accept, enter the single-use code your advocate generates.
              All 5 identity checks (Name, Email, Phone,{" "}
              assigned <span className="font-mono-meta">CA</span> Client ID, and
              invitation code) must match exactly. Maximum 3 attempts before
              permanent invalidation.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleRequestVerifyPopup}
          className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <input
            type="text"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value)}
            placeholder="Enter invitation code (e.g. NYL-XXXX-XXXX-XXXX)"
            className="flex-1 h-10 px-3.5 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] font-mono-meta text-[13px] text-[#15191F] uppercase"
          />
          <button
            type="submit"
            disabled={verifySubmitting || !inviteCodeInput.trim()}
            className="nyaya-interactive h-10 px-5 rounded-md bg-[#14243A] hover:bg-[#1E3352] disabled:opacity-50 text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <ShieldCheck className="w-4 h-4" strokeWidth={1.6} />
            {verifySubmitting ? "Verifying..." : "Verify & Create CaseLink"}
          </button>
        </form>

        {verifyFeedback && (
          <div
            className={`rounded-lg px-4 py-3 text-[13px] border ${
              verifyFeedback.ok
                ? "border-[#CBE2D5] bg-[#F2F8F5] text-[#2F684D]"
                : "border-[#E8C5C5] bg-[#FDF6F6] text-[#9E2A2B]"
            }`}
          >
            <div>{verifyFeedback.message}</div>
            {verifyFeedback.invalidated && (
              <div className="mt-1 text-[12px] text-[#555961]">
                This invitation has been permanently invalidated for security.
                Your NYAY account and unrelated cases remain completely intact —
                ask your advocate to issue a new invitation.
              </div>
            )}
          </div>
        )}

        {invitations.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-[12px] text-[#7C8088]">
              Recent CaseLink invitations issued for your account
            </div>
            <div className="divide-y divide-[#E5E2DA] border-t border-[#E5E2DA]">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-[#15191F]">
                      {inv.lawyerName ?? "Advocate"}{" "}
                      {inv.lawyerCode && (
                        <span className="font-mono-meta text-[12px] text-[#7C8088]">
                          ({inv.lawyerCode})
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-[#555961]">
                      Agreed fee: INR{" "}
                      {Number(inv.agreedFee || 0).toLocaleString("en-IN")}{" "}
                      / hearing · Attempts: {inv.failedAttempts}/{inv.maxAttempts}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                        inv.status === "verified"
                          ? "bg-[#E9F3EE] text-[#2F684D]"
                          : inv.status === "active"
                          ? "bg-[#FAF6EC] text-[#9A742B]"
                          : "bg-[#F5E8E8] text-[#9E2A2B]"
                      }`}
                    >
                      {inv.status}
                    </span>
                    {inv.establishedCaseId && (
                      <Link
                        href={`/cases/${inv.establishedCaseId}`}
                        className="text-[12px] font-medium text-[#14243A] underline underline-offset-4"
                      >
                        Open workspace
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Anonymous Requests, Advocate Fee Proposals & Consultation Chat */}
      <section className="space-y-4">
        <div className="space-y-0.5 border-b border-[#E5E2DA] pb-2.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Your anonymous requests & advocate consultation chats
          </h2>
          <p className="text-[13px] text-[#7C8088]">
            Chat with each advocate who entered a per-hearing fee to satisfy
            yourself on strategy and confirm exact fees before clicking Accept.
          </p>
        </div>

        {offers.length === 0 ? (
          <div className="nyaya-surface rounded-xl p-6 text-[14px] text-[#555961] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span>
              No anonymous requests submitted yet. Post a Civil or Criminal
              request with your proposed per-hearing fee to consult advocates.
            </span>
            <button
              type="button"
              onClick={() => setNewOfferOpen(true)}
              className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium shrink-0 cursor-pointer"
            >
              Submit anonymous request
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {offers.map((offer) => {
              const responses = offer.responses ?? [];
              return (
                <div
                  key={offer.id}
                  className="nyaya-surface rounded-xl p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#E5E2DA] pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[12px]">
                        <span className="uppercase tracking-wider font-medium text-[#9A742B]">
                          {offer.caseType}
                        </span>
                        <span className="text-[#7C8088]">·</span>
                        <span className="text-[#555961]">
                          {offer.specialty}
                        </span>
                        <span className="text-[#7C8088]">·</span>
                        <span className="text-[#555961]">
                          {offer.jurisdictionCity}
                        </span>
                      </div>
                      <h3 className="text-[17px] font-medium text-[#15191F]">
                        {offer.title}
                      </h3>
                      <p className="text-[13px] text-[#555961]">
                        {offer.anonymisedDescription}
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className="text-[11px] text-[#7C8088]">
                        Your proposed budget
                      </div>
                      <div className="font-mono-meta text-[15px] text-[#15191F] font-medium">
                        INR {Number(offer.proposedFee).toLocaleString("en-IN")}{" "}
                        / hearing
                      </div>
                      <div className="text-[11px] text-[#7C8088] capitalize mt-0.5">
                        Status: {offer.status}
                      </div>
                    </div>
                  </div>

                  {responses.length === 0 ? (
                    <p className="text-[13px] text-[#7C8088]">
                      Awaiting fee proposals from eligible advocates. You can
                      also{" "}
                      <Link
                        href="/connect"
                        className="text-[#14243A] underline underline-offset-4"
                      >
                        browse verified advocates & their discovery budgets
                      </Link>
                      .
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E5E2DA]">
                      {responses.map((resp) => {
                        const threadKey = `${offer.id}:${resp.lawyerId}`;
                        const isChatOpen = openThreadKey === threadKey;
                        const msgs = threadMessages[threadKey] ?? [];
                        const msgCount = Math.max(
                          resp.messageCount ?? 0,
                          msgs.length
                        );
                        const proposedPerHearing =
                          resp.proposedFee ?? offer.proposedFee;

                        return (
                          <div
                            key={resp.id}
                            className="py-4 first:pt-0 last:pb-0 space-y-3"
                          >
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Link
                                    href={`/lawyer/${resp.lawyerId}`}
                                    className="text-[15px] font-medium text-[#15191F] hover:underline"
                                  >
                                    {resp.lawyerName ?? "Advocate"}
                                  </Link>
                                  {resp.lawyerUniqueCode && (
                                    <span className="font-mono-meta text-[11px] px-1.5 py-0.5 rounded bg-[#EFEDE7] text-[#555961]">
                                      {resp.lawyerUniqueCode}
                                    </span>
                                  )}
                                  <span
                                    className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                                      resp.action === "accepted_price"
                                        ? "bg-[#E9F3EE] text-[#2F684D]"
                                        : resp.action === "counteroffer"
                                        ? "bg-[#FAF6EC] text-[#9A742B]"
                                        : "bg-[#F5E8E8] text-[#9E2A2B]"
                                    }`}
                                  >
                                    {resp.action === "declined"
                                      ? "Declined"
                                      : `Proposed Fee: INR ${Number(
                                          proposedPerHearing || 0
                                        ).toLocaleString("en-IN")} / hearing`}
                                  </span>
                                </div>
                                <div className="text-[12px] text-[#7C8088]">
                                  Advocate Discovery Budget:{" "}
                                  {formatFeeRange(
                                    resp.lawyerFeeMin,
                                    resp.lawyerFeeMax
                                  )}
                                </div>
                                {resp.note && (
                                  <p className="text-[13px] text-[#555961]">
                                    “{resp.note}”
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                {resp.action !== "declined" && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      if (isChatOpen) {
                                        setOpenThreadKey(null);
                                      } else {
                                        setOpenThreadKey(threadKey);
                                        await loadThreadMessages(
                                          offer.id,
                                          resp.lawyerId
                                        );
                                      }
                                    }}
                                    className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <MessageSquare
                                      className="w-3.5 h-3.5 text-[#9A742B]"
                                      strokeWidth={1.6}
                                    />
                                    {isChatOpen
                                      ? "Hide chat"
                                      : `Chat (${msgCount})`}
                                  </button>
                                )}

                                {offer.status === "open" &&
                                  resp.action !== "declined" && (
                                    <button
                                      type="button"
                                      disabled={msgCount === 0}
                                      title={
                                        msgCount === 0
                                          ? "Chat with the advocate first before accepting"
                                          : "Accept advocate and unlock CaseLink creation"
                                      }
                                      onClick={() => {
                                        setSelectTarget({
                                          offerId: offer.id,
                                          lawyerId: resp.lawyerId,
                                          lawyerName:
                                            resp.lawyerName ?? "Advocate",
                                          lawyerCode: resp.lawyerUniqueCode,
                                          agreedFee: proposedPerHearing,
                                        });
                                        setConsentChecked(false);
                                        setSelectError(null);
                                      }}
                                      className="h-9 px-3.5 rounded-md bg-[#14243A] disabled:opacity-45 text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
                                    >
                                      <Check
                                        className="w-3.5 h-3.5"
                                        strokeWidth={1.6}
                                      />
                                      Accept & Create CaseLink
                                    </button>
                                  )}
                                {resp.status === "chosen" && (
                                  <span className="text-[12px] font-medium text-[#2F684D]">
                                    Accepted — enter CaseLink code above
                                  </span>
                                )}
                              </div>
                            </div>

                            {offer.status === "open" &&
                              resp.action !== "declined" &&
                              msgCount === 0 && (
                                <div className="text-[12px] text-[#9A742B]">
                                  Open consultation chat first to satisfy
                                  yourself on how this advocate will handle the
                                  matter and confirm their fee before Accept is
                                  enabled.
                                </div>
                              )}

                            {isChatOpen && (
                              <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-3">
                                <div className="text-[12px] text-[#555961]">
                                  Pre-CaseLink Anonymised Chat with{" "}
                                  <strong>{resp.lawyerName}</strong> · Quoted
                                  fee:{" "}
                                  <strong>
                                    INR{" "}
                                    {Number(proposedPerHearing).toLocaleString(
                                      "en-IN"
                                    )}{" "}
                                    / hearing
                                  </strong>
                                  . Your personal name, phone, and email stay
                                  private until CaseLink code verification.
                                </div>

                                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                                  {msgs.length === 0 ? (
                                    <p className="text-[13px] text-[#7C8088] py-2">
                                      No messages yet. Ask questions about the
                                      advocate’s strategy or clarify fee terms.
                                    </p>
                                  ) : (
                                    msgs.map((m) => (
                                      <div
                                        key={m.id}
                                        className={`p-3 rounded-lg text-[13px] border ${
                                          m.senderRole === "citizen"
                                            ? "bg-white border-[#E5E2DA] ml-6"
                                            : "bg-[#FAF6EC] border-[#E5C98B] mr-6"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#7C8088] mb-1">
                                          <span className="font-medium text-[#15191F]">
                                            {m.senderLabel}
                                          </span>
                                          <span>{formatDate(m.createdAt)}</span>
                                        </div>
                                        <div className="text-[#15191F] whitespace-pre-wrap">
                                          {m.message}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>

                                <form
                                  onSubmit={(e) =>
                                    handleSendThreadMessage(
                                      e,
                                      offer.id,
                                      resp.lawyerId
                                    )
                                  }
                                  className="flex gap-2"
                                >
                                  <input
                                    value={threadDrafts[threadKey] ?? ""}
                                    onChange={(e) =>
                                      setThreadDrafts((p) => ({
                                        ...p,
                                        [threadKey]: e.target.value,
                                      }))
                                    }
                                    placeholder="Ask clarifying questions or confirm fee expectations..."
                                    className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                                  />
                                  <button
                                    type="submit"
                                    disabled={sendingThreadKey === threadKey}
                                    className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Send
                                      className="w-3.5 h-3.5"
                                      strokeWidth={1.6}
                                    />
                                    Send
                                  </button>
                                </form>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Active CaseLink Workspaces */}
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

        {mergedActiveCases.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No active CaseLink workspaces yet. Verify an advocate’s single-use
            invitation code above once accepted.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {mergedActiveCases.map((c) => (
              <Link
                key={c.id}
                href={`/cases/${c.id}`}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#EFEDE7]/50 px-2 -mx-2 rounded-lg transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono-meta text-[12px] text-[#9A742B]">
                      {c.caseReference}
                    </span>
                    <ConnectionStatusBadge
                      status={
                        c.connectionStatus as "onboarding" | "active" | "closed"
                      }
                    />
                    <StatusPill status={c.caseStatus} />
                  </div>
                  <div className="text-[16px] font-medium text-[#15191F]">
                    {c.title}
                  </div>
                  <div className="text-[13px] text-[#555961]">
                    {c.lawyerName ?? "Advocate"}
                    {c.lawyerCode ? ` (${c.lawyerCode})` : ""}
                    {c.courtName ? ` · ${c.courtName}` : ""}
                    {c.agreedFee
                      ? ` · INR ${Number(c.agreedFee).toLocaleString(
                          "en-IN"
                        )} / hearing`
                      : ""}
                  </div>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="text-[11px] text-[#7C8088]">Next hearing</div>
                  <div className="font-mono-meta text-[14px] text-[#15191F] tabular-nums">
                    {formatDate(c.nextHearingDate)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Closed workspaces */}
      {closedCases.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
            Closed workspaces
          </h2>
          <div className="divide-y divide-[#E5E2DA]">
            {closedCases.map((c) => (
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
                <span className="text-[12px] text-[#7C8088]">Closed</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Submit New Anonymous Request */}
      {newOfferOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-[24px] font-normal text-[#15191F]">
                  Submit anonymous case request
                </h2>
                <p className="text-[13px] text-[#555961]">
                  State your proposed per-hearing fee upfront. Your identity and
                  confidential facts remain protected until you chat and
                  complete CaseLink verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewOfferOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleCreateOffer} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#7C8088] mb-1">
                    Law Classification
                  </label>
                  <select
                    value={caseType}
                    onChange={(e) =>
                      handleCaseTypeChange(
                        e.target.value as "civil" | "criminal"
                      )
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  >
                    <option value="civil">Civil Law</option>
                    <option value="criminal">Criminal Law</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-[#7C8088] mb-1">
                    Specialty
                  </label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  >
                    {specialtiesForSelection.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-[#7C8088] mb-1">
                  Matter Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short matter title"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#7C8088] mb-1">
                    City / Jurisdiction
                  </label>
                  <input
                    required
                    value={jurisdictionCity}
                    onChange={(e) => setJurisdictionCity(e.target.value)}
                    placeholder="e.g. Delhi / Saket District Court"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#7C8088] mb-1">
                    Proposed Fee per Hearing (INR)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={proposedFee}
                    onChange={(e) => setProposedFee(e.target.value)}
                    placeholder="e.g. 2500"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label className="block text-[11px] text-[#7C8088]">
                    Anonymised Description (visible in advocate queue)
                  </label>
                  <button
                    type="button"
                    disabled={aiClassifying || anonymisedDescription.trim().length < 10}
                    onClick={async () => {
                      setAiClassifying(true);
                      setOfferFormError(null);
                      try {
                        const r = await fetch("/api/ai/classify", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            description: `${title} ${anonymisedDescription}`.trim(),
                          }),
                        });
                        const d = await r.json();
                        if (r.ok && d.ok) {
                          setCaseType(d.primaryType === "criminal" ? "criminal" : "civil");
                          if (d.primarySpecialty) setSpecialty(d.primarySpecialty);
                          setAiClassifyNote({
                            classification: d.classification,
                            primarySpecialty: d.primarySpecialty,
                            rationale: d.rationale,
                          });
                        } else {
                          setOfferFormError(d.error ?? "Unable to classify description.");
                        }
                      } catch {
                        setOfferFormError("Network error while running AI classifier.");
                      } finally {
                        setAiClassifying(false);
                      }
                    }}
                    className="text-[11px] font-medium text-[#14243A] hover:underline inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#9A742B]" />
                    {aiClassifying ? "Classifying..." : "AI classify issue"}
                  </button>
                </div>
                <textarea
                  required
                  rows={3}
                  value={anonymisedDescription}
                  onChange={(e) => setAnonymisedDescription(e.target.value)}
                  placeholder="Describe the issue without personal identifying facts (min 10 chars to run AI classify)"
                  className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
                {aiClassifyNote && (
                  <div className="mt-2 rounded-lg border border-[#E5C98B] bg-[#FAF6EC] p-3 text-[12px] text-[#15191F] space-y-0.5">
                    <div className="font-medium">
                      AI Detected:{" "}
                      {aiClassifyNote.classification === "both"
                        ? "Civil & Criminal Law"
                        : aiClassifyNote.classification === "criminal"
                        ? "Criminal Law"
                        : "Civil Law"}{" "}
                      · Applied specialty: {aiClassifyNote.primarySpecialty}
                    </div>
                    <div className="text-[#555961]">{aiClassifyNote.rationale}</div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] text-[#7C8088] mb-1">
                  Confidential Facts (locked until CaseLink code verification)
                </label>
                <textarea
                  rows={2}
                  value={confidentialFacts}
                  onChange={(e) => setConfidentialFacts(e.target.value)}
                  placeholder="Optional sensitive details or document notes"
                  className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>

              {offerFormError && (
                <div className="text-[13px] text-[#9E2A2B]">
                  {offerFormError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewOfferOpen(false)}
                  className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={offerSubmitting}
                  className="h-9 px-4 rounded-md bg-[#14243A] disabled:opacity-50 text-white text-[13px] font-medium cursor-pointer"
                >
                  {offerSubmitting ? "Publishing..." : "Publish request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Warning Popup Modal 1: Citizen Clicks Accept & Create CaseLink */}
      {selectTarget && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#9A742B]">
                <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.6} />
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  CaseLink Creation & Fee Warning
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectTarget(null)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="rounded-lg border border-[#E5C98B] bg-[#FAF6EC] p-3.5 text-[13px] text-[#15191F] space-y-1">
              <div className="font-medium">
                Agreed Per-Hearing Fee: INR{" "}
                {Number(selectTarget.agreedFee || 0).toLocaleString("en-IN")} /
                hearing
              </div>
              <div className="text-[12px] text-[#555961]">
                Advocate: {selectTarget.lawyerName}{" "}
                {selectTarget.lawyerCode ? `(${selectTarget.lawyerCode})` : ""}
                . Ensure all money and hearing scope expectations are aligned
                with zero misunderstanding before proceeding.
              </div>
            </div>

            <ul className="text-[13px] text-[#555961] space-y-1.5 list-disc pl-5">
              <li>
                Accepting authorises the advocate to issue a single-use CaseLink
                invitation code referencing your assigned{" "}
                <span className="font-mono-meta">CA</span> Client ID.
              </li>
              <li>
                Once you verify that code, confidential facts and private case
                files become accessible inside your joint CaseLink workspace.
              </li>
              <li>
                NYAY does not replace a formal Vakalatnama, statutory service of
                process, or official court records.
              </li>
            </ul>

            <label className="flex items-start gap-2.5 text-[13px] text-[#15191F] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => {
                  setConsentChecked(e.target.checked);
                  setSelectError(null);
                }}
                className="mt-1 accent-[#14243A]"
              />
              <span>
                I am satisfied with our pre-CaseLink consultation, confirm the
                INR{" "}
                {Number(selectTarget.agreedFee || 0).toLocaleString("en-IN")} /
                hearing fee, and consent to proceed with CaseLink.
              </span>
            </label>

            {selectError && (
              <div className="text-[13px] text-[#9E2A2B]">{selectError}</div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectTarget(null)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={selectSubmitting}
                onClick={handleConfirmSelectAdvocate}
                className="h-9 px-4 rounded-md bg-[#14243A] disabled:opacity-50 text-white text-[13px] font-medium cursor-pointer"
              >
                {selectSubmitting ? "Accepting..." : "Acknowledge & Accept"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warning Popup Modal 2: Citizen Clicks Verify & Create CaseLink */}
      {verifyWarnOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#9A742B]">
                <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.6} />
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  Activate CaseLink Workspace Warning
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setVerifyWarnOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <ul className="text-[13px] text-[#555961] space-y-1.5 list-disc pl-5">
              <li>
                Activating code{" "}
                <span className="font-mono-meta text-[#15191F]">
                  {inviteCodeInput.trim().toUpperCase()}
                </span>{" "}
                requires an exact 5-point match across your registered Name,
                Email, Mobile Number, assigned{" "}
                <span className="font-mono-meta">CA</span> Client ID, and code.
              </li>
              <li>
                Upon success, your private CaseLink collaboration workspace opens
                with the advocate and reveals your confidential request facts.
              </li>
              <li>
                Up to 3 incorrect attempts are permitted before this invitation
                code is permanently invalidated. Your NYAY account remains
                unaffected.
              </li>
              <li>
                Platform updates and notifications are not official court
                process service.
              </li>
            </ul>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyWarnOpen(false)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={verifySubmitting}
                onClick={handleConfirmVerifyInviteCode}
                className="h-9 px-4 rounded-md bg-[#14243A] disabled:opacity-50 text-white text-[13px] font-medium cursor-pointer"
              >
                {verifySubmitting
                  ? "Verifying..."
                  : "Acknowledge & Create CaseLink"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
