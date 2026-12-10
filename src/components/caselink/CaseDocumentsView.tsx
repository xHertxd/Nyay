"use client";

import React, { useState } from "react";
import {
  Download,
  Edit2,
  Eye,
  FileText,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatBytes, formatDateTime } from "@/lib/format";
import {
  DOCUMENT_CATEGORIES,
  type CaseAttachment,
  type DocumentCategory,
} from "@/types/nyaya";

export function CaseDocumentsView({
  caseId,
  isClosed,
}: {
  caseId: string;
  isClosed: boolean;
}) {
  const {
    state,
    getProfile,
    uploadAttachment,
    renameAttachment,
    recategoriseAttachment,
    softDeleteAttachment,
  } = useNyaya();

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [uploadCat, setUploadCat] =
    useState<DocumentCategory>("Invoices and receipts");
  const [customTitle, setCustomTitle] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<CaseAttachment | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const docs = state.attachments.filter(
    (a) => a.caseId === caseId && !a.deletedAt
  );

  const filtered = docs.filter((d) => {
    const matchCat =
      selectedCategory === "All" || d.category === selectedCategory;
    const matchSearch =
      !search.trim() ||
      d.fileName.toLowerCase().includes(search.toLowerCase()) ||
      d.category.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleRealFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let previewText = `File: ${file.name}\nSize: ${formatBytes(file.size)}`;
    let dataUrl: string | undefined;

    if (file.type.startsWith("text/")) {
      previewText = await file.text();
    } else if (file.size < 2 * 1024 * 1024) {
      dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.readAsDataURL(file);
      });
    }

    uploadAttachment(caseId, {
      fileName: file.name,
      category: uploadCat,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      previewText,
      dataUrl,
    });
    e.target.value = "";
    setUploadOpen(false);
  };

  const handleQuickRecordUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const fileName = customTitle.trim().endsWith(".pdf")
      ? customTitle.trim()
      : `${customTitle.trim().replace(/\s+/g, "_")}.pdf`;
    uploadAttachment(caseId, {
      fileName,
      category: uploadCat,
      mimeType: "application/pdf",
      sizeBytes: 128400,
      previewText:
        customNotes.trim() ||
        `Document record uploaded to NYAY CaseLink under ${uploadCat}.`,
    });
    setCustomTitle("");
    setCustomNotes("");
    setUploadOpen(false);
  };

  const handleDownload = (doc: CaseAttachment) => {
    const href =
      doc.dataUrl ||
      `data:text/plain;charset=utf-8,${encodeURIComponent(
        doc.previewText || `${doc.fileName}\nCategory: ${doc.category}`
      )}`;
    const link = document.createElement("a");
    link.href = href;
    link.download = doc.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDelete = (doc: CaseAttachment) => {
    const res = softDeleteAttachment(
      doc.id,
      "Removed by authorised case participant"
    );
    setFeedbackError(res.ok ? null : res.error ?? "Unable to delete.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
            Document repository
          </h2>
          <p className="text-[13px] text-[#7C8088]">
            Private to authorised case participants
          </p>
        </div>
        {!isClosed && (
          <button
            type="button"
            onClick={() => setUploadOpen((v) => !v)}
            className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer w-fit"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
            Upload document
          </button>
        )}
      </div>

      {uploadOpen && !isClosed && (
        <div className="nyaya-surface rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[14px] font-medium text-[#15191F]">
              Add document
            </span>
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="text-[#7C8088] hover:text-[#15191F] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] text-[#555961] mb-1">
                Category
              </label>
              <select
                value={uploadCat}
                onChange={(e) =>
                  setUploadCat(e.target.value as DocumentCategory)
                }
                className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              >
                {DOCUMENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[12px] text-[#555961] mb-1">
                Select file
              </label>
              <input
                type="file"
                onChange={handleRealFileUpload}
                className="block w-full text-[12px] text-[#555961] file:mr-3 file:h-9 file:px-3 file:rounded-md file:border file:border-[#E5E2DA] file:bg-[#F7F6F2] file:text-[12px] file:text-[#15191F]"
              />
            </div>
          </div>

          <form
            onSubmit={handleQuickRecordUpload}
            className="pt-3 border-t border-[#E5E2DA] flex flex-col sm:flex-row gap-2"
          >
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Or enter record filename, e.g. Courier_Invoice_Dec2026"
              className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
            <input
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="Summary / ref"
              className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[13px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Add record
            </button>
          </form>
        </div>
      )}

      {feedbackError && (
        <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B] flex items-center justify-between">
          <span>{feedbackError}</span>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="text-[12px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E5E2DA] pb-3">
        <div className="flex items-center gap-4 overflow-x-auto text-[13px]">
          {["All", ...DOCUMENT_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`whitespace-nowrap cursor-pointer transition-colors ${
                selectedCategory === cat
                  ? "text-[#15191F] font-medium"
                  : "text-[#7C8088] hover:text-[#15191F]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search files"
          className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] md:w-52"
        />
      </div>

      {/* Ruled Document List */}
      {filtered.length === 0 ? (
        <p className="py-8 text-center text-[14px] text-[#7C8088]">
          No documents in this category.
        </p>
      ) : (
        <div className="nyaya-surface rounded-xl divide-y divide-[#E5E2DA]">
          {filtered.map((doc) => {
            const uploader = getProfile(doc.uploaderId);
            const isRenaming = renamingId === doc.id;
            return (
              <div
                key={doc.id}
                className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F7F6F2]/50 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FileText
                    className="w-4 h-4 text-[#7C8088] shrink-0 mt-1"
                    strokeWidth={1.5}
                  />
                  <div className="min-w-0 space-y-0.5">
                    {isRenaming ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameAttachment(doc.id, renameValue);
                          setRenamingId(null);
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="h-7 px-2 rounded border border-[#D4D0C5] bg-white text-[13px]"
                        />
                        <button
                          type="submit"
                          className="h-7 px-2.5 rounded bg-[#14243A] text-white text-[12px] cursor-pointer"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="text-[14px] font-medium text-[#15191F] truncate">
                        {doc.fileName}
                      </div>
                    )}
                    <div className="text-[12px] text-[#7C8088] flex flex-wrap items-center gap-x-2">
                      <span>{doc.category}</span>
                      <span>·</span>
                      <span className="font-mono-meta">
                        {formatBytes(doc.sizeBytes)}
                      </span>
                      <span>·</span>
                      <span>{uploader?.fullName}</span>
                      <span>·</span>
                      <span className="font-mono-meta">
                        {formatDateTime(doc.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isClosed && (
                    <select
                      aria-label={`Categorise ${doc.fileName}`}
                      value={doc.category}
                      onChange={(e) =>
                        recategoriseAttachment(
                          doc.id,
                          e.target.value as DocumentCategory
                        )
                      }
                      className="h-8 px-2 rounded-md border border-[#E5E2DA] bg-white text-[12px] text-[#555961]"
                    >
                      {DOCUMENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="h-8 px-2.5 rounded-md hover:bg-[#EFEDE7] text-[12px] text-[#15191F] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Preview
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="h-8 px-2.5 rounded-md hover:bg-[#EFEDE7] text-[12px] text-[#15191F] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Download
                  </button>

                  {!isClosed && (
                    <>
                      <button
                        type="button"
                        aria-label={`Rename ${doc.fileName}`}
                        onClick={() => {
                          setRenamingId(doc.id);
                          setRenameValue(doc.fileName);
                        }}
                        className="h-8 w-8 rounded-md hover:bg-[#EFEDE7] text-[#555961] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${doc.fileName}`}
                        onClick={() => handleDelete(doc)}
                        className="h-8 w-8 rounded-md hover:bg-[#FBF0F0] hover:text-[#9E2A2B] text-[#555961] inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/35 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E2DA] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[12px] text-[#7C8088]">
                  {previewDoc.category}
                </div>
                <div className="text-[15px] font-medium text-[#15191F] truncate">
                  {previewDoc.fileName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="p-1.5 rounded-md text-[#7C8088] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto bg-[#F7F6F2] flex-1">
              <pre className="whitespace-pre-wrap font-mono-meta text-[13px] leading-relaxed text-[#15191F] bg-white p-5 rounded-lg border border-[#E5E2DA]">
                {previewDoc.previewText ||
                  "Document preview available upon download."}
              </pre>
            </div>
            <div className="px-5 py-3 border-t border-[#E5E2DA] flex justify-end bg-white">
              <button
                type="button"
                onClick={() => handleDownload(previewDoc)}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
