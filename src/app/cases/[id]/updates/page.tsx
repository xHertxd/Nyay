"use client";

import React, { use, useState } from "react";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import { CaseSubNav } from "@/components/caselink/CaseSubNav";
import { AccessRestricted } from "@/components/ui/AccessRestricted";
import { PriorityBadge, ReviewStatusBadge } from "@/components/ui/Badges";
import type { UpdatePriority } from "@/types/nyaya";

export default function CitizenCaseUpdatesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { state, activeUser, canAccessCase, getProfile, submitClientUpdate } =
    useNyaya();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState<UpdatePriority>("routine");
  const [attachmentId, setAttachmentId] = useState<string>("");
  const [submittedBanner, setSubmittedBanner] = useState(false);

  const caseItem = state.cases.find((c) => c.id === id);

  if (!caseItem || !canAccessCase(id, activeUser.id)) {
    return <AccessRestricted backHref="/cases" />;
  }

  const isClosed = caseItem.connectionStatus === "closed";
  const caseDocs = state.attachments.filter(
    (a) => a.caseId === id && !a.deletedAt
  );

  const updates = state.updates
    .filter((u) => u.caseId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clientSubmissions = updates.filter(
    (u) => u.updateType === "client_submission"
  );
  const lawyerUpdates = updates.filter(
    (u) => u.updateType !== "client_submission"
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || isClosed) return;
    submitClientUpdate(id, {
      title,
      content,
      priority,
      attachmentId: attachmentId || null,
    });
    setTitle("");
    setContent("");
    setPriority("routine");
    setAttachmentId("");
    setSubmittedBanner(true);
  };

  return (
    <div className="space-y-8 nyaya-enter">
      <CaseSubNav caseItem={caseItem} mode="citizen" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 nyaya-surface rounded-xl p-6 space-y-5">
          <div>
            <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
              Share an Update
            </h2>
            <p className="text-[13px] text-[#555961] mt-1 leading-relaxed">
              Submit found invoices, witness notes, address changes, or small
              clarifications.
            </p>
          </div>

          <div className="border-l-2 border-[#9A742B] pl-3 py-0.5 text-[12px] text-[#555961] flex items-start gap-2">
            <AlertCircle
              className="w-4 h-4 text-[#9A742B] shrink-0 mt-0.5"
              strokeWidth={1.5}
            />
            <span>
              Not an emergency service: Urgent classifications highlight items
              for counsel review, but do not guarantee immediate attention.
            </span>
          </div>

          {submittedBanner && (
            <div className="text-[13px] text-[#2D6A4F] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
              Update submitted to counsel.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "routine", label: "Routine", hint: "Normal hours" },
                  { id: "important", label: "Important", hint: "Timely review" },
                  { id: "urgent", label: "Urgent", hint: "Prompt review" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isClosed}
                  onClick={() => setPriority(opt.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    priority === opt.id
                      ? "border-[#14243A] bg-[#14243A] text-white"
                      : "border-[#E5E2DA] bg-[#F7F6F2] text-[#15191F]"
                  }`}
                >
                  <div className="text-[13px] font-medium">{opt.label}</div>
                  <div
                    className={`text-[11px] ${
                      priority === opt.id ? "text-white/75" : "text-[#7C8088]"
                    }`}
                  >
                    {opt.hint}
                  </div>
                </button>
              ))}
            </div>

            <input
              required
              disabled={isClosed}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Summary title"
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
            />

            <textarea
              required
              disabled={isClosed}
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Details for your advocate..."
              className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
            />

            <select
              disabled={isClosed}
              value={attachmentId}
              onChange={(e) => setAttachmentId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            >
              <option value="">Link uploaded document (optional)</option>
              {caseDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fileName} ({d.category})
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={isClosed}
              className="w-full h-10 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1E3352] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
              Submit update
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-3">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
              Your submitted updates ({clientSubmissions.length})
            </h2>
            {clientSubmissions.length === 0 ? (
              <p className="text-[13px] text-[#7C8088] py-3">
                No submissions yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {clientSubmissions.map((u) => (
                  <div key={u.id} className="py-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-4">
                        <PriorityBadge priority={u.priority} />
                        <ReviewStatusBadge status={u.reviewStatus} />
                      </div>
                      <span className="font-mono-meta text-[12px] text-[#7C8088]">
                        {formatDateTime(u.createdAt)}
                      </span>
                    </div>
                    <div className="text-[15px] font-medium text-[#15191F]">
                      {u.title}
                    </div>
                    <p className="text-[13px] text-[#555961] leading-relaxed">
                      {u.content}
                    </p>
                    {u.clarificationPrompt && (
                      <div className="border-l-2 border-[#9A742B] pl-3 text-[12px] text-[#15191F]">
                        Counsel question: {u.clarificationPrompt}
                      </div>
                    )}
                    {u.reviewedAt && (
                      <div className="text-[12px] text-[#2D6A4F]">
                        Reviewed by {getProfile(u.reviewedBy ?? "")?.fullName}{" "}
                        · {formatDateTime(u.reviewedAt)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2.5">
              Counsel updates & instructions
            </h2>
            {lawyerUpdates.length === 0 ? (
              <p className="text-[13px] text-[#7C8088] py-3">
                No updates issued by counsel yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {lawyerUpdates.map((u) => (
                  <div key={u.id} className="py-4 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="text-[#9A742B] capitalize font-medium">
                        {u.updateType.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono-meta text-[#7C8088]">
                        {formatDateTime(u.createdAt)}
                      </span>
                    </div>
                    <div className="text-[15px] font-medium text-[#15191F]">
                      {u.title}
                    </div>
                    <p className="text-[13px] text-[#555961] leading-relaxed">
                      {u.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
