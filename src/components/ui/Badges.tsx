"use client";

import React from "react";
import type {
  CaseStatus,
  ConnectionStatus,
  DateConfirmation,
  DateSource,
  ReviewStatus,
  UpdatePriority,
} from "@/types/nyaya";

export function StatusPill({ status }: { status: CaseStatus | string }) {
  const dotColor =
    status === "Adjourned"
      ? "bg-[#9E2A2B]"
      : status === "Active" || status === "Resolved"
      ? "bg-[#2D6A4F]"
      : status === "Onboarding" || status === "Reserved for Order"
      ? "bg-[#9A742B]"
      : status === "Closed"
      ? "bg-[#7C8088]"
      : "bg-[#14243A]";

  const textColor =
    status === "Adjourned"
      ? "text-[#9E2A2B]"
      : status === "Closed"
      ? "text-[#7C8088]"
      : "text-[#15191F]";

  return (
    <span
      className={`inline-flex items-center gap-2 text-[13px] font-medium ${textColor}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {status}
    </span>
  );
}

export function ConnectionStatusBadge({ status }: { status: ConnectionStatus }) {
  if (status === "onboarding") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8F530B]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9A742B]" />
        Onboarding pending
      </span>
    );
  }
  if (status === "closed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-[#7C8088]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#7C8088]" />
        Archived
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2D6A4F]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F]" />
      Active connection
    </span>
  );
}

export function DateVerificationBadges({
  confirmation,
  source,
}: {
  confirmation: DateConfirmation | null;
  source: DateSource | null;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
      {confirmation && (
        <span
          className={`inline-flex items-center gap-1.5 font-medium ${
            confirmation === "confirmed" ? "text-[#2D6A4F]" : "text-[#8F530B]"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              confirmation === "confirmed" ? "bg-[#2D6A4F]" : "bg-[#9A742B]"
            }`}
          />
          {confirmation === "confirmed" ? "Confirmed date" : "Tentative date"}
        </span>
      )}
      {source && (
        <span className="text-[#555961]">
          {source === "court_order_supported"
            ? "Supported by court document"
            : "Entered by counsel"}
        </span>
      )}
    </div>
  );
}

export function PriorityBadge({ priority }: { priority: UpdatePriority }) {
  if (priority === "urgent") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#9E2A2B]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9E2A2B]" />
        Urgent
      </span>
    );
  }
  if (priority === "important") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#8F530B]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#9A742B]" />
        Important
      </span>
    );
  }
  return <span className="text-[12px] text-[#7C8088]">Routine</span>;
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const map: Record<ReviewStatus, { label: string; color: string }> = {
    submitted: {
      label: "Received · Pending review",
      color: "text-[#555961]",
    },
    reviewed: {
      label: "Reviewed by counsel",
      color: "text-[#2D6A4F]",
    },
    clarification_requested: {
      label: "Clarification requested",
      color: "text-[#8F530B]",
    },
    attached_to_timeline: {
      label: "Attached to timeline",
      color: "text-[#14243A]",
    },
    converted_to_update: {
      label: "Formal case update",
      color: "text-[#2D6A4F]",
    },
    archived: {
      label: "Archived",
      color: "text-[#7C8088]",
    },
  };
  const cfg = map[status];
  return <span className={`text-[12px] font-medium ${cfg.color}`}>{cfg.label}</span>;
}
