"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Send, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";

export function ForumDmDrawer({
  open,
  onClose,
  otherUserId,
  postId,
  defaultAnonymous = false,
}: {
  open: boolean;
  onClose: () => void;
  otherUserId: string | null;
  postId?: string | null;
  defaultAnonymous?: boolean;
}) {
  const {
    state,
    activeUser,
    getProfile,
    sendForumDirectMessage,
    markForumDmRead,
  } = useNyaya();

  const [text, setText] = useState("");
  const [maskAsAnonymous, setMaskAsAnonymous] = useState(defaultAnonymous);

  useEffect(() => {
    setMaskAsAnonymous(defaultAnonymous);
  }, [defaultAnonymous, otherUserId]);

  useEffect(() => {
    if (open && otherUserId) {
      markForumDmRead(otherUserId);
    }
  }, [open, otherUserId, markForumDmRead]);

  if (!open || !otherUserId) return null;

  const otherProfile = getProfile(otherUserId);
  const relatedPost = postId
    ? state.forumPosts.find((p) => p.id === postId)
    : undefined;

  const thread = state.forumDms
    .filter(
      (d) =>
        (d.senderId === activeUser.id && d.recipientId === otherUserId) ||
        (d.senderId === otherUserId && d.recipientId === activeUser.id)
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  // If active user is a lawyer and the citizen sent masked messages, keep citizen anonymous
  const otherSentMasked = thread.some(
    (m) => m.senderId === otherUserId && m.senderMaskedAsAnonymous
  );
  const displayOtherName =
    otherProfile?.role === "citizen" && otherSentMasked
      ? "Anonymous OP"
      : otherProfile?.fullName ?? "User";

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    sendForumDirectMessage({
      recipientId: otherUserId,
      message: text,
      postId: postId ?? null,
      maskAsAnonymous:
        activeUser.role === "citizen" ? maskAsAnonymous : false,
    });
    setText("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex justify-end">
      <div className="bg-white w-full max-w-md h-full border-l border-[#E5E2DA] flex flex-col nyaya-shadow-float">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E2DA] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12px] text-[#9A742B] font-medium">
              Direct message
            </div>
            <div className="text-[16px] font-medium text-[#15191F] truncate">
              {displayOtherName}
            </div>
            {otherProfile?.role === "lawyer" && (
              <div className="font-mono-meta text-[11px] text-[#7C8088]">
                {otherProfile.barCouncilId} · {otherProfile.city}
              </div>
            )}
            {relatedPost && (
              <div className="text-[11px] text-[#7C8088] truncate mt-0.5">
                Re: {relatedPost.title}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#7C8088] hover:bg-[#F7F6F2] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Privacy & CaseLink Notice */}
        <div className="px-5 py-2.5 bg-[#F7F6F2] border-b border-[#E5E2DA] text-[12px] text-[#555961] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
            Pre-engagement DM
          </span>
          {activeUser.role === "citizen" && (
            <Link
              href="/citizen"
              onClick={onClose}
              className="text-[#15191F] font-medium hover:text-[#9A742B] inline-flex items-center gap-1"
            >
              Open CaseLink
              <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
            </Link>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {thread.length === 0 ? (
            <div className="py-12 text-center text-[13px] text-[#7C8088] space-y-1">
              <p>Start a private direct message with {displayOtherName}.</p>
              <p className="text-[12px]">
                DMs do not create an advocate–client relationship or expose
                CaseLink files.
              </p>
            </div>
          ) : (
            thread.map((m) => {
              const isMine = m.senderId === activeUser.id;
              const senderName = isMine
                ? m.senderMaskedAsAnonymous
                  ? "You (Anonymous OP)"
                  : "You"
                : m.senderMaskedAsAnonymous
                ? "Anonymous OP"
                : otherProfile?.fullName ?? "User";

              return (
                <div
                  key={m.id}
                  className={`space-y-1 ${isMine ? "text-right" : "text-left"}`}
                >
                  <div className="text-[11px] text-[#7C8088]">
                    {senderName} ·{" "}
                    <span className="font-mono-meta">
                      {formatDateTime(m.createdAt)}
                    </span>
                  </div>
                  <div
                    className={`inline-block text-left max-w-[85%] rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed ${
                      isMine
                        ? "bg-[#14243A] text-white"
                        : "bg-[#F7F6F2] border border-[#E5E2DA] text-[#15191F]"
                    }`}
                  >
                    {m.message}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-4 border-t border-[#E5E2DA] bg-[#F7F6F2] space-y-2.5"
        >
          {activeUser.role === "citizen" && (
            <label className="flex items-center gap-2 text-[12px] text-[#555961] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={maskAsAnonymous}
                onChange={(e) => setMaskAsAnonymous(e.target.checked)}
                className="accent-[#14243A]"
              />
              Send as Anonymous OP (hide my name in this DM)
            </label>
          )}
          <div className="flex gap-2">
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Message ${displayOtherName}...`}
              className="flex-1 p-2.5 rounded-lg border border-[#E5E2DA] bg-white text-[13px] resize-none"
            />
            <button
              type="submit"
              className="px-3.5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center justify-center hover:bg-[#1E3352] cursor-pointer"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
