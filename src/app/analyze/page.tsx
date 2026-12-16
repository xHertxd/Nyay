"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileSearch,
  HandHeart,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";

interface AnalysisResult {
  fileName: string;
  classification: string;
  extractedOcrText?: string;
  ocrMode?: "gemini_vision_ocr" | "text_input" | "ocr_unavailable";
  whatItMeans?: string;
  issuedBy?: string;
  importantDates?: {
    value: string;
    context: string;
    certainty: "confirmed" | "unverified";
    reference: string;
  }[];
  requiredActions?: {
    action: string;
    urgency: string;
    reference: string;
  }[];
  terminology?: {
    term: string;
    simpleMeaning: string;
  }[];
  nextAssistanceSuggestions?: string[];
  professionalAttention?: {
    issue: string;
    reason: string;
    reference: string;
  }[];
  pageReferences?: {
    reference: string;
    topic: string;
    excerpt: string;
  }[];
  datesExtracted: { value: string; status: string }[];
  amountsExtracted: string[];
  keyClauses: string[];
  plainLanguageSummary: string;
  qaAnswer: { answer: string; passages: string[] } | null;
  disclaimer: string;
  mode?: "gemini_ai" | "rule_assisted";
}

const SAMPLE_DOCUMENTS = [
  {
    name: "Admission_Order_26Nov2026.txt",
    text: `DISTRICT CONSUMER DISPUTES REDRESSAL COMMISSION, NEW DELHI
Case No. CC/412/2026
Order Date: 26 Nov 2026

Heard Counsel for the Complainant regarding defective diagnostic equipment under Invoice #INV-2026-8841 for INR 3,15,000 with 12-month warranty.
Issue notice to the Opposite Party on filing PF/RC within 7 days, returnable on 18 Dec 2026.
Jurisdiction confirmed under Section 34 of the Consumer Protection Act, 2019.`,
  },
  {
    name: "Commercial_Lease_Handover_Note.txt",
    text: `COMMERCIAL LEASE SURRENDER & HANDOVER MEMO
Premises: Unit 308, Udyog Vihar Phase II, Gurugram
Handover Date: 04 Oct 2026
Refundable Security Deposit: INR 2,40,000
Clause 9: Landlord shall refund the interest-free security deposit within 30 days of vacant possession handover subject to deduction of verified utility dues.
Termination notice period was duly served on 01 Sep 2026.`,
  },
];

