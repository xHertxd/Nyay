"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, FolderLock, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { DEMO_USERS } from "@/lib/demo-seed";
import { formatDate } from "@/lib/format";

export default function LawyerDiscoverPage() {
  const { state, activeUser, switchActiveUser, recordLawyerSwipe } = useNyaya();

  const lawyerId =
    activeUser.role === "lawyer" ? activeUser.id : DEMO_USERS.lawyer;

  const queue = state.requests.filter(
    (req) =>
      req.status === "open" &&
      !state.interests.some(
        (i) => i.requestId === req.id && i.lawyerId === lawyerId
      )
  );

  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exitDirection, setExitDirection] = useState<"left" | "right" | null>(
    null
  );
  const [coverNote, setCoverNote] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const currentCard = queue[0];
  const nextCard = queue[1];

  const commitSwipe = useCallback(
    (direction: "left" | "right") => {
      if (!currentCard || exitDirection) return;
      if (activeUser.role !== "lawyer") {
        switchActiveUser(DEMO_USERS.lawyer);
      }

      setExitDirection(direction);
      const decision = direction === "right" ? "interested" : "passed";
      const note = coverNote;
      const targetId = currentCard.id;

      window.setTimeout(() => {
        recordLawyerSwipe(targetId, decision, note);
        setExitDirection(null);
        setDragOffset({ x: 0, y: 0 });
        setCoverNote("");
        setToastMsg(
          decision === "interested"
            ? "Interest recorded. CaseLink opens only if the citizen accepts."
            : "Passed."
        );
      }, 220);
    },
    [
      currentCard,
      exitDirection,
      activeUser.role,
      switchActiveUser,
      coverNote,
      recordLawyerSwipe,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitSwipe("left");
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitSwipe("right");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commitSwipe]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      (e.target as HTMLElement).closest("textarea, button, a, input") ||
      exitDirection
    ) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = (e.clientY - dragStartRef.current.y) * 0.2;
    setDragOffset({ x: dx, y: dy });
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartRef.current = null;
    if (dragOffset.x > 105) {
      commitSwipe("right");
    } else if (dragOffset.x < -105) {
      commitSwipe("left");
    } else {
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const rotation = Math.max(-7, Math.min(7, dragOffset.x * 0.03));
  const interestStrength = Math.min(1, Math.max(0, dragOffset.x / 110));
  const passStrength = Math.min(1, Math.max(0, -dragOffset.x / 110));

  const cardTransform =
    exitDirection === "right"
      ? "translate3d(420px, 12px, 0) rotate(8deg)"
      : exitDirection === "left"
      ? "translate3d(-420px, 12px, 0) rotate(-8deg)"
      : `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${rotation}deg)`;

  return (
    <div className="max-w-2xl mx-auto space-y-6 nyaya-enter">
      <div className="flex items-end justify-between gap-4 border-b border-[#E5E2DA] pb-4">
        <div>
          <h1 className="font-editorial text-[28px] font-normal text-[#15191F]">
            Discovery queue
          </h1>
          <p className="text-[13px] text-[#7C8088]">
            Anonymised citizen briefs · {queue.length} remaining
          </p>
        </div>
        <Link
          href="/lawyer"
          className="text-[13px] text-[#555961] hover:text-[#15191F] inline-flex items-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
          Advocate hub
        </Link>
      </div>

      {toastMsg && (
        <div className="border-l-2 border-[#2D6A4F] pl-3 py-1 text-[13px] text-[#2D6A4F] flex items-center justify-between gap-3">
          <span>{toastMsg}</span>
          <Link href="/citizen" className="font-medium underline underline-offset-4">
            Citizen decision
          </Link>
        </div>
      )}

      {!currentCard ? (
        <div className="nyaya-surface rounded-xl p-10 text-center space-y-3">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Queue complete
          </h2>
          <p className="text-[14px] text-[#555961]">
            You have reviewed all open anonymised requests.
          </p>
          <div className="pt-2">
            <Link
              href="/lawyer"
              className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
            >
              Return to Advocate Hub
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative min-h-[380px] select-none">
            {nextCard && (
              <div
                aria-hidden
                className="absolute inset-x-3 top-2.5 bottom-0 rounded-xl bg-[#EFEDE7] border border-[#E5E2DA] pointer-events-none"
              />
            )}

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                transform: cardTransform,
                opacity: exitDirection ? 0 : 1,
                transition: isDragging
                  ? "none"
                  : "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)",
                touchAction: "pan-y",
              }}
              className="relative nyaya-surface rounded-xl p-6 sm:p-8 nyaya-shadow-float cursor-grab active:cursor-grabbing space-y-6"
            >
              {interestStrength > 0.15 && (
                <div
                  style={{ opacity: interestStrength }}
                  className="pointer-events-none absolute top-6 right-6 text-[12px] font-medium text-[#2D6A4F] border border-[#2D6A4F]/40 bg-[#EEF5F1] px-2.5 py-1 rounded-md"
                >
                  Express interest
                </div>
              )}
              {passStrength > 0.15 && (
                <div
                  style={{ opacity: passStrength }}
                  className="pointer-events-none absolute top-6 left-6 text-[12px] font-medium text-[#9E2A2B] border border-[#9E2A2B]/40 bg-[#FBF0F0] px-2.5 py-1 rounded-md"
                >
                  Pass
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DA] pb-3 text-[12px] text-[#7C8088]">
                <span>
                  {currentCard.category} · {currentCard.jurisdictionCity}
                </span>
                <span className="font-mono-meta">
                  {currentCard.urgency === "time_sensitive"
                    ? "Time-sensitive · "
                    : ""}
                  {formatDate(currentCard.createdAt)}
                </span>
              </div>

              <div className="space-y-2.5">
                <h2 className="font-editorial text-[26px] leading-snug font-normal text-[#15191F]">
                  {currentCard.title}
                </h2>
                <div className="text-[13px] text-[#7C8088]">
                  Forum: {currentCard.courtForum}
                </div>
                <p className="text-[15px] leading-[1.65] text-[#555961] pt-1">
                  {currentCard.anonymisedSummary}
                </p>
              </div>

              <div className="flex items-start gap-2 text-[12px] text-[#7C8088] border-t border-[#E5E2DA] pt-4">
                <FolderLock className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  Identity and private facts stay hidden until the citizen
                  accepts your interest.
                </span>
              </div>

              <textarea
                rows={2}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Optional note on relevant forum experience..."
                className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] text-[#15191F] resize-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => commitSwipe("left")}
              className="flex-1 h-11 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#FBF0F0] hover:text-[#9E2A2B] text-[#555961] text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
              Pass
            </button>
            <button
              type="button"
              onClick={() => commitSwipe("right")}
              className="flex-1 h-11 rounded-lg bg-[#14243A] hover:bg-[#1E3352] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" strokeWidth={1.6} />
              Express interest
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
