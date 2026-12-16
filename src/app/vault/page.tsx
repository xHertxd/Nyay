"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  Eye,
  FileArchive,
  History,
  Lock,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";

type EvidenceCategory =
  | "photo"
  | "video"
  | "receipt"
  | "email"
  | "agreement"
  | "audio"
  | "other";

interface VaultHistoryEntry {
  timestamp: string;
  actorId: string;
  actorName: string;
  action: string;
  note: string;
}

interface VaultItem {
  id: string;
  ownerName: string;
  isOwner: boolean;
  caseId: string | null;
  caseReference: string | null;
  title: string;
  category: EvidenceCategory;
  description: string;
  capturedAt: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileHash: string;
  history: VaultHistoryEntry[];
  createdAt: string;
}

interface VaultPreviewItem extends VaultItem {
  dataUrl: string;
}

interface CaseOption {
  id: string;
  caseReference: string;
  title: string;
}

const CATEGORY_LABELS: Record<EvidenceCategory, string> = {
  photo: "Photo",
  video: "Video",
  receipt: "Receipt / Invoice",
  email: "Email / Message",
  agreement: "Agreement / Deed",
  audio: "Audio recording",
  other: "Other document",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function EvidenceVaultPage() {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [cases, setCases] = useState<CaseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | EvidenceCategory>("all");
  const [search, setSearch] = useState("");

  // Upload form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<EvidenceCategory>("receipt");
  const [capturedAt, setCapturedAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [description, setDescription] = useState("");
  const [caseId, setCaseId] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Preview & audit history modal/drawer state
  const [previewItem, setPreviewItem] = useState<VaultPreviewItem | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const loadVault = useCallback(async () => {
    try {
      const res = await fetch("/api/vault", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in to access your private Evidence Vault.");
        return;
      }
      setError(null);
      setItems(data.items ?? []);
      setCases(data.cases ?? []);
    } catch {
      setError("Could not reach Evidence Vault.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/vault", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Sign in to access your private Evidence Vault.");
          return;
        }
        setError(null);
        setItems(data.items ?? []);
        setCases(data.cases ?? []);
      })
      .catch(() => {
        if (active) setError("Could not reach Evidence Vault.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Please select the original file to preserve.");
      return;
    }
    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("title", title);
      formData.append("category", category);
      formData.append("description", description);
      formData.append("capturedAt", capturedAt);
      if (caseId) formData.append("caseId", caseId);
      formData.append("file", selectedFile);

      const res = await fetch("/api/vault", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed.");
        return;
      }

      setTitle("");
      setDescription("");
      setSelectedFile(null);
      await loadVault();
    } catch {
      setError("Network error while preserving file.");
    } finally {
      setUploading(false);
    }
  };

  const openPreview = async (id: string) => {
    setLoadingPreviewId(id);
    try {
      const res = await fetch(`/api/vault?id=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setPreviewItem(data.item as VaultPreviewItem);
      }
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const linkToCase = async (id: string, nextCaseId: string) => {
    const res = await fetch("/api/vault", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        caseId: nextCaseId || null,
      }),
    });
    if (res.ok) {
      await loadVault();
    }
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.fileName.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
            Evidence Vault · Original Files &amp; SHA-256 History
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Evidence Vault
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Preserve photos, videos, receipts, emails, agreements, and audio
            recordings with capture timestamps, categories, SHA-256 integrity
            hashes, and an append-only upload history.
          </p>
        </div>
      </div>

      {/* Upload / Preserve Evidence Form */}
      <form
        onSubmit={handleUpload}
        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
      >
        <div className="text-[14px] font-medium text-[#0F1E33] flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
          Preserve an original evidence item
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5 space-y-1">
            <label className="text-[12px] text-[#435166]">Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Signed Handover Receipt & Utility Settlement"
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-3 space-y-1">
            <label className="text-[12px] text-[#435166]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EvidenceCategory)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            >
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 space-y-1">
            <label className="text-[12px] text-[#435166]">
              Event / capture timestamp *
            </label>
            <input
              required
              type="datetime-local"
              value={capturedAt}
              onChange={(e) => setCapturedAt(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-7 space-y-1">
            <label className="text-[12px] text-[#435166]">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Where/how it was obtained and what fact it supports..."
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            />
          </div>

          <div className="md:col-span-5 space-y-1">
            <label className="text-[12px] text-[#435166]">
              Share inside CaseLink workspace (optional)
            </label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33]"
            >
              <option value="">Keep private (Personal Vault)</option>
              {cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.caseReference} · {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="h-10 px-4 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] text-[#0F1E33] inline-flex items-center gap-2 cursor-pointer hover:bg-[#F3EFE6] w-fit">
            <FileArchive className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
            {selectedFile
              ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
              : "Choose original file (max 4 MB)"}
            <input
              type="file"
              accept="image/*,video/*,audio/*,.pdf,.eml,.msg,.txt,.doc,.docx"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>

          <button
            type="submit"
            disabled={uploading}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer"
          >
            {uploading ? "Hashing & preserving..." : "Preserve in Evidence Vault"}
          </button>
        </div>

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg flex items-center justify-between gap-2">
            <span>{error}</span>
            <Link href="/auth" className="underline font-medium">
              Sign in
            </Link>
          </div>
        )}
      </form>

      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`h-8 px-3 rounded-lg text-[12px] border cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                : "bg-white text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
            }`}
          >
            All ({items.length})
          </button>
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setCategoryFilter(k as EvidenceCategory)}
              className={`h-8 px-3 rounded-lg text-[12px] border cursor-pointer ${
                categoryFilter === k
                  ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                  : "bg-white text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search
            className="w-4 h-4 text-[#6F7B8C] absolute left-3 top-2.5"
            strokeWidth={1.5}
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search evidence..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px] text-[#0F1E33]"
          />
        </div>
      </div>

      {/* Vault List */}
      {loading ? (
        <div className="py-10 text-[13px] text-[#6F7B8C]">
          Loading Evidence Vault...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="nyaya-surface-subtle rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck
            className="w-6 h-6 text-[#7D5C1E] mx-auto"
            strokeWidth={1.5}
          />
          <div className="text-[15px] font-medium text-[#0F1E33]">
            No evidence items in this view
          </div>
          <p className="text-[13px] text-[#435166]">
            Upload photos, videos, receipts, emails, agreements, or audio notes
            above to create an integrity-hashed record.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const historyOpen = expandedHistoryId === item.id;
            return (
              <article
                key={item.id}
                className="nyaya-surface rounded-2xl p-4 sm:p-5 space-y-3 nyaya-shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-meta">
                      <span className="px-2 py-0.5 rounded bg-[#0F1E33] text-white">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="text-[#435166]">
                        Captured {new Date(item.capturedAt).toLocaleString()}
                      </span>
                      <span className="text-[#7D5C1E]">
                        SHA-256: {item.fileHash.slice(0, 12)}...
                      </span>
                    </div>

                    <h2 className="text-[16px] font-medium text-[#0F1E33]">
                      {item.title}
                    </h2>
                    {item.description && (
                      <p className="text-[13px] text-[#435166]">
                        {item.description}
                      </p>
                    )}
                    <div className="text-[12px] text-[#6F7B8C]">
                      Original file: {item.fileName} ({formatBytes(item.sizeBytes)})
                      {item.caseReference
                        ? ` · Shared in ${item.caseReference}`
                        : " · Private"}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPreview(item.id)}
                      className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {loadingPreviewId === item.id ? "Opening..." : "Inspect original"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId(historyOpen ? null : item.id)
                      }
                      className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 text-[12px] text-[#0F1E33] inline-flex items-center gap-1.5 hover:bg-[#F3EFE6] cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                      History ({item.history.length})
                    </button>
                  </div>
                </div>

                {item.isOwner && cases.length > 0 && (
                  <div className="pt-2 border-t border-[#0F1E33]/8 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="text-[#6F7B8C]">CaseLink sharing:</span>
                    <select
                      aria-label={`Share ${item.title} with CaseLink`}
                      value={item.caseId ?? ""}
                      onChange={(e) => linkToCase(item.id, e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[12px] text-[#0F1E33]"
                    >
                      <option value="">Private only</option>
                      {cases.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.caseReference} · {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {historyOpen && (
                  <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-2">
                    <div className="text-[12px] font-medium text-[#0F1E33]">
                      Append-only upload &amp; metadata history
                    </div>
                    <ul className="space-y-1.5 text-[12px] text-[#435166]">
                      {item.history.map((h, idx) => (
                        <li key={`${h.timestamp}-${idx}`} className="flex flex-col">
                          <span className="font-mono-meta text-[11px] text-[#7D5C1E]">
                            {new Date(h.timestamp).toLocaleString()} · {h.actorName} ({h.action})
                          </span>
                          <span>{h.note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Original File Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-[#0F1E33]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-4 border border-[#0F1E33]/15">
            <div className="flex items-start justify-between gap-3 border-b border-[#0F1E33]/10 pb-3">
              <div>
                <div className="text-[11px] font-mono-meta text-[#7D5C1E]">
                  SHA-256: {previewItem.fileHash}
                </div>
                <h3 className="font-editorial text-[20px] font-medium text-[#0F1E33]">
                  {previewItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 text-[12px] cursor-pointer"
              >
                Close
              </button>
            </div>

            {previewItem.mimeType.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewItem.dataUrl}
                alt={previewItem.title}
                className="max-h-[55vh] rounded-xl mx-auto object-contain border border-[#0F1E33]/10"
              />
            ) : previewItem.mimeType.startsWith("video/") ? (
              <video
                controls
                src={previewItem.dataUrl}
                className="w-full max-h-[55vh] rounded-xl border border-[#0F1E33]/10"
              />
            ) : previewItem.mimeType.startsWith("audio/") ? (
              <audio controls src={previewItem.dataUrl} className="w-full" />
            ) : (
              <iframe
                title={previewItem.fileName}
                src={previewItem.dataUrl}
                className="w-full h-[50vh] rounded-xl border border-[#0F1E33]/10"
              />
            )}

            <div className="flex justify-end">
              <a
                href={previewItem.dataUrl}
                download={previewItem.fileName}
                className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D]"
              >
                <Download className="w-4 h-4" strokeWidth={1.5} />
                Download preserved original ({previewItem.fileName})
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
