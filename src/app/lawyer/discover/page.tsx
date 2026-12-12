"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDate } from "@/lib/format";
import { formatFeeRange } from "@/lib/legal-classifications";
import type { CaseOffer, CaseOfferMessage } from "@/types/nyaya";

export default function LawyerDiscoverPage() {
  const { activeUser, emailAndPhoneVerified } = useNyaya();

  const [offers, setOffers] = useState<CaseOffer[]>([]);
  const [filterType, setFilterType] = useState<"all" | "civil" | "criminal">(
    "all"
  );
  const [dbConnected, setDbConnected] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Per-offer fee & response form state
  const [feeInputs, setFeeInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [submittingOfferId, setSubmittingOfferId] = useState<string | null>(
    null
  );

  // Active pre-CaseLink anonymised chat thread per offer
  const [openChatOfferId, setOpenChatOfferId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<
    Record<string, CaseOfferMessage[]>
  >({});
  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({});
  const [sendingChatId, setSendingChatId] = useState<string | null>(null);

  // Warning popup before redirecting to create CaseLink invitation
  const [caseLinkWarnOffer, setCaseLinkWarnOffer] = useState<CaseOffer | null>(
    null
  );

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/offers", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          connected?: boolean;
          offers?: CaseOffer[];
        };
        setDbConnected(Boolean(data.connected));
        setOffers(data.offers ?? []);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(
          err.error ??
            "Sign in with a verified Advocate account to browse anonymised Case Offers."
        );
      }
    } catch {
      setErrorMsg("Unable to reach server API.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    fetch("/api/offers", { cache: "no-store" })
      .then(async (res) => {
        if (ignore) return;
        if (res.ok) {
          const data = (await res.json()) as {
            connected?: boolean;
            offers?: CaseOffer[];
          };
          setDbConnected(Boolean(data.connected));
          setOffers(data.offers ?? []);
        } else {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setErrorMsg(err.error ?? null);
        }
      })
      .catch(() => {
        if (!ignore) setErrorMsg("Unable to load Case Offers.");
      });
    return () => {
      ignore = true;
    };
  }, [activeUser.id]);

  const loadChat = async (offerId: string) => {
    try {
      const res = await fetch(`/api/offers/${offerId}/messages`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { messages?: CaseOfferMessage[] };
        setChatMessages((prev) => ({
          ...prev,
          [offerId]: data.messages ?? [],
        }));
      }
    } catch {
      // keep silent; UI shows current messages
    }
  };

  const handleRespond = async (
    offer: CaseOffer,
    action: "accepted_price" | "counteroffer" | "declined"
  ) => {
    setErrorMsg(null);
    const enteredFeeStr = feeInputs[offer.id];
    const feeVal =
      action === "accepted_price"
        ? Number(enteredFeeStr || offer.proposedFee)
        : action === "counteroffer"
        ? Number(enteredFeeStr)
        : undefined;

    if (action !== "declined" && (!feeVal || !Number.isFinite(feeVal) || feeVal <= 0)) {
      setErrorMsg(
        "Enter an explicit per-hearing INR fee before accepting or proposing on an anonymous request so there is zero fee ambiguity."
      );
      return;
    }

    setSubmittingOfferId(offer.id);
    try {
      const res = await fetch(`/api/offers/${offer.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action:
            action === "accepted_price" && feeVal !== offer.proposedFee
              ? "counteroffer"
              : action,
          proposedFee: feeVal,
          note: noteInputs[offer.id]?.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to submit fee response.");
        return;
      }
      await loadOffers();
      if (action !== "declined") {
        setOpenChatOfferId(offer.id);
        await loadChat(offer.id);
      }
    } catch {
      setErrorMsg("Network error while submitting response.");
    } finally {
      setSubmittingOfferId(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent, offerId: string) => {
    e.preventDefault();
    const text = (chatDrafts[offerId] ?? "").trim();
    if (!text) return;
    setSendingChatId(offerId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/offers/${offerId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to send message.");
        return;
      }
      setChatDrafts((prev) => ({ ...prev, [offerId]: "" }));
      await loadChat(offerId);
      await loadOffers();
    } catch {
      setErrorMsg("Network error while sending chat message.");
    } finally {
      setSendingChatId(null);
    }
  };

  const filteredOffers = offers.filter((o) =>
    filterType === "all" ? true : o.caseType === filterType
  );

  return (
    <div className="space-y-8 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E2DA] pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[12px] text-[#7C8088]">
            <span>Advocate Tender Queue</span>
            <span>·</span>
            <span>
              Your Registered Budget:{" "}
              {formatFeeRange(activeUser.feeMin, activeUser.feeMax)}
            </span>
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            Anonymous Case Offers
          </h1>
          <p className="text-[14px] text-[#555961] max-w-2xl">
            Review anonymised client requests matching your practice category.
            Enter your exact per-hearing fee, chat with the client first to
            confirm scope and budget, and generate a CaseLink verification code
            only after the client accepts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadOffers}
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
            href="/lawyer"
            className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center"
          >
            Back to Advocate Hub
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[#E5E2DA] bg-white p-0.5">
          {(["all", "civil", "criminal"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterType(tab)}
              className={`px-3.5 py-1.5 rounded-md text-[13px] capitalize cursor-pointer transition-colors ${
                filterType === tab
                  ? "bg-[#14243A] text-white font-medium"
                  : "text-[#555961] hover:text-[#15191F]"
              }`}
            >
              {tab === "all" ? "All Eligible" : `${tab} Law`}
            </button>
          ))}
        </div>
        <span className="text-[12px] text-[#7C8088]">
          {filteredOffers.length} request(s) visible · Confidential facts remain
          locked until CaseLink verification
        </span>
      </div>

      {!emailAndPhoneVerified && activeUser.id && (
        <div className="border border-[#E5C98B] bg-[#FAF6EC] rounded-lg px-4 py-3 flex items-center justify-between gap-3 text-[13px]">
          <div className="flex items-center gap-2 text-[#15191F]">
            <AlertTriangle className="w-4 h-4 text-[#9A742B] shrink-0" />
            <span>
              Verify your email & mobile OTP to respond to Case Offers and chat
              with citizens.
            </span>
          </div>
          <Link
            href="/auth"
            className="font-medium text-[#14243A] underline underline-offset-4 shrink-0"
          >
            Complete verification
          </Link>
        </div>
      )}

      {!dbConnected && (
        <div className="border border-[#E5E2DA] bg-white rounded-lg px-4 py-3 text-[13px] text-[#555961]">
          PostgreSQL persistence (`DATABASE_URL`) is not configured on this
          server. Connect PostgreSQL to inspect real anonymised Case Offers and
          consult with clients.
        </div>
      )}

      {errorMsg && (
        <div className="border border-[#E8C5C5] bg-[#FDF6F6] rounded-lg px-4 py-3 text-[13px] text-[#9E2A2B]">
          {errorMsg}
        </div>
      )}

      {/* Offer List */}
      {filteredOffers.length === 0 ? (
        <div className="nyaya-surface rounded-xl p-10 text-center text-[14px] text-[#7C8088]">
          No open anonymised Case Offers matching your filter right now.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredOffers.map((offer) => {
            const resp = offer.myResponse;
            const isSelected = offer.selectedLawyerId === activeUser.id;
            const msgCount = resp?.messageCount ?? 0;
            const chatOpen = openChatOfferId === offer.id;
            const msgs = chatMessages[offer.id] ?? [];

            return (
              <div
                key={offer.id}
                className="nyaya-surface rounded-xl p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5E2DA] pb-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[12px]">
                      <span className="uppercase tracking-wider font-medium text-[#9A742B]">
                        {offer.caseType} Law
                      </span>
                      <span className="text-[#7C8088]">·</span>
                      <span className="text-[#555961]">{offer.specialty}</span>
                      <span className="text-[#7C8088]">·</span>
                      <span className="text-[#555961]">
                        {offer.jurisdictionCity}
                      </span>
                      <span className="text-[#7C8088]">·</span>
                      <span className="text-[#7C8088]">
                        Posted {formatDate(offer.createdAt)}
                      </span>
                    </div>
                    <h2 className="text-[19px] font-medium text-[#15191F]">
                      {offer.title}
                    </h2>
                    <p className="text-[14px] text-[#555961] leading-relaxed">
                      {offer.anonymisedDescription}
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 space-y-1">
                    <div className="text-[11px] text-[#7C8088]">
                      Client Proposed Budget
                    </div>
                    <div className="font-mono-meta text-[17px] font-medium text-[#15191F]">
                      INR {Number(offer.proposedFee).toLocaleString("en-IN")} /
                      hearing
                    </div>
                    {isSelected && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E9F3EE] text-[#2F684D] text-[11px] font-medium">
                        <Check className="w-3 h-3" /> Client Accepted You
                      </div>
                    )}
                  </div>
                </div>

                {/* Response & Explicit Per-Hearing Fee Entry */}
                {!isSelected && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#7C8088] mb-1">
                          Your Exact Fee / Hearing (INR) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={
                            feeInputs[offer.id] ??
                            (resp?.proposedFee
                              ? String(resp.proposedFee)
                              : String(offer.proposedFee))
                          }
                          onChange={(e) =>
                            setFeeInputs((p) => ({
                              ...p,
                              [offer.id]: e.target.value,
                            }))
                          }
                          className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] font-mono-meta text-[13px]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-[#7C8088] mb-1">
                          Initial Approach / Scope Note
                        </label>
                        <input
                          value={noteInputs[offer.id] ?? resp?.note ?? ""}
                          onChange={(e) =>
                            setNoteInputs((p) => ({
                              ...p,
                              [offer.id]: e.target.value,
                            }))
                          }
                          placeholder="Confirm how you can assist and clarify fee expectations..."
                          className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-[12px] text-[#7C8088]">
                        {resp ? (
                          <span>
                            Your current status:{" "}
                            <strong className="text-[#15191F] capitalize">
                              {resp.action.replace("_", " ")}
                            </strong>{" "}
                            {resp.proposedFee
                              ? `(INR ${Number(
                                  resp.proposedFee
                                ).toLocaleString("en-IN")} / hearing)`
                              : ""}
                          </span>
                        ) : (
                          <span>
                            Submitting your fee opens an anonymised pre-CaseLink
                            consultation chat with the citizen.
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingOfferId === offer.id}
                          onClick={() => handleRespond(offer, "declined")}
                          className="h-9 px-3 rounded-md border border-[#E5E2DA] text-[13px] text-[#555961] hover:text-[#15191F] cursor-pointer"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={submittingOfferId === offer.id}
                          onClick={() => handleRespond(offer, "counteroffer")}
                          className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] hover:bg-[#1E3352] disabled:opacity-50 text-white text-[13px] font-medium cursor-pointer"
                        >
                          {resp && resp.action !== "declined"
                            ? "Update Fee Proposal"
                            : "Accept / Propose Fee & Open Chat"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Consultation Chat + CaseLink Trigger */}
                {resp && resp.action !== "declined" && (
                  <div className="border-t border-[#E5E2DA] pt-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          if (chatOpen) {
                            setOpenChatOfferId(null);
                          } else {
                            setOpenChatOfferId(offer.id);
                            await loadChat(offer.id);
                          }
                        }}
                        className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <MessageSquare
                          className="w-3.5 h-3.5 text-[#9A742B]"
                          strokeWidth={1.6}
                        />
                        {chatOpen
                          ? "Hide anonymised consultation chat"
                          : `Consultation chat (${msgCount} message${
                              msgCount === 1 ? "" : "s"
                            })`}
                      </button>

                      {isSelected && msgCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => setCaseLinkWarnOffer(offer)}
                          className="nyaya-interactive h-9 px-4 rounded-md bg-[#14243A] hover:bg-[#1E3352] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          Generate CaseLink Verification Code
                          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      ) : (
                        <span className="text-[12px] text-[#7C8088]">
                          {msgCount === 0
                            ? "Send a message in chat before the citizen can accept."
                            : "Awaiting citizen satisfaction & acceptance in chat."}
                        </span>
                      )}
                    </div>

                    {chatOpen && (
                      <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-3">
                        <div className="text-[12px] text-[#555961]">
                          Pre-CaseLink Consultation Thread · Citizen remains
                          anonymous until CaseLink verification completes. Confirm
                          the exact per-hearing fee (INR{" "}
                          {Number(
                            resp.proposedFee ?? offer.proposedFee
                          ).toLocaleString("en-IN")}
                          ) and clarify questions here.
                        </div>

                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                          {msgs.length === 0 ? (
                            <p className="text-[13px] text-[#7C8088] py-2">
                              No messages yet. Introduce your legal approach and
                              confirm your fee terms below.
                            </p>
                          ) : (
                            msgs.map((m) => (
                              <div
                                key={m.id}
                                className={`p-3 rounded-lg text-[13px] border ${
                                  m.senderRole === "lawyer"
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
                          onSubmit={(e) => handleSendMessage(e, offer.id)}
                          className="flex gap-2"
                        >
                          <input
                            value={chatDrafts[offer.id] ?? ""}
                            onChange={(e) =>
                              setChatDrafts((p) => ({
                                ...p,
                                [offer.id]: e.target.value,
                              }))
                            }
                            placeholder="Discuss scope, clarify procedure & confirm per-hearing fee..."
                            className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                          />
                          <button
                            type="submit"
                            disabled={sendingChatId === offer.id}
                            className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" strokeWidth={1.6} />
                            Send
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Warning Popup Modal for Advocate Initiating CaseLink */}
      {caseLinkWarnOffer && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#9A742B]">
                <ShieldAlert className="w-5 h-5 shrink-0" strokeWidth={1.6} />
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                  CaseLink Creation & Fee Lock Warning
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCaseLinkWarnOffer(null)}
                className="p-1 text-[#7C8088] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="rounded-lg border border-[#E5C98B] bg-[#FAF6EC] p-3.5 text-[13px] text-[#15191F] space-y-1.5">
              <div className="font-medium">
                Locked Fee Schedule: INR{" "}
                {Number(
                  caseLinkWarnOffer.myResponse?.proposedFee ??
                    caseLinkWarnOffer.proposedFee
                ).toLocaleString("en-IN")}{" "}
                per hearing
              </div>
              <p className="text-[12px] text-[#555961]">
                This fee was decided with the citizen in pre-CaseLink
                consultation and will be permanently recorded on the workspace
                with zero hidden variations.
              </p>
            </div>

            <ul className="text-[13px] text-[#555961] space-y-1.5 list-disc pl-5">
              <li>
                Generating a CaseLink code initiates a formal private legal
                collaboration workspace once the citizen verifies all 5 matching
                details.
              </li>
              <li>
                The invitation code is single-use, hashed in storage, and
                permanently locks after 3 incorrect verification attempts.
              </li>
              <li>
                NYAY does not substitute for formal Vakalatnama, statutory court
                service, or Bar Council professional obligations.
              </li>
            </ul>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCaseLinkWarnOffer(null)}
                className="h-9 px-3.5 rounded-md border border-[#E5E2DA] text-[13px] cursor-pointer"
              >
                Cancel
              </button>
              <Link
                href={`/lawyer?offerId=${encodeURIComponent(
                  caseLinkWarnOffer.id
                )}&citizenCode=${encodeURIComponent(
                  caseLinkWarnOffer.citizenUniqueCode ?? ""
                )}&fee=${encodeURIComponent(
                  String(
                    caseLinkWarnOffer.myResponse?.proposedFee ??
                      caseLinkWarnOffer.proposedFee
                  )
                )}`}
                onClick={() => setCaseLinkWarnOffer(null)}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5"
              >
                Acknowledge & Issue Code
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
