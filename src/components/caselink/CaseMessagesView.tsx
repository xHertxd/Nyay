"use client";

import React, { useEffect, useState } from "react";
import { CheckCheck, FileText, Paperclip, Send } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import type { MessageKind } from "@/types/nyaya";

export function CaseMessagesView({
  caseId,
  mode,
  isClosed,
}: {
  caseId: string;
  mode: "citizen" | "lawyer";
  isClosed: boolean;
}) {
  const {
    state,
    activeUser,
    getProfile,
    sendCaseMessage,
    markCaseMessagesRead,
  } = useNyaya();

  const [text, setText] = useState("");
  const [kind, setKind] = useState<MessageKind>("ordinary");
  const [selectedAttachmentIds, setSelectedAttachmentIds] = useState<string[]>(
    []
  );
  const [attachPickerOpen, setAttachPickerOpen] = useState(false);

  const messages = state.messages
    .filter((m) => m.caseId === caseId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const caseDocs = state.attachments.filter(
    (a) => a.caseId === caseId && !a.deletedAt
  );

  useEffect(() => {
    markCaseMessagesRead(caseId);
  }, [caseId, messages.length, markCaseMessagesRead]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isClosed) return;
    sendCaseMessage(caseId, {
      message: text,
      messageKind: kind,
      attachmentIds: selectedAttachmentIds,
    });
    setText("");
    setSelectedAttachmentIds([]);
    setAttachPickerOpen(false);
  };

  const toggleDoc = (docId: string) => {
    setSelectedAttachmentIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  return (
    <div className="nyaya-surface rounded-xl overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-[#E5E2DA] flex items-center justify-between">
        <div>
          <h2 className="text-[15px] font-medium text-[#15191F]">
            Case messages
          </h2>
          <p className="text-[12px] text-[#7C8088]">
            Official updates and instructions are marked separately from
            ordinary messages
          </p>
        </div>
        <span className="font-mono-meta text-[12px] text-[#7C8088] tabular-nums">
          {messages.length}
        </span>
      </div>

      <div className="divide-y divide-[#E5E2DA] bg-white min-h-[300px] max-h-[500px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-12 text-center text-[14px] text-[#7C8088]">
            No messages yet.
          </div>
        ) : (
          messages.map((msg) => {
            const sender = getProfile(msg.senderId);
            const isMine = msg.senderId === activeUser.id;
            const isOfficial =
              msg.messageKind === "official_update" ||
              msg.messageKind === "instruction";

            const kindLabel =
              msg.messageKind === "official_update"
                ? "Official case update"
                : msg.messageKind === "instruction"
                ? "Counsel instruction"
                : msg.messageKind === "document_response"
                ? "Document response"
                : "Message";

            const linkedDocs = caseDocs.filter((d) =>
              msg.attachmentIds.includes(d.id)
            );

            return (
              <div
                key={msg.id}
                className={`px-5 py-4 space-y-2 ${
                  isOfficial ? "bg-[#F5F0E3]/40 border-l-2 border-l-[#9A742B]" : ""
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#15191F]">
                      {sender?.fullName ?? "Participant"}
                    </span>
                    <span
                      className={
                        isOfficial ? "text-[#9A742B] font-medium" : "text-[#7C8088]"
                      }
                    >
                      · {kindLabel}
                    </span>
                  </div>
                  <span className="font-mono-meta text-[#7C8088] tabular-nums">
                    {formatDateTime(msg.createdAt)}
                  </span>
                </div>

                <p className="text-[14px] text-[#15191F] leading-relaxed whitespace-pre-wrap">
                  {msg.message}
                </p>

                {linkedDocs.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {linkedDocs.map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[12px] text-[#15191F]"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
                        {d.fileName}
                      </span>
                    ))}
                  </div>
                )}

                {isMine && (
                  <div className="flex items-center gap-1 text-[11px] text-[#7C8088]">
                    <CheckCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {msg.readAt
                      ? `Read ${formatDateTime(msg.readAt)}`
                      : "Delivered"}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {isClosed ? (
        <div className="px-5 py-3.5 bg-[#F7F6F2] border-t border-[#E5E2DA] text-[13px] text-[#7C8088]">
          Messaging disabled — connection closed.
        </div>
      ) : (
        <form
          onSubmit={handleSend}
          className="p-4 bg-[#F7F6F2] border-t border-[#E5E2DA] space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              {(mode === "lawyer"
                ? [
                    { id: "ordinary", label: "Ordinary message" },
                    { id: "official_update", label: "Official update" },
                    { id: "instruction", label: "Instruction" },
                  ]
                : [
                    { id: "ordinary", label: "Ordinary message" },
                    { id: "document_response", label: "Document response" },
                  ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setKind(opt.id as MessageKind)}
                  className={`cursor-pointer ${
                    kind === opt.id
                      ? "text-[#15191F] font-medium underline underline-offset-4"
                      : "text-[#7C8088] hover:text-[#15191F]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAttachPickerOpen((v) => !v)}
              className="text-[12px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1 cursor-pointer"
            >
              <Paperclip className="w-3.5 h-3.5" strokeWidth={1.5} />
              Attach ({selectedAttachmentIds.length})
            </button>
          </div>

          {attachPickerOpen && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {caseDocs.map((d) => {
                const checked = selectedAttachmentIds.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleDoc(d.id)}
                    className={`px-2.5 py-1 rounded text-[12px] border cursor-pointer ${
                      checked
                        ? "bg-[#14243A] text-white border-[#14243A]"
                        : "bg-white text-[#555961] border-[#E5E2DA]"
                    }`}
                  >
                    {d.fileName}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                mode === "lawyer"
                  ? "Write a case message or official update..."
                  : "Write a message or reply to a request..."
              }
              className="flex-1 p-3 rounded-lg border border-[#E5E2DA] bg-white text-[14px] resize-none"
            />
            <button
              type="submit"
              className="h-10 sm:h-auto px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#1E3352] cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              Send
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
