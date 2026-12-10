"use client";

import React, { useState } from "react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";
import type { CaseTimelineEvent } from "@/types/nyaya";

export function CaseTimelineView({
  caseId,
  events,
  isClosed,
}: {
  caseId: string;
  events: CaseTimelineEvent[];
  isClosed: boolean;
}) {
  const { getProfile, appendTimelineCorrection } = useNyaya();
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const [correctionText, setCorrectionText] = useState("");

  const sorted = [...events].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  const handleCorrection = (e: React.FormEvent, targetId: string) => {
    e.preventDefault();
    if (!correctionText.trim()) return;
    appendTimelineCorrection(caseId, targetId, correctionText);
    setCorrectionText("");
    setCorrectingId(null);
  };

  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between border-b border-[#E5E2DA] pb-3">
        <div>
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Case timeline
          </h2>
          <p className="text-[13px] text-[#7C8088]">
            Immutable chronological audit trail. Corrections append a new entry.
          </p>
        </div>
        <span className="font-mono-meta text-[12px] text-[#7C8088] tabular-nums">
          {sorted.length} entries
        </span>
      </div>

      {sorted.length === 0 ? (
        <p className="py-4 text-[14px] text-[#7C8088]">
          No timeline events recorded yet.
        </p>
      ) : (
        <ol className="relative space-y-5 pl-5 before:absolute before:left-[3px] before:top-2 before:bottom-2 before:w-px before:bg-[#E5E2DA]">
          {sorted.map((ev) => {
            const actor = getProfile(ev.actorId);
            const isCorrecting = correctingId === ev.id;
            const dotColor =
              ev.eventType === "hearing_adjourned"
                ? "bg-[#9E2A2B]"
                : ev.eventType === "court_order_uploaded" ||
                  ev.eventType === "correction"
                ? "bg-[#9A742B]"
                : "bg-[#14243A]";

            return (
              <li key={ev.id} className="relative">
                <span
                  className={`absolute -left-5 top-2 w-[7px] h-[7px] rounded-full ${dotColor}`}
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-[12px] text-[#9A742B] capitalize font-medium">
                      {ev.eventType.replace(/_/g, " ")}
                    </span>
                    <span className="font-mono-meta text-[12px] text-[#7C8088] tabular-nums">
                      {formatDateTime(ev.createdAt)}
                    </span>
                  </div>
                  <p className="text-[14px] text-[#15191F] leading-relaxed">
                    {ev.eventDescription}
                  </p>
                  <div className="flex items-center justify-between gap-3 text-[12px] text-[#7C8088]">
                    <span>
                      {actor?.fullName ?? "System"} (
                      {actor?.role === "lawyer" ? "Counsel" : "Client"})
                    </span>
                    {!isClosed && ev.eventType !== "correction" && (
                      <button
                        type="button"
                        onClick={() =>
                          setCorrectingId(isCorrecting ? null : ev.id)
                        }
                        className="hover:text-[#15191F] cursor-pointer"
                      >
                        {isCorrecting ? "Cancel" : "Log correction"}
                      </button>
                    )}
                  </div>

                  {isCorrecting && (
                    <form
                      onSubmit={(e) => handleCorrection(e, ev.id)}
                      className="mt-2 p-3 rounded-lg bg-white border border-[#E5E2DA] space-y-2"
                    >
                      <input
                        required
                        value={correctionText}
                        onChange={(e) => setCorrectionText(e.target.value)}
                        placeholder="Append audit correction note..."
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="h-8 px-3 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer"
                        >
                          Append correction
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
