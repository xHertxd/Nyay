"use client";

import React, { use, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { AccessRestricted } from "@/components/ui/AccessRestricted";
import { PriorityBadge, ReviewStatusBadge } from "@/components/ui/Badges";
import type { UpdatePriority, UpdateType } from "@/types/nyaya";

export default function LawyerCaseUpdatesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const {
    state,
    activeUser,
    isCaseLawyer,
    reviewClientUpdate,
    postLawyerUpdate,
  } = useNyaya();

  const [updateType, setUpdateType] =
    useState<Extract<UpdateType, "lawyer_update" | "instruction" | "document_request">>(
      "lawyer_update"
    );
  const [priority, setPriority] = useState<UpdatePriority>("important");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [clarifyId, setClarifyId] = useState<string | null>(null);
  const [clarifyText, setClarifyText] = useState("");
  const [postedMsg, setPostedMsg] = useState(false);

  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !isCaseLawyer(id, activeUser.id)) {
    return <AccessRestricted backHref="/lawyer/cases" />;
  }

  const isClosed = caseItem.connectionStatus === "closed";
  const allUpdates = state.updates
    .filter((u) => u.caseId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clientSubmissions = allUpdates.filter(
    (u) => u.updateType === "client_submission"
  );

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || isClosed) return;
    postLawyerUpdate(id, { updateType, priority, title, content });
    setTitle("");
    setContent("");
    setPostedMsg(true);
  };

  return (
    <div className="space-y-6 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="lawyer" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Client Submissions Review Queue */}
        <div className="lg:col-span-7 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
          <div>
            <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
              Client submissions · Share an Update ({clientSubmissions.length})
            </h2>
            <p className="text-[13px] text-[#6F7B8C]">
              Mark submissions reviewed, request clarification, attach them to
              the permanent timeline, or convert into a formal update.
            </p>
          </div>

          {clientSubmissions.length === 0 ? (
            <div className="py-6 text-[14px] text-[#6F7B8C]">
              No client submissions received yet.
            </div>
          ) : (
            <div className="space-y-4">
              {clientSubmissions.map((u) => (
                <div
                  key={u.id}
                  className="rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={u.priority} />
                      <ReviewStatusBadge status={u.reviewStatus} />
                    </div>
                    <span className="font-mono-meta text-[11px] text-[#6F7B8C]">
                      {formatDateTime(u.createdAt)}
                    </span>
                  </div>

                  <div className="text-[15px] font-medium text-[#0F1E33]">
                    {u.title}
                  </div>
                  <p className="text-[13px] text-[#435166] leading-relaxed">
                    {u.content}
                  </p>

                  {!isClosed && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#0F1E33]/8">
                      <button
                        type="button"
                        onClick={() => reviewClientUpdate(u.id, "reviewed")}
                        className="h-8 px-2.5 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium cursor-pointer"
                      >
                        Mark reviewed
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewClientUpdate(u.id, "attached_to_timeline")
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#0F1E33]/14 bg-white hover:bg-[#F3EFE6] text-[12px] text-[#0F1E33] cursor-pointer"
                      >
                        Attach to timeline
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewClientUpdate(u.id, "converted_to_update")
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#0F1E33]/14 bg-white hover:bg-[#F3EFE6] text-[12px] text-[#0F1E33] cursor-pointer"
                      >
                        Convert to formal update
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setClarifyId(clarifyId === u.id ? null : u.id)
                        }
                        className="h-8 px-2.5 rounded-lg border border-[#9A580A]/30 bg-[#FBF2E4] text-[12px] text-[#9A580A] cursor-pointer"
                      >
                        Request clarification
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewClientUpdate(u.id, "archived")}
                        className="h-8 px-2.5 rounded-lg text-[12px] text-[#6F7B8C] hover:text-[#0F1E33] cursor-pointer"
                      >
                        Archive
                      </button>
                    </div>
                  )}

                  {clarifyId === u.id && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        reviewClientUpdate(
                          u.id,
                          "clarification_requested",
                          clarifyText
                        );
                        setClarifyText("");
                        setClarifyId(null);
                      }}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        required
                        value={clarifyText}
                        onChange={(e) => setClarifyText(e.target.value)}
                        placeholder="Ask client a clarifying question..."
                        className="flex-1 h-9 px-3 rounded-lg border border-[#0F1E33]/15 bg-white text-[13px]"
                      />
                      <button
                        type="submit"
                        className="h-9 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium cursor-pointer"
                      >
                        Send
                      </button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Post Progress Update / Instruction / Document Request */}
        <div className="lg:col-span-5 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
          <div>
            <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
              Issue update or instruction
            </h2>
            <p className="text-[13px] text-[#6F7B8C]">
              Notifies the client immediately and records an event in the case
              timeline.
            </p>
          </div>

          {postedMsg && (
            <div className="rounded-xl border border-[#1E6B47]/25 bg-[#ECF5F0] px-4 py-3 text-[13px] text-[#1E6B47] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              Published to client dashboard and timeline.
            </div>
          )}

          <form onSubmit={handlePost} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Entry type
              </label>
              <select
                disabled={isClosed}
                value={updateType}
                onChange={(e) =>
                  setUpdateType(
                    e.target.value as Extract<
                      UpdateType,
                      "lawyer_update" | "instruction" | "document_request"
                    >
                  )
                }
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              >
                <option value="lawyer_update">Case progress update</option>
                <option value="instruction">Share client instruction</option>
                <option value="document_request">
                  Request document from client
                </option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Priority
              </label>
              <select
                disabled={isClosed}
                value={priority}
                onChange={(e) => setPriority(e.target.value as UpdatePriority)}
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              >
                <option value="routine">Routine</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Title
              </label>
              <input
                required
                disabled={isClosed}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Upload signed affidavit before 15 Dec"
                className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#0F1E33] mb-1">
                Details
              </label>
              <textarea
                required
                disabled={isClosed}
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Clear action steps, filing details, or progress notes..."
                className="w-full p-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px]"
              />
            </div>

            <button
              type="submit"
              disabled={isClosed}
              className="w-full h-10 rounded-lg bg-[#0F1E33] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1A2F4D] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" strokeWidth={1.5} />
              Publish to client
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