export default function AnalyzeDocumentPage() {
  const [fileName, setFileName] = useState(SAMPLE_DOCUMENTS[0].name);
  const [docText, setDocText] = useState(SAMPLE_DOCUMENTS[0].text);
  const [question, setQuestion] = useState("");
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);

  const runAnalysis = async (
    targetName: string,
    targetText: string,
    qText?: string,
    ocrPayload?: { fileBase64: string; mimeType: string }
  ) => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/analyze-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: targetName,
          extractedText: targetText,
          question: qText,
          fileBase64: ocrPayload?.fileBase64,
          mimeType: ocrPayload?.mimeType,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as AnalysisResult;
        setAnalysis(data);
        if (data.extractedOcrText) {
          setDocText(data.extractedOcrText);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    let extracted = "";
    let ocrPayload: { fileBase64: string; mimeType: string } | undefined;

    if (file.type.startsWith("text/") || file.name.endsWith(".txt")) {
      extracted = await file.text();
    } else if (
      file.type.startsWith("image/") ||
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf")
    ) {
      if (file.size <= 4 * 1024 * 1024) {
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ""));
          reader.onerror = () => resolve("");
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          ocrPayload = {
            fileBase64: dataUrl,
            mimeType: file.type || "application/pdf",
          };
        }
      }
      const buf = await file.arrayBuffer();
      const raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);
      const printable = raw.replace(/[^\x20-\x7E\n\r]/g, " ").replace(/\s{3,}/g, "\n");
      extracted =
        printable.trim().length > 60 && !file.type.startsWith("image/")
          ? printable.slice(0, 6000)
          : `Uploaded file: ${file.name} (${file.type || "document"}). Running OCR extraction...`;
    } else {
      const buf = await file.arrayBuffer();
      const raw = new TextDecoder("utf-8", { fatal: false }).decode(buf);
      const printable = raw.replace(/[^\x20-\x7E\n\r]/g, " ").replace(/\s{3,}/g, "\n");
      extracted =
        printable.trim().length > 40
          ? printable.slice(0, 6000)
          : `Uploaded file: ${file.name}. Paste text below to query specific clauses.`;
    }

    setDocText(extracted);
    await runAnalysis(file.name, extracted, undefined, ocrPayload);
    e.target.value = "";
  };

  return (
    <div className="space-y-6 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E]">
            Explain This Document · Grounded Review
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Explain This Document
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Upload or paste a legal notice, agreement, FIR, or court order.
            NYAYA explains what it means, who issued it, important dates,
            actions required, areas needing an advocate, and exact page/line
            references so you can verify every point.
          </p>
        </div>

        <label className="h-10 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1A2F4D] cursor-pointer w-fit">
          <Upload className="w-4 h-4" strokeWidth={1.5} />
          Upload PDF / Image / Text
          <input
            type="file"
            accept=".pdf,.txt,.png,.jpg,.jpeg"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>

      {/* Sample Switcher */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[12px] text-[#6F7B8C]">Sample documents:</span>
        {SAMPLE_DOCUMENTS.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => {
              setFileName(s.name);
              setDocText(s.text);
              runAnalysis(s.name, s.text);
            }}
            className={`h-8 px-3 rounded-lg text-[12px] border cursor-pointer ${
              fileName === s.name
                ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                : "bg-white text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {/* Side-by-Side Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Original Document */}
        <div className="lg:col-span-6 nyaya-surface rounded-2xl p-5 sm:p-6 space-y-3 nyaya-shadow-sm">
          <div className="flex items-center justify-between border-b border-[#0F1E33]/8 pb-3">
            <div className="text-[14px] font-medium text-[#0F1E33] truncate">
              Source text · {fileName}
            </div>
            <button
              type="button"
              onClick={() => runAnalysis(fileName, docText, question)}
              disabled={loading}
              className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium cursor-pointer"
            >
              {loading ? "Analysing..." : "Run extraction"}
            </button>
          </div>
          <textarea
            rows={14}
            value={docText}
            onChange={(e) => setDocText(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-[#0F1E33]/12 bg-[#FAF8F4] font-mono-meta text-[12px] leading-relaxed text-[#0F1E33]"
          />
        </div>

        {/* Analysis & Ask this Document */}
        <div className="lg:col-span-6 space-y-5">
          {!analysis ? (
            <div className="nyaya-surface rounded-2xl p-8 text-center space-y-3 nyaya-shadow-sm">
              <FileSearch
                className="w-6 h-6 text-[#7D5C1E] mx-auto"
                strokeWidth={1.5}
              />
              <div className="text-[15px] font-medium text-[#0F1E33]">
                Ready to inspect {fileName}
              </div>
              <button
                type="button"
                onClick={() => runAnalysis(fileName, docText)}
                className="h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium cursor-pointer"
              >
                Extract dates, amounts & clauses
              </button>
            </div>
          ) : (
            <div className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-5 nyaya-shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {analysis.mode === "gemini_ai"
                      ? "Gemini 3.8 Flash · Grounded explanation"
                      : "Deterministic extraction"}
                  </div>
                  <div className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                    {analysis.classification}
                  </div>
                </div>
                <Link
                  href="/deadlines"
                  className="h-8 px-3 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[12px] text-[#0F1E33] inline-flex items-center gap-1.5 hover:bg-[#F3EFE6]"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                  Track dates in Deadline Guardian
                </Link>
              </div>

              <div className="space-y-1.5">
                <div className="text-[13px] font-medium text-[#0F1E33]">
                  What this document means
                </div>
                <p className="text-[13px] text-[#435166] leading-relaxed">
                  {analysis.whatItMeans || analysis.plainLanguageSummary}
                </p>
              </div>

              {analysis.issuedBy && (
                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-1">
                  <div className="text-[12px] font-medium text-[#0F1E33]">
                    Who appears to have issued it
                  </div>
                  <p className="text-[13px] text-[#435166]">{analysis.issuedBy}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-2">
                  <div className="text-[12px] font-medium text-[#0F1E33]">
                    Important dates
                  </div>
                  {analysis.importantDates && analysis.importantDates.length > 0 ? (
                    <ul className="space-y-2 text-[12px]">
                      {analysis.importantDates.map((d, idx) => (
                        <li key={`${d.value}-${idx}`} className="text-[#0F1E33] space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-meta font-medium">{d.value}</span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-mono-meta ${
                                d.certainty === "confirmed"
                                  ? "bg-[#E6F2EC] text-[#265E43]"
                                  : "bg-[#FBF2E4] text-[#9A580A]"
                              }`}
                            >
                              {d.certainty === "confirmed" ? "Confirmed in text" : "Confirm date"}
                            </span>
                            <span className="text-[11px] font-mono-meta text-[#7D5C1E]">
                              {d.reference}
                            </span>
                          </div>
                          {d.context && (
                            <div className="text-[11px] text-[#435166]">{d.context}</div>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : analysis.datesExtracted.length === 0 ? (
                    <div className="text-[12px] text-[#6F7B8C]">None detected</div>
                  ) : (
                    <ul className="space-y-1.5 text-[12px]">
                      {analysis.datesExtracted.map((d) => (
                        <li key={d.value} className="text-[#0F1E33]">
                          <span className="font-mono-meta font-medium">{d.value}</span>
                          <div className="text-[11px] text-[#9A580A]">{d.status}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 space-y-2">
                  <div className="text-[12px] font-medium text-[#0F1E33]">
                    Monetary figures
                  </div>
                  {analysis.amountsExtracted.length === 0 ? (
                    <div className="text-[12px] text-[#6F7B8C]">None detected</div>
                  ) : (
                    <ul className="space-y-1 text-[13px] font-mono-meta text-[#0F1E33]">
                      {analysis.amountsExtracted.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {analysis.requiredActions && analysis.requiredActions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[13px] font-medium text-[#0F1E33] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#265E43]" strokeWidth={1.5} />
                    What action may be required
                  </div>
                  <ul className="space-y-2 text-[12px]">
                    {analysis.requiredActions.map((act, idx) => (
                      <li
                        key={`${act.action}-${idx}`}
                        className="rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/8 px-3 py-2.5 space-y-1"
                      >
                        <div className="text-[#0F1E33] font-medium">{act.action}</div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6F7B8C]">
                          <span className="text-[#9A580A]">{act.urgency}</span>
                          <span className="font-mono-meta text-[#7D5C1E]">{act.reference}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.professionalAttention &&
                analysis.professionalAttention.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[13px] font-medium text-[#0F1E33] flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-[#9A580A]" strokeWidth={1.5} />
                      Parts needing professional attention
                    </div>
                    <ul className="space-y-2 text-[12px]">
                      {analysis.professionalAttention.map((item, idx) => (
                        <li
                          key={`${item.issue}-${idx}`}
                          className="rounded-lg bg-[#FBF2E4]/55 border border-[#9A580A]/20 px-3 py-2.5 space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[#0F1E33]">{item.issue}</span>
                            <span className="font-mono-meta text-[11px] text-[#7D5C1E]">
                              {item.reference}
                            </span>
                          </div>
                          <div className="text-[#435166]">{item.reason}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {analysis.pageReferences && analysis.pageReferences.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[13px] font-medium text-[#0F1E33] flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
                    Verify against page & line references
                  </div>
                  <ul className="space-y-1.5 text-[12px]">
                    {analysis.pageReferences.map((ref, idx) => (
                      <li
                        key={`${ref.reference}-${idx}`}
                        className="rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/8 px-3 py-2 space-y-0.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-meta text-[11px] text-[#7D5C1E] font-medium">
                            {ref.reference}
                          </span>
                          <span className="text-[#0F1E33] font-medium">{ref.topic}</span>
                        </div>
                        {ref.excerpt && (
                          <div className="text-[11px] text-[#435166] italic">
                            &ldquo;{ref.excerpt}&rdquo;
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.terminology && analysis.terminology.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[13px] font-medium text-[#0F1E33]">
                    Unfamiliar legal terms explained
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12px]">
                    {analysis.terminology.map((t) => (
                      <div
                        key={t.term}
                        className="rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/8 p-3 space-y-0.5"
                      >
                        <div className="font-medium text-[#0F1E33]">{t.term}</div>
                        <div className="text-[#435166]">{t.simpleMeaning}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analysis.nextAssistanceSuggestions &&
                analysis.nextAssistanceSuggestions.length > 0 && (
                  <div className="rounded-xl bg-[#E6F2EC]/55 border border-[#265E43]/20 p-3.5 space-y-2">
                    <div className="text-[12px] font-medium text-[#265E43] flex items-center gap-1.5">
                      <HandHeart className="w-4 h-4" strokeWidth={1.5} />
                      Suggested next steps &amp; legal assistance
                    </div>
                    <ul className="space-y-1 text-[12px] text-[#0F1E33] list-disc pl-4">
                      {analysis.nextAssistanceSuggestions.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link
                        href="/legal-aid"
                        className="h-7 px-2.5 rounded-md bg-[#0F1E33] text-white text-[11px] font-medium inline-flex items-center"
                      >
                        Check Free Legal Aid
                      </Link>
                      <Link
                        href="/triage"
                        className="h-7 px-2.5 rounded-md border border-[#0F1E33]/15 bg-white text-[#0F1E33] text-[11px] font-medium inline-flex items-center"
                      >
                        Guided Problem Triage
                      </Link>
                    </div>
                  </div>
                )}

              {analysis.keyClauses.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[13px] font-medium text-[#0F1E33]">
                    Key clauses matched
                  </div>
                  <ul className="space-y-1.5 text-[12px] text-[#435166]">
                    {analysis.keyClauses.map((c) => (
                      <li
                        key={c}
                        className="rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/8 px-3 py-2"
                      >
                        {c}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Ask this document */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAnalysis(fileName, docText, question);
                }}
                className="pt-3 border-t border-[#0F1E33]/8 space-y-2.5"
              >
                <label className="block text-[13px] font-medium text-[#0F1E33]">
                  Ask this document
                </label>
                <div className="flex gap-2">
                  <input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="e.g., What is the returnable date or deposit refund window?"
                    className="flex-1 h-9 px-3 rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] text-[13px]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded-lg bg-[#0F1E33] text-white text-[13px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Ask
                  </button>
                </div>
                {analysis.qaAnswer && (
                  <div className="rounded-xl bg-[#F5EEDC]/60 border border-[#9A742B]/25 p-3.5 text-[13px] space-y-1.5">
                    <div className="text-[#0F1E33]">
                      {analysis.qaAnswer.answer}
                    </div>
                    {analysis.qaAnswer.passages.map((p) => (
                      <div
                        key={p}
                        className="font-mono-meta text-[11px] text-[#7D5C1E]"
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                )}
              </form>

              <div className="rounded-xl bg-[#FBF2E4] border border-[#9A580A]/20 p-3 text-[12px] text-[#7D4707] flex items-start gap-2">
                <AlertTriangle
                  className="w-4 h-4 shrink-0 mt-0.5"
                  strokeWidth={1.5}
                />
                <span>{analysis.disclaimer}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
