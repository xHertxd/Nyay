"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate } from "@/lib/format";
import {
  formatCategoryLabel,
  formatFeeRange,
} from "@/lib/legal-classifications";
import { ConnectionStatusBadge, StatusPill } from "@/components/ui/Badges";
import type { CaseLinkInvitation, CaseOffer } from "@/types/nyaya";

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
}

function LawyerHubInner() {
  const searchParams = useSearchParams();
  const { state, activeUser, emailAndPhoneVerified, getProfile } = useNyaya();

  const [invitations, setInvitations] = useState<CaseLinkInvitation[]>([]);
  const [offers, setOffers] = useState<CaseOffer[]>([]);
  const [dbCases, setDbCases] = useState<ApiCaseItem[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // CaseLink Single-Use Invitation Generator State (strictly linked to chatted + accepted offer)
  const [citizenName, setCitizenName] = useState("");
  const [citizenEmail, setCitizenEmail] = useState("");
  const [citizenPhone, setCitizenPhone] = useState("");
  const [citizenCode, setCitizenCode] = useState(
    () => searchParams.get("citizenCode") ?? ""
  );
  const [offerId, setOfferId] = useState(
    () => searchParams.get("offerId") ?? ""
  );
  const [agreedFee, setAgreedFee] = useState(
    () => searchParams.get("fee") ?? ""
  );
  const [inviteWarnOpen, setInviteWarnOpen] = useState(false);
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [issuedInvite, setIssuedInvite] = useState<{
    code: string;
    codeHint: string;
    expiresInHours: number;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setStatusError(null);
    try {
      const [invRes, offersRes, casesRes] = await Promise.all([
        fetch("/api/caselink/invitations", { cache: "no-store" }),
        fetch("/api/offers", { cache: "no-store" }),
        fetch("/api/cases", { cache: "no-store" }),
      ]);

      if (invRes.ok) {
        const data = (await invRes.json()) as {
          connected?: boolean;
          invitations?: CaseLinkInvitation[];
        };
        setDbConnected(Boolean(data.connected));
        setInvitations(data.invitations ?? []);
      } else if (invRes.status === 401 || invRes.status === 403) {
        const err = (await invRes.json().catch(() => ({}))) as {
          error?: string;
        };
        setStatusError(
          err.error ??
            "Sign in with a verified Advocate account to manage CaseLink invitations."
        );
      }

      if (offersRes.ok) {
        const data = (await offersRes.json()) as { offers?: CaseOffer[] };
        setOffers(data.offers ?? []);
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
      fetch("/api/caselink/invitations", { cache: "no-store" }),
      fetch("/api/offers", { cache: "no-store" }),
      fetch("/api/cases", { cache: "no-store" }),
    ])
      .then(async ([invRes, offersRes, casesRes]) => {
        if (ignore) return;
        if (invRes.ok) {
          const data = (await invRes.json()) as {
            connected?: boolean;
            invitations?: CaseLinkInvitation[];
          };
          setDbConnected(Boolean(data.connected));
          setInvitations(data.invitations ?? []);
        }
        if (offersRes.ok) {
          const data = (await offersRes.json()) as { offers?: CaseOffer[] };
          setOffers(data.offers ?? []);
        }
        if (casesRes.ok) {
          const data = (await casesRes.json()) as { cases?: ApiCaseItem[] };
          setDbCases(data.cases ?? []);
        }
      })
      .catch(() => {
        if (!ignore) setStatusError("Unable to load advocate data.");
      });
    return () => {
      ignore = true;
    };
  }, [activeUser.id]);

  const handleRequestInvitationWarning = (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setIssuedInvite(null);
    setCopiedCode(false);

    if (!offerId.trim()) {
      setInviteError(
        "Select a Citizen-accepted anonymous request with an active consultation chat before generating a CaseLink code."
      );
      return;
    }
    if (
      !citizenName.trim() ||
      !citizenEmail.trim() ||
      !citizenPhone.trim() ||
      !citizenCode.trim()
    ) {
      setInviteError(
        "All client matching fields (Full Name, Email, Mobile Number, assigned Client ID) are required."
      );
      return;
    }
    setInviteWarnOpen(true);
  };

  const handleConfirmGenerateInvitation = async () => {
    setInviteWarnOpen(false);
    setCreatingInvite(true);
    setInviteError(null);
    try {
      const res = await fetch("/api/caselink/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offerId: offerId.trim(),
          citizenName: citizenName.trim(),
          citizenEmail: citizenEmail.trim(),
          citizenPhone: citizenPhone.trim(),
          citizenCode: citizenCode.trim().toUpperCase(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        code?: string;
        codeHint?: string;
        expiresInHours?: number;
        error?: string;
      };
      if (!res.ok || !data.code) {
        setInviteError(data.error ?? "Failed to create CaseLink invitation.");
        return;
      }

      setIssuedInvite({
        code: data.code,
        codeHint: data.codeHint ?? "",
        expiresInHours: data.expiresInHours ?? 72,
      });
      setCitizenName("");
      setCitizenEmail("");
      setCitizenPhone("");
      setCitizenCode("");
      setOfferId("");
      setAgreedFee("");
      await loadData();
    } catch {
      setInviteError("Network error while creating CaseLink invitation.");
    } finally {
      setCreatingInvite(false);
    }
  };

  const handleCopyCode = async () => {
    if (!issuedInvite) return;
    await navigator.clipboard.writeText(issuedInvite.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Only offers where citizen chatted AND clicked Accept
  const eligibleAcceptedOffers = offers.filter(
    (o) =>
      o.selectedLawyerId === activeUser.id &&
      (o.myResponse?.messageCount ?? 0) > 0
  );
  const openOffersCount = offers.filter((o) => o.status === "open").length;

  const localCases = state.cases.filter(
    (c) => c.lawyerId === activeUser.id && c.connectionStatus !== "closed"
  );
  const mergedCases: ApiCaseItem[] =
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
          citizenName: getProfile(c.citizenId)?.fullName,
        }));

  return (
    <div className="space-y-10 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#7C8088]">
            <span>Advocate Practice Hub</span>
            {activeUser.uniqueCode && (
              <span className="font-mono-meta px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                ID: {activeUser.uniqueCode}
              </span>
            )}
            <span>·</span>
            <span>{formatCategoryLabel(activeUser.lawyerCategory)}</span>
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            {activeUser.fullName || "Advocate Hub"}
          </h1>
          <p className="text-[14px] text-[#555961]">
            {activeUser.barCouncilId || "Bar Enrolment Pending"} ·{" "}
            {formatFeeRange(activeUser.feeMin, activeUser.feeMax)} ·{" "}
            {activeUser.jurisdiction || activeUser.city || "Jurisdiction"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
          <Link
            href="/auth"
            className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center"
          >
            Edit practice profile
          </Link>
          <Link
            href="/lawyer/discover"
            className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] hover:bg-[#1E3352] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
          >
            Review Case Offers ({openOffersCount})
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
          </Link>
        </div>
      </div>

      {/* Verification / DB Status */}
      {!emailAndPhoneVerified && activeUser.id && (
        <div className="border border-[#E5C98B] bg-[#FAF6EC] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[13px] text-[#15191F]">
            <AlertTriangle className="w-4 h-4 text-[#9A742B] shrink-0 mt-0.5" />
            <span>
              Complete email & mobile OTP verification before responding to Case
              Offers or issuing CaseLink invitations.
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
          configured on this server. Connect PostgreSQL to consult on Case
          Offers and issue CaseLink invitations.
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
          { label: "Open Case Offers", value: openOffersCount },
          {
            label: "Chatted & Accepted",
            value: eligibleAcceptedOffers.length,
          },
          {
            label: "Active Invitations",
            value: invitations.filter((i) => i.status === "active").length,
          },
          { label: "Active CaseLinks", value: mergedCases.length },
        ].map((s) => (
          <div key={s.label}>
            <div className="text-[12px] text-[#7C8088]">{s.label}</div>
            <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Citizens who chatted & accepted */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Accepted anonymous requests ready for CaseLink
          </h2>
          <Link
            href="/lawyer/discover"
            className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
          >
            Open offers queue
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {eligibleAcceptedOffers.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            CaseLink invitation codes can only be issued after you submit your
            per-hearing fee on an anonymous client request, chat with the client,
            and the client clicks Accept. Visit{" "}
            <Link
              href="/lawyer/discover"
              className="text-[#14243A] underline underline-offset-4"
            >
              Anonymous Case Offers
            </Link>{" "}
            to propose fees and chat.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {eligibleAcceptedOffers.map((offer) => {
              const agreed =
                offer.myResponse?.proposedFee ?? offer.proposedFee;
              return (
                <div
                  key={offer.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-[12px] text-[#9A742B] uppercase tracking-wider">
                      {offer.caseType} · {offer.specialty} ·{" "}
                      {offer.jurisdictionCity}
                    </div>
                    <div className="text-[16px] font-medium text-[#15191F]">
                      {offer.title}
                    </div>
                    <div className="text-[12px] text-[#555961]">
                      Citizen Reference:{" "}
                      <span className="font-mono-meta text-[#15191F]">
                        {offer.citizenUniqueCode ?? "Authorised"}
                      </span>{" "}
                      · Locked Fee: INR {Number(agreed).toLocaleString("en-IN")}{" "}
                      / hearing · Chat messages: {offer.myResponse?.messageCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOfferId(offer.id);
                      setCitizenCode(offer.citizenUniqueCode ?? "");
                      setAgreedFee(String(agreed));
                    }}
                    className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#14243A] shrink-0 cursor-pointer"
                  >
                    Select for CaseLink Code
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Generate Single-Use CaseLink Invitation (Strictly gated on chatted + accepted offer) */}
      <section className="nyaya-surface rounded-xl p-6 space-y-5">
        <div className="space-y-1 border-b border-[#E5E2DA] pb-4">
          <div className="flex items-center gap-2 text-[12px] text-[#9A742B]">
            <KeyRound className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Post-Chat CaseLink Handshake</span>
          </div>
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Generate single-use CaseLink invitation
          </h2>
          <p className="text-[13px] text-[#555961]">
            Available strictly for accepted anonymous requests with prior
            consultation chat. Enter the client’s registered Name, Email,
            Mobile Number, and assigned <span className="font-mono-meta">CA</span>{" "}
            Client ID. The agreed per-hearing fee is locked automatically from
            the accepted offer so there is zero fee ambiguity.
          </p>
        </div>

        <form onSubmit={handleRequestInvitationWarning} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Accepted Anonymous Offer *
              </label>
              <select
                required
                value={offerId}
                onChange={(e) => {
                  const selId = e.target.value;
                  setOfferId(selId);
                  const found = eligibleAcceptedOffers.find(
                    (o) => o.id === selId
                  );
                  if (found) {
                    setCitizenCode(found.citizenUniqueCode ?? "");
                    setAgreedFee(
                      String(
                        found.myResponse?.proposedFee ?? found.proposedFee
                      )
                    );
                  }
                }}
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              >
                <option value="">
                  {eligibleAcceptedOffers.length === 0
                    ? "No chatted & accepted requests available"
                    : "Select accepted offer..."}
                </option>
                {eligibleAcceptedOffers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title} ({o.citizenUniqueCode}) — INR{" "}
                    {Number(
                      o.myResponse?.proposedFee ?? o.proposedFee
                    ).toLocaleString("en-IN")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Locked Fee per Hearing (INR)
              </label>
              <input
                readOnly
                value={
                  agreedFee
                    ? `INR ${Number(agreedFee).toLocaleString("en-IN")} / hearing (locked)`
                    : "Select an accepted offer above"
                }
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#EFEDE7] font-mono-meta text-[13px] text-[#555961]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Citizen Full Registered Name *
              </label>
              <input
                required
                value={citizenName}
                onChange={(e) => setCitizenName(e.target.value)}
                placeholder="Exact registered name"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Client ID (auto-assigned at signup, e.g. CA0001) *
              </label>
              <input
                required
                value={citizenCode}
                onChange={(e) => setCitizenCode(e.target.value)}
                placeholder="e.g. CA0001"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] font-mono-meta text-[13px] uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Citizen Registered Email *
              </label>
              <input
                required
                type="email"
                value={citizenEmail}
                onChange={(e) => setCitizenEmail(e.target.value)}
                placeholder="citizen@example.com"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#7C8088] mb-1">
                Citizen Registered Mobile Number *
              </label>
              <input
                required
                value={citizenPhone}
                onChange={(e) => setCitizenPhone(e.target.value)}
                placeholder="+91..."
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />
            </div>
          </div>

          {inviteError && (
            <div className="text-[13px] text-[#9E2A2B]">{inviteError}</div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creatingInvite || eligibleAcceptedOffers.length === 0}
              className="nyaya-interactive h-10 px-5 rounded-md bg-[#14243A] hover:bg-[#1E3352] disabled:opacity-50 text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" strokeWidth={1.6} />
              {creatingInvite ? "Generating..." : "Create CaseLink Invitation"}
            </button>
          </div>
        </form>

        {issuedInvite && (
          <div className="rounded-lg border border-[#CBE2D5] bg-[#F2F8F5] p-4 space-y-2">
            <div className="text-[12px] font-medium text-[#2F684D]">
              Single-use CaseLink code issued (shown once — copy and share
              directly with your client):
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <code className="font-mono-meta text-[16px] font-medium text-[#15191F] tracking-wider">
                {issuedInvite.code}
              </code>
              <button
                type="button"
                onClick={handleCopyCode}
                className="h-8 px-3 rounded border border-[#CBE2D5] bg-white text-[12px] font-medium text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#2F684D]" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy code
                  </>
                )}
              </button>
            </div>
            <div className="text-[12px] text-[#555961]">
              Valid for {issuedInvite.expiresInHours} hours. Locked permanently
              after 3 failed verification attempts.
            </div>
          </div>
        )}

        {invitations.length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="text-[12px] text-[#7C8088]">
              Issued invitations log
            </div>
            <div className="divide-y divide-[#E5E2DA] border-t border-[#E5E2DA]">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-[#15191F]">
                      {inv.enteredCitizenName}{" "}
                      <span className="font-mono-meta text-[12px] text-[#7C8088]">
                        ({inv.enteredCitizenCode})
                      </span>
                    </div>
                    <div className="text-[12px] text-[#555961]">
                      Code Hint:{" "}
                      <span className="font-mono-meta">{inv.codeHint}</span> ·
                      Locked Fee: INR{" "}
                      {Number(inv.agreedFee || 0).toLocaleString("en-IN")}{" "}
                      / hearing · Attempts: {inv.failedAttempts}/
                      {inv.maxAttempts}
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
                        href={`/lawyer/cases/${inv.establishedCaseId}`}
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

      {/* Active CaseLink Workspaces */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-2.5">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Active CaseLink workspaces
          </h2>
          <Link
            href="/lawyer/cases"
            className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
          >
            All cases
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {mergedCases.length === 0 ? (
          <p className="text-[14px] text-[#7C8088] py-2">
            No active CaseLink workspaces yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E2DA]">
            {mergedCases.map((c) => (
              <Link
                key={c.id}
                href={`/lawyer/cases/${c.id}`}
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
                    Client: {c.citizenName ?? "Authorised Citizen"}
                    {c.citizenCode ? ` (${c.citizenCode})` : ""}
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

      {/* CaseLink Warning Popup on Create CaseLink Invitation */}
      {inviteWarnOpen && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#9A742B]">
                <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.6} />
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  Confirm CaseLink Code Creation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInviteWarnOpen(false)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="rounded-lg border border-[#E5C98B] bg-[#FAF6EC] p-3.5 text-[13px] text-[#15191F] space-y-1">
              <div className="font-medium">
                Agreed Per-Hearing Fee: INR{" "}
                {Number(agreedFee || 0).toLocaleString("en-IN")} / hearing
              </div>
              <div className="text-[12px] text-[#555961]">
                Target Citizen: {citizenName} ({citizenCode}) · Verify exact
                fee terms before issuing this invitation.
              </div>
            </div>

            <ul className="text-[13px] text-[#555961] space-y-1.5 list-disc pl-5">
              <li>
                Once the citizen enters this code and passes all 5 exact
                identity checks, a private CaseLink workspace opens permanently.
              </li>
              <li>
                After 3 incorrect code attempts, this invitation invalidates
                permanently for security.
              </li>
              <li>
                NYAY notifications do not replace formal Vakalatnama, statutory
                notice, or Bar Council conduct obligations.
              </li>
            </ul>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInviteWarnOpen(false)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateInvitation}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium cursor-pointer"
              >
                Acknowledge & Issue Code
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LawyerHubPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-[14px] text-[#7C8088]">
          Loading advocate workspace...
        </div>
      }
    >
      <LawyerHubInner />
    </Suspense>
  );
}
