"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Copy,
  ExternalLink,
  Languages,
  Mic,
  RefreshCw,
  Scale,
  Send,
  Sparkles,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";
import { NyayaVoicePanel } from "@/components/assistant/NyayaVoicePanel";

interface StructuredAnswer {
  understanding: string;
  relevantLaws: {
    title: string;
    citation: string;
    portalName: string;
    url: string;
    excerpt: string;
  }[];
  options: string[];
  nextSteps: string[];
  documentsNeeded: string[];
  officialResources: { name: string; url: string }[];
  limitations: string;
}

interface ClassificationMeta {
  classification: "civil" | "criminal" | "both";
  primaryType: "civil" | "criminal";
  primarySpecialty: string;
  rationale: string;
  terminology: { term: string; plainMeaning: string }[];
  mode: "gemini_ai" | "rule_assisted";
}

interface ConversationItem {
  id: string;
  question: string;
  category: string;
  language: "en" | "hi";
  sourceMode: string;
  detectedCategory: string;
  classification?: ClassificationMeta;
  structured: StructuredAnswer;
  createdAt: string;
}

const CATEGORIES = [
  "Consumer law",
  "Property law",
  "Employment law",
  "Civil law",
  "Constitutional law",
  "Family law",
  "Criminal law",
  "Corporate law",
  "Cyber law",
  "Tax law",
  "Other legal matters",
];

