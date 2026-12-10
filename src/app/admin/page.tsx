"use client";

import React, { useState } from "react";
import { Check, ShieldCheck, X } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";

interface PendingCredential {
  id: string;
  lawyerName: string;
  barCouncil: string;
  enrolmentNo: string;
  submittedAt: string;
  status: "pending" | "approved" | "rejected";
}

export default function AdminDashboardPage() {
  const { state } = useNyaya();

  const [queue, setQueue] = useState<PendingCredential[]>([
    {
      id: "cred-1",
      lawyerName: "Adv. Siddharth Kulkarni",
      barCouncil: "Bar Council of Maharashtra & Goa",
      enrolmentNo: "MAH/3188/2016",
      submittedAt: "2026-12-04T11:20:00Z",
      status: "pending",
    },
    {
      id: "cred-2",
      lawyerName: "Adv. Kavita Subramanian",
      barCouncil: "Bar Council of Tamil Nadu & Puducherry",
      enrolmentNo: "MS/2049/2019",
      submittedAt: "2026-12-05T09:10:00Z",
      status: "pending",
    },
  ]);

  const [auditLogs, setAuditLogs] = useState<
    { id: string; action: string; timestamp: string }[]
  >([
    {
      id: "log-1",
      action:
        "Verified Bar Council record D/2847/2014 for Adv. Vikramaditya Rao (Demo Seed).",
      timestamp: "2026-11-12T09:00:00Z",
    },
  ]);

  const handleDecision = (
    credId: string,
    decision: "approved" | "rejected"
  ) => {
    const item = queue.find((q) => q.id === credId);
    if (!item) return;
    setQueue((prev) =>
      prev.map((q) => (q.id === credId ? { ...q, status: decision } : q))
    );
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action: `Admin ${decision} credential review for ${item.lawyerName} (${item.enrolmentNo}).`,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  return (
    <div className="space-y-8 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-1.5">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
          Platform Governance · Admin Console
        </div>
        <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
          Verification & audit governance
        </h1>
        <p className="text-[14px] text-[#435166]">
          Review advocate Bar Council credentials, monitor CaseLink workspaces,
          and inspect immutable administrative audit logs.
        </p>
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Registered profiles", value: state.profiles.length },
          { label: "Legal requests", value: state.requests.length },
          { label: "CaseLink workspaces", value: state.cases.length },
          {
            label: "Pending verifications",
            value: queue.filter((q) => q.status === "pending").length,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="nyaya-surface rounded-xl p-4 sm:p-5 nyaya-shadow-sm"
          >
            <div className="text-[13px] text-[#6F7B8C]">{s.label}</div>
            <div className="text-[28px] font-medium text-[#0F1E33] tabular-nums mt-1">
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* Credential Review Queue */}
      <section className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
        <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
          Lawyer credential verification queue
        </h2>

        <div className="divide-y divide-[#0F1E33]/8">
          {queue.map((item) => (
            <div
              key={item.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-[15px] font-medium text-[#0F1E33]">
                  {item.lawyerName}
                </div>
                <div className="text-[13px] text-[#435166]">
                  {item.barCouncil} ·{" "}
                  <span className="font-mono-meta">{item.enrolmentNo}</span>
                </div>
                <div className="text-[11px] font-mono-meta text-[#6F7B8C]">
                  Submitted {formatDateTime(item.submittedAt)}
                </div>
              </div>

              {item.status === "pending" ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDecision(item.id, "approved")}
                    className="h-9 px-3.5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision(item.id, "rejected")}
                    className="h-9 px-3.5 rounded-lg border border-[#9E2A2B]/30 bg-[#FCEDEE] text-[#9E2A2B] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                    Reject
                  </button>
                </div>
              ) : (
                <span
                  className={`px-3 py-1 rounded-md text-[12px] font-medium capitalize ${
                    item.status === "approved"
                      ? "bg-[#ECF5F0] text-[#1E6B47]"
                      : "bg-[#FCEDEE] text-[#9E2A2B]"
                  }`}
                >
                  {item.status}
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Immutable Audit Logs */}
      <section className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
        <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
          Administrative audit log
        </h2>
        <div className="space-y-2.5">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/8 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
            >
              <span className="text-[#0F1E33]">{log.action}</span>
              <span className="font-mono-meta text-[11px] text-[#6F7B8C] shrink-0">
                {formatDateTime(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
