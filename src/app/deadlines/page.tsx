"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
} from "lucide-react";

interface DeadlineItem {
  id: string;
  userId: string;
  ownerName: string;
  caseId: string | null;
  caseReference: string | null;
  caseTitle: string | null;
  title: string;
  deadlineType:
    | "hearing"
    | "filing"
    | "document_submission"
    | "lawyer_task"
    | "follow_up";
  dueDate: string;
  certainty: "confirmed" | "estimate";
  status: "upcoming" | "completed" | "overdue";
  remindDaysBefore: number;
  remindBothParties: boolean;
  reminderDue: boolean;
  daysRemaining: number;
  notes: string;
  isOwner: boolean;
}

interface CaseOption {
  id: string;
  caseReference: string;
  title: string;
}

const DEADLINE_TYPE_LABELS: Record<DeadlineItem["deadlineType"], string> = {
  hearing: "Hearing date",
  filing: "Filing deadline",
  document_submission: "Document submission",
  lawyer_task: "Lawyer-requested task",
  follow_up: "Follow-up date",
};

export default function DeadlinesPage() {
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<
    "all" | "confirmed" | "estimate" | "alerts" | "completed"
  >("all");

  // Creation form state
  const [title, setTitle] = useState("");
  const [deadlineType, setDeadlineType] =
    useState<DeadlineItem["deadlineType"]>("hearing");
  const [dueDate, setDueDate] = useState("");
  const [certainty, setCertainty] = useState<"confirmed" | "estimate">(
    "estimate"
  );
  const [remindDaysBefore, setRemindDaysBefore] = useState(3);
  const [caseId, setCaseId] = useState("");
  const [remindBothParties, setRemindBothParties] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/deadlines", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in to manage Legal Deadline Guardian.");
        return;
      }
      setError(null);
      setDeadlines(data.deadlines ?? []);
      setCases(data.cases ?? []);
    } catch {
      setError("Could not reach Deadline Guardian service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/deadlines", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Sign in to manage Legal Deadline Guardian.");
          return;
        }
        setError(null);
        setDeadlines(data.deadlines ?? []);
        setCases(data.cases ?? []);
      })
      .catch(() => {
        if (active) setError("Could not reach Deadline Guardian service.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/deadlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          deadlineType,
          dueDate,
          certainty,
          remindDaysBefore,
          caseId: caseId || null,
          remindBothParties: Boolean(caseId && remindBothParties),
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to add deadline.");
        return;
      }
      setTitle("");
      setDueDate("");
      setNotes("");
      await loadData();
    } catch {
      setError("Network error while saving deadline.");
    } finally {
      setSaving(false);
    }
  };

  const updateDeadline = async (
    id: string,
    patch: { status?: string; certainty?: string }
  ) => {
    try {
      const res = await fetch("/api/deadlines", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      if (res.ok) {
        await loadData();
      }
    } catch {
      // ignore transient error
    }
  };

  const deleteDeadline = async (id: string) => {
    try {
      const res = await fetch(`/api/deadlines?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadData();
      }
    } catch {
      // ignore transient error
    }
  };

  const dueAlerts = useMemo(
    () => deadlines.filter((d) => d.reminderDue && d.status !== "completed"),
    [deadlines]
  );

  const filteredDeadlines = useMemo(() => {
    return deadlines.filter((d) => {
      if (filter === "confirmed") return d.certainty === "confirmed";
      if (filter === "estimate") return d.certainty === "estimate";
      if (filter === "alerts") return d.reminderDue || d.status === "overdue";
      if (filter === "completed") return d.status === "completed";
      return true;
    });
  }, [deadlines, filter]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5" strokeWidth={1.5} />
            Legal Deadline Guardian · Confirmed vs Estimate
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Deadline Guardian
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Track hearing dates, filing deadlines, document submissions,
            lawyer-requested tasks, and follow-ups. Clearly separates{" "}
            <strong className="font-medium text-[#0F1E33]">confirmed</strong>{" "}
            dates from{" "}
            <strong className="font-medium text-[#0F1E33]">estimates</strong>,
            and notifies both parties on linked CaseLink matters.
          </p>
        </div>

        <Link
          href="/analyze"
          className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center w-fit"
        >
          Extract dates from a document
        </Link>
      </div>

      {/* Active Reminder Banner */}
      {dueAlerts.length > 0 && (
        <div className="rounded-xl bg-[#FBF2E4] border border-[#9A580A]/25 p-4 flex items-start gap-3">
          <BellRing className="w-5 h-5 text-[#9A580A] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div className="space-y-1 text-[13px] text-[#7D4707]">
            <div className="font-medium">
              {dueAlerts.length} reminder{dueAlerts.length > 1 ? "s" : ""} inside
              your alert window
            </div>
            <ul className="space-y-0.5 text-[12px]">
              {dueAlerts.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <span className="font-medium text-[#0F1E33]">{a.title}</span>{" "}
                  ({a.certainty === "confirmed" ? "Confirmed" : "Estimate"} ·{" "}
                  {a.daysRemaining < 0
                    ? `${Math.abs(a.daysRemaining)} day(s) overdue`
                    : a.daysRemaining === 0
                    ? "Due today"
                    : `In ${a.daysRemaining} day(s)`}
                  )
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Add Deadline Form */}
      <form
        onSubmit={handleCreate}
        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
      >
        <div className="text-[14px] font-medium text-[#0F1E33] flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
          Add a legal deadline or task reminder
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 space-y-1">
            <label className="text-[12px] text-[#435166]">Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., File rejoinder before Consumer Commission"
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-4 space-y-1">
            <label className="text-[12px] text-[#435166]">Deadline type</label>
            <select
              value={deadlineType}
              onChange={(e) =>
                setDeadlineType(e.target.value as DeadlineItem["deadlineType"])
              }
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            >
              {Object.entries(DEADLINE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-[12px] text-[#435166]">Due date *</label>
            <input
              required
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-4 space-y-1">
            <label className="text-[12px] text-[#435166]">
              Date certainty (distinction)
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCertainty("confirmed")}
                className={`h-10 rounded-lg border text-[12px] font-medium cursor-pointer ${
                  certainty === "confirmed"
                    ? "bg-[#E6F2EC] border-[#265E43] text-[#265E43]"
                    : "bg-[#FAF8F4] border-[#0F1E33]/12 text-[#435166]"
                }`}
              >
                Confirmed date
              </button>
              <button
                type="button"
                onClick={() => setCertainty("estimate")}
                className={`h-10 rounded-lg border text-[12px] font-medium cursor-pointer ${
                  certainty === "estimate"
                    ? "bg-[#FBF2E4] border-[#9A580A] text-[#9A580A]"
                    : "bg-[#FAF8F4] border-[#0F1E33]/12 text-[#435166]"
                }`}
              >
                Estimate / tentative
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-[12px] text-[#435166]">
              Remind days before
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={remindDaysBefore}
              onChange={(e) =>
                setRemindDaysBefore(Number.parseInt(e.target.value, 10) || 3)
              }
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-5 space-y-1">
            <label className="text-[12px] text-[#435166]">
              Link to CaseLink workspace (optional)
            </label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            >
              <option value="">Personal tracker only</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseReference} · {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-8 space-y-1">
            <label className="text-[12px] text-[#435166]">Notes / Checklist</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Source court order reference or documents needed before deadline"
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-4 flex items-end justify-between gap-3">
            {caseId ? (
              <label className="inline-flex items-center gap-2 text-[12px] text-[#0F1E33] cursor-pointer pb-2">
                <input
                  type="checkbox"
                  checked={remindBothParties}
                  onChange={(e) => setRemindBothParties(e.target.checked)}
                />
                Notify both CaseLink parties
              </label>
            ) : (
              <span className="text-[11px] text-[#6F7B8C] pb-2">
                Link a CaseLink case to notify both parties
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg flex items-center justify-between gap-2">
            <span>{error}</span>
            <Link href="/auth" className="underline font-medium">
              Sign in
            </Link>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Saving..." : "Save deadline"}
          </button>
        </div>
      </form>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "All deadlines"],
            ["confirmed", "Confirmed only"],
            ["estimate", "Estimates only"],
            ["alerts", "Due soon & overdue"],
            ["completed", "Completed"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`h-8 px-3 rounded-lg text-[12px] border cursor-pointer transition-colors ${
              filter === key
                ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                : "bg-white text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Deadline List */}
      {loading ? (
        <div className="py-10 text-[13px] text-[#6F7B8C]">
          Loading deadlines...
        </div>
      ) : filteredDeadlines.length === 0 ? (
        <div className="nyaya-surface-subtle rounded-2xl p-8 text-center space-y-2">
          <CalendarClock
            className="w-6 h-6 text-[#7D5C1E] mx-auto"
            strokeWidth={1.5}
          />
          <div className="text-[15px] font-medium text-[#0F1E33]">
            No deadlines in this view
          </div>
          <p className="text-[13px] text-[#435166]">
            Add hearing dates, filing deadlines, document submission dates, or
            lawyer-requested tasks above.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredDeadlines.map((d) => (
            <article
              key={d.id}
              className="nyaya-surface rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 nyaya-shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                  <span
                    className={`px-2 py-0.5 rounded ${
                      d.certainty === "confirmed"
                        ? "bg-[#E6F2EC] text-[#265E43]"
                        : "bg-[#FBF2E4] text-[#9A580A]"
                    }`}
                  >
                    {d.certainty === "confirmed" ? "CONFIRMED DATE" : "ESTIMATE"}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#0F1E33]/10 text-[#435166]">
                    {DEADLINE_TYPE_LABELS[d.deadlineType]}
                  </span>
                  {d.caseReference && (
                    <span className="text-[#7D5C1E]">{d.caseReference}</span>
                  )}
                  {d.remindBothParties && (
                    <span className="text-[#265E43]">· Both parties notified</span>
                  )}
                </div>

                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2
                    className={`text-[15px] font-medium ${
                      d.status === "completed"
                        ? "line-through text-[#6F7B8C]"
                        : "text-[#0F1E33]"
                    }`}
                  >
                    {d.title}
                  </h2>
                  <span className="text-[12px] font-mono-meta text-[#435166]">
                    Due {d.dueDate.slice(0, 10)}
                  </span>
                  {d.status === "overdue" && (
                    <span className="text-[11px] font-mono-meta text-[#9E2A2B] inline-flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" strokeWidth={1.5} />
                      Overdue ({Math.abs(d.daysRemaining)}d)
                    </span>
                  )}
                </div>

                {d.notes && (
                  <p className="text-[12px] text-[#435166]">{d.notes}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {d.certainty === "estimate" && d.status !== "completed" && (
                  <button
                    type="button"
                    onClick={() => updateDeadline(d.id, { certainty: "confirmed" })}
                    className="h-8 px-2.5 rounded-lg border border-[#265E43]/30 text-[12px] text-[#265E43] hover:bg-[#E6F2EC] cursor-pointer"
                  >
                    Confirm date
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    updateDeadline(d.id, {
                      status: d.status === "completed" ? "upcoming" : "completed",
                    })
                  }
                  className={`h-8 px-3 rounded-lg text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    d.status === "completed"
                      ? "border border-[#0F1E33]/14 text-[#435166] hover:bg-[#F3EFE6]"
                      : "bg-[#0F1E33] text-white hover:bg-[#1A2F4D]"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {d.status === "completed" ? "Reopen" : "Complete"}
                </button>
                {d.isOwner && (
                  <button
                    type="button"
                    aria-label="Delete deadline"
                    onClick={() => deleteDeadline(d.id)}
                    className="h-8 w-8 rounded-lg border border-[#0F1E33]/12 text-[#6F7B8C] hover:text-[#9E2A2B] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
