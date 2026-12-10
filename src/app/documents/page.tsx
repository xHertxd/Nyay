"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Copy, Download, FolderPlus, Printer } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";

type TemplateId =
  | "rti"
  | "consumer"
  | "grievance"
  | "representation"
  | "followup";

const TEMPLATES: { id: TemplateId; title: string; subtitle: string }[] = [
  {
    id: "rti",
    title: "RTI Application",
    subtitle: "Under Section 6(1), Right to Information Act, 2005",
  },
  {
    id: "consumer",
    title: "Consumer Complaint Notice",
    subtitle: "Pre-filing notice under Consumer Protection Act, 2019",
  },
  {
    id: "grievance",
    title: "Government Grievance",
    subtitle: "Structured submission for public department / CPGRAMS",
  },
  {
    id: "representation",
    title: "Formal Representation",
    subtitle: "Written legal representation to authority or counterparty",
  },
  {
    id: "followup",
    title: "Follow-up Letter",
    subtitle: "Reminder referencing an earlier notice or application",
  },
];

export default function DocumentStudioPage() {
  const { state, activeUser, canAccessCase, uploadAttachment } = useNyaya();

  const [template, setTemplate] = useState<TemplateId>("rti");
  const [applicantName, setApplicantName] = useState(activeUser.fullName);
  const [recipient, setRecipient] = useState(
    "The Public Information Officer, Municipal Corporation"
  );
  const [subject, setSubject] = useState(
    "Request for certified status of pending civic grievance"
  );
  const [facts, setFacts] = useState(
    "1. Please provide certified copies of inspection notes recorded against Grievance Ref #GRV-2026-412.\n2. Please state the designation of the officer currently assigned to the file."
  );
  const [referenceNo, setReferenceNo] = useState("REF/2026/412");
  const [customBody, setCustomBody] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState(
    state.cases.find((c) => canAccessCase(c.id, activeUser.id))?.id || ""
  );
  const [attachedMsg, setAttachedMsg] = useState<string | null>(null);

  const generatedText = useMemo(() => {
    const today = new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    if (template === "rti") {
      return `APPLICATION UNDER SECTION 6(1) OF THE RIGHT TO INFORMATION ACT, 2005

Date: ${today}

To,
${recipient}

Subject: ${subject}

Respected Sir / Madam,

I, ${applicantName}, a citizen of India, respectfully request the following information under Section 6(1) of the Right to Information Act, 2005:

${facts}

Reference (if any): ${referenceNo}

I state that the information sought falls within the purview of your public authority and request that it be furnished within the statutory 30-day period under Section 7(1).

Yours faithfully,
${applicantName}`;
    }

    if (template === "consumer") {
      return `FORMAL CONSUMER GRIEVANCE & PRE-FILING NOTICE
(Consumer Protection Act, 2019)

Date: ${today}

To,
${recipient}

Subject: ${subject} (Ref: ${referenceNo})

Sir / Madam,

On behalf of ${applicantName}, please take notice of the following facts concerning defective goods / deficiency in service:

${facts}

You are requested to resolve this grievance and confirm remedial action / refund within 15 days of receipt of this notice, failing which appropriate proceedings may be initiated before the District Consumer Disputes Redressal Commission.

Sincerely,
${applicantName}`;
    }

    return `${TEMPLATES.find((t) => t.id === template)?.title.toUpperCase()}

Date: ${today}
Reference: ${referenceNo}

To,
${recipient}

Subject: ${subject}

Sir / Madam,

${facts}

Kindly acknowledge receipt and provide a written status update at your earliest convenience.

Yours sincerely,
${applicantName}`;
  }, [template, applicantName, recipient, subject, facts, referenceNo]);

  const activeText = customBody ?? generatedText;
  const accessibleCases = state.cases.filter(
    (c) => canAccessCase(c.id, activeUser.id) && c.connectionStatus !== "closed"
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(activeText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxtOrPdfPrint = () => {
    const blob = new Blob([activeText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NYAY_${template}_${referenceNo.replace(/\W+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAttachToCase = () => {
    if (!selectedCaseId) return;
    uploadAttachment(selectedCaseId, {
      fileName: `Draft_${template}_${referenceNo.replace(/\W+/g, "-")}.pdf`,
      category: "Correspondence",
      mimeType: "application/pdf",
      sizeBytes: activeText.length * 2,
      previewText: activeText,
    });
    const targetCase = state.cases.find((c) => c.id === selectedCaseId);
    setAttachedMsg(
      `Draft attached to CaseLink workspace ${targetCase?.caseReference ?? ""}.`
    );
  };

  return (
    <div className="space-y-6 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-1.5">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E]">
          NYAY Document Studio
        </div>
        <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
          Structured legal drafting
        </h1>
        <p className="text-[14px] text-[#435166] max-w-2xl">
          Prepare structured citizen drafts, review or edit every word, export
          a copy, or attach directly to an active CaseLink workspace. Drafts
          are not officially submitted until you file them.
        </p>
      </div>

      {/* Template Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTemplate(t.id);
              setCustomBody(null);
            }}
            className={`h-9 px-3.5 rounded-lg text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
              template === t.id
                ? "bg-[#0F1E33] text-white font-medium"
                : "bg-white border border-[#0F1E33]/12 text-[#435166] hover:bg-[#F3EFE6]"
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Guided Form */}
        <div className="lg:col-span-5 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
          <div>
            <h2 className="font-editorial text-[20px] font-medium text-[#0F1E33]">
              {TEMPLATES.find((t) => t.id === template)?.title}
            </h2>
            <p className="text-[12px] text-[#6F7B8C]">
              {TEMPLATES.find((t) => t.id === template)?.subtitle}
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[12px] font-medium text-[#435166] mb-1">
                Applicant / Sender name
              </label>
              <input
                value={applicantName}
                onChange={(e) => {
                  setApplicantName(e.target.value);
                  setCustomBody(null);
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#435166] mb-1">
                Addressed to
              </label>
              <input
                value={recipient}
                onChange={(e) => {
                  setRecipient(e.target.value);
                  setCustomBody(null);
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#435166] mb-1">
                Reference number
              </label>
              <input
                value={referenceNo}
                onChange={(e) => {
                  setReferenceNo(e.target.value);
                  setCustomBody(null);
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px] font-mono-meta"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#435166] mb-1">
                Subject
              </label>
              <input
                value={subject}
                onChange={(e) => {
                  setSubject(e.target.value);
                  setCustomBody(null);
                }}
                className="w-full h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#435166] mb-1">
                Key points / reliefs sought
              </label>
              <textarea
                rows={5}
                value={facts}
                onChange={(e) => {
                  setFacts(e.target.value);
                  setCustomBody(null);
                }}
                className="w-full p-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
              />
            </div>
          </div>
        </div>

        {/* Editable Legal Preview & Actions */}
        <div className="lg:col-span-7 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0F1E33]/8 pb-3">
            <span className="text-[13px] font-medium text-[#0F1E33]">
              Editable document draft
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="h-8 px-3 rounded-lg border border-[#0F1E33]/12 bg-white hover:bg-[#F3EFE6] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-8 px-3 rounded-lg border border-[#0F1E33]/12 bg-white hover:bg-[#F3EFE6] text-[12px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" strokeWidth={1.5} />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadTxtOrPdfPrint}
                className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                Download
              </button>
            </div>
          </div>

          <textarea
            rows={15}
            value={activeText}
            onChange={(e) => setCustomBody(e.target.value)}
            className="w-full p-5 rounded-xl border border-[#0F1E33]/10 bg-[#FAF8F4] font-serif text-[14px] leading-[1.7] text-[#0F1E33]"
          />

          {/* Attach to CaseLink */}
          {accessibleCases.length > 0 && (
            <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1">
                <select
                  value={selectedCaseId}
                  onChange={(e) => setSelectedCaseId(e.target.value)}
                  className="h-9 px-3 rounded-lg border border-[#0F1E33]/12 bg-white text-[13px] flex-1"
                >
                  {accessibleCases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.caseReference} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={handleAttachToCase}
                className="h-9 px-4 rounded-lg border border-[#0F1E33]/15 bg-white hover:bg-[#F3EFE6] text-[13px] font-medium text-[#0F1E33] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <FolderPlus className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
                Attach to CaseLink
              </button>
            </div>
          )}

          {attachedMsg && (
            <div className="rounded-lg bg-[#ECF5F0] border border-[#1E6B47]/20 px-4 py-2.5 text-[13px] text-[#1E6B47] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              {attachedMsg}
            </div>
          )}

          <p className="text-[12px] text-[#6F7B8C]">
            This template generates an editable citizen draft for your review.
            It is not legally vetted or officially filed until you submit it
            through the appropriate authority or consult counsel.
          </p>
        </div>
      </div>
    </div>
  );
}