function AssistantInner() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"text" | "voice">(() =>
    searchParams.get("mode") === "voice" ? "voice" : "text"
  );
  const [question, setQuestion] = useState(() => searchParams.get("q") ?? "");
  const [category, setCategory] = useState("Consumer law");
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ConversationItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const askQuestion = async (qText: string) => {
    if (!qText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: qText, category, language }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to process legal query.");
        return;
      }
      const item: ConversationItem = {
        id: `ai-${Date.now()}`,
        question: qText,
        category,
        language,
        sourceMode: data.sourceMode,
        detectedCategory: data.detectedCategory,
        classification: data.classification,
        structured: data.structured,
        createdAt: new Date().toISOString(),
      };
      setHistory((prev) => [item, ...prev]);
      setQuestion("");
    } catch {
      setError("Network error while reaching NYAI.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askQuestion(question);
  };

  const handleCopy = (item: ConversationItem) => {
    const summary = [
      `NYAI — ${item.detectedCategory}`,
      `Understanding: ${item.structured.understanding}`,
      `Options:\n- ${item.structured.options.join("\n- ")}`,
      `Suggested next steps:\n- ${item.structured.nextSteps.join("\n- ")}`,
      `Limitations: ${item.structured.limitations}`,
    ].join("\n\n");
    navigator.clipboard.writeText(summary);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 nyaya-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <Scale className="w-3.5 h-3.5" strokeWidth={1.5} />
            NYAI · Grounded Legal Information
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            Ask NYAI
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            Describe a legal issue in English or Hindi. Responses are grounded
            in verified Indian statutory portals and clearly separate legal
            information from professional legal advice.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#0F1E33]/14 bg-[#FAF8F4] p-0.5">
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`h-8 px-3 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                mode === "text"
                  ? "bg-[#0F1E33] text-white"
                  : "text-[#435166] hover:text-[#0F1E33]"
              }`}
            >
              Ask NYAI
            </button>
            <button
              type="button"
              onClick={() => setMode("voice")}
              className={`h-8 px-3 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === "voice"
                  ? "bg-[#0F1E33] text-white"
                  : "text-[#435166] hover:text-[#0F1E33]"
              }`}
            >
              <Mic className="w-3.5 h-3.5" strokeWidth={1.5} />
              NYAYA Voice
            </button>
          </div>
          {mode === "text" && (
            <button
              type="button"
              onClick={() => setLanguage((l) => (l === "en" ? "hi" : "en"))}
              className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F3EFE6]"
            >
              <Languages className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
              {language === "en" ? "English" : "हिन्दी (Hindi)"}
            </button>
          )}
        </div>
      </div>

      {mode === "voice" ? (
        <NyayaVoicePanel />
      ) : (
        <>
      {/* Input Card */}
      <form
        onSubmit={handleSubmit}
        className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.slice(0, 6).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-8 px-3 rounded-lg text-[12px] cursor-pointer transition-colors ${
                  category === cat
                    ? "bg-[#0F1E33] text-white font-medium"
                    : "bg-[#FAF8F4] text-[#435166] hover:bg-[#F3EFE6]"
                }`}
              >
                {cat}
              </button>
            ))}
            <select
              aria-label="More legal categories"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-8 px-2.5 rounded-lg border border-[#0F1E33]/12 bg-[#FAF8F4] text-[12px] text-[#435166]"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <textarea
          required
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            language === "hi"
              ? "अपनी कानूनी समस्या सरल भाषा में लिखें (जैसे: बिल्डर ने फ्लैट का कब्ज़ा 2 साल से नहीं दिया)..."
              : "Describe your situation, e.g. Builder delayed apartment possession by 26 months after full payment, or manufacturer refused warranty repair..."
          }
          className="w-full p-3.5 rounded-xl border border-[#0F1E33]/14 bg-[#FAF8F4] text-[14px] text-[#0F1E33]"
        />

        {error && (
          <div className="text-[13px] text-[#9E2A2B] bg-[#FCEDEE] px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 text-[12px]">
            {[
              "Builder delayed possession by 26 months",
              "Defective medical equipment warranty refund",
              "Employer withheld gratuity after resignation",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setQuestion(sample)}
                className="px-2.5 py-1 rounded-md bg-[#F3EFE6] text-[#435166] hover:text-[#0F1E33] cursor-pointer"
              >
                {sample}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="h-10 px-5 rounded-lg bg-[#0F1E33] text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-[#1A2F4D] disabled:opacity-60 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
            {loading ? "Retrieving sources..." : "Get legal brief"}
          </button>
        </div>
      </form>

      {/* Structured Responses */}
      {history.length === 0 ? (
        <div className="nyaya-surface-subtle rounded-2xl p-8 text-center space-y-2">
          <Sparkles className="w-5 h-5 text-[#7D5C1E] mx-auto" strokeWidth={1.5} />
          <div className="text-[15px] font-medium text-[#0F1E33]">
            Structured legal information ready
          </div>
          <p className="text-[13px] text-[#435166] max-w-lg mx-auto">
            Every reply cites official portals (India Code, NALSA, RTI Online)
            and outlines options, documents needed, and next steps.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {history.map((item) => (
            <article
              key={item.id}
              className="nyaya-surface rounded-2xl p-6 sm:p-7 space-y-6 nyaya-shadow-sm"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#0F1E33]/8 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-mono-meta text-[#7D5C1E]">
                    <span>{item.detectedCategory}</span>
                    {item.classification && (
                      <>
                        <span>·</span>
                        <span className="uppercase">
                          {item.classification.classification === "both"
                            ? "Civil & Criminal"
                            : `${item.classification.classification} Law`}
                        </span>
                      </>
                    )}
                    <span>·</span>
                    <span>
                      {item.sourceMode === "gemini_rag"
                        ? "Gemini RAG"
                        : "Verified Corpus Grounded"}
                    </span>
                    <span>·</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                  <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                    {item.question}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="h-8 px-3 rounded-lg border border-[#0F1E33]/12 bg-white hover:bg-[#F3EFE6] text-[12px] text-[#0F1E33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    {copiedId === item.id ? "Copied" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => askQuestion(item.question)}
                    className="h-8 px-3 rounded-lg border border-[#0F1E33]/12 bg-white hover:bg-[#F3EFE6] text-[12px] text-[#0F1E33] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Regenerate
                  </button>
                </div>
              </div>

              {/* 7 Structured Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2 space-y-1.5">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    1. Understanding your situation
                  </h3>
                  <p className="text-[14px] text-[#0F1E33] leading-relaxed">
                    {item.structured.understanding}
                  </p>
                  {item.classification && (
                    <div className="mt-2 rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3.5 text-[13px] text-[#435166] space-y-1">
                      <div className="font-medium text-[#0F1E33]">
                        Legal Classification:{" "}
                        {item.classification.classification === "both"
                          ? "Civil & Criminal Law"
                          : item.classification.classification === "criminal"
                          ? "Criminal Law"
                          : "Civil Law"}{" "}
                        · Suggested Specialty: {item.classification.primarySpecialty}
                      </div>
                      <div>{item.classification.rationale}</div>
                    </div>
                  )}
                </div>

                {item.classification && item.classification.terminology.length > 0 && (
                  <div className="md:col-span-2 space-y-2">
                    <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                      Key legal terms explained simply
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {item.classification.terminology.map((t) => (
                        <div
                          key={t.term}
                          className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-3 text-[13px]"
                        >
                          <div className="font-medium text-[#0F1E33]">{t.term}</div>
                          <div className="text-[#435166] mt-0.5">{t.plainMeaning}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="md:col-span-2 space-y-2.5">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    2. Potentially relevant laws
                  </h3>
                  {item.structured.relevantLaws.length === 0 ? (
                    <p className="text-[13px] text-[#435166]">
                      No exact statutory passage matched in the verified index.
                      Refer to the official portals below or consult an advocate.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {item.structured.relevantLaws.map((law) => (
                        <div
                          key={law.citation}
                          className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 space-y-1.5"
                        >
                          <div className="text-[14px] font-medium text-[#0F1E33]">
                            {law.title}
                          </div>
                          <div className="font-mono-meta text-[11px] text-[#7D5C1E]">
                            {law.citation}
                          </div>
                          <p className="text-[13px] text-[#435166] leading-relaxed">
                            {law.excerpt}
                          </p>
                          <a
                            href={law.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F1E33] hover:text-[#7D5C1E] pt-1"
                          >
                            {law.portalName}
                            <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    3. What your options are
                  </h3>
                  <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-4">
                    {item.structured.options.map((opt) => (
                      <li key={opt}>{opt}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    4. Suggested next steps
                  </h3>
                  <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-4">
                    {item.structured.nextSteps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    5. Documents you may need
                  </h3>
                  <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-4">
                    {item.structured.documentsNeeded.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h3 className="text-[13px] font-medium text-[#7D5C1E]">
                    6. Official resources
                  </h3>
                  <ul className="space-y-1.5 text-[13px]">
                    {item.structured.officialResources.map((r) => (
                      <li key={r.url}>
                        <a
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0F1E33] hover:text-[#7D5C1E] inline-flex items-center gap-1 underline underline-offset-4"
                        >
                          {r.name}
                          <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="md:col-span-2 rounded-xl bg-[#F3EFE6] border border-[#0F1E33]/10 p-4 text-[12px] text-[#435166]">
                  <span className="font-medium text-[#0F1E33]">
                    7. Important limitations:{" "}
                  </span>
                  {item.structured.limitations}
                </div>
              </div>

              <div className="pt-2 border-t border-[#0F1E33]/8 flex flex-wrap items-center justify-between gap-3">
                <span className="text-[12px] text-[#6F7B8C]">
                  Ready to seek qualified counsel or draft a notice?
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/documents"
                    className="h-9 px-3.5 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px] text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center gap-1.5"
                  >
                    Draft in Document Studio
                  </Link>
                  <Link
                    href="/citizen"
                    className="h-9 px-3.5 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1A2F4D]"
                  >
                    Post anonymised request in Connect
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-[14px] text-[#7C8088]">
          Loading NYAI assistant...
        </div>
      }
    >
      <AssistantInner />
    </Suspense>
  );
}
