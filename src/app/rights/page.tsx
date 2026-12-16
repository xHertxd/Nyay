"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Languages,
  Search,
  ShieldAlert,
} from "lucide-react";
import {
  KNOW_YOUR_RIGHTS_TOPICS,
  type KnowYourRightsTopic,
} from "@/lib/legal-corpus";

export default function KnowYourRightsPage() {
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [category, setCategory] = useState<
    "All" | KnowYourRightsTopic["category"]
  >("All");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return KNOW_YOUR_RIGHTS_TOPICS.filter((t) => {
      if (category !== "All" && t.category !== category) return false;
      if (!q) return true;
      return (
        t.titleEn.toLowerCase().includes(q) ||
        t.titleHi.toLowerCase().includes(q) ||
        t.summaryEn.toLowerCase().includes(q) ||
        t.summaryHi.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  return (
    <div className="max-w-5xl mx-auto space-y-8 nyaya-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0F1E33]/10 pb-6">
        <div className="space-y-1.5">
          <div className="text-[12px] font-mono-meta text-[#7D5C1E] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" strokeWidth={1.5} />
            Know Your Rights · {lang === "en" ? "English" : "हिन्दी"}
          </div>
          <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
            {lang === "en" ? "Know your basic legal rights" : "अपने बुनियादी कानूनी अधिकार जानें"}
          </h1>
          <p className="text-[14px] text-[#435166] max-w-2xl">
            {lang === "en"
              ? "Plain-language civil, criminal, and emergency protections in India, practical next steps, and links to verified official portals."
              : "सरल भाषा में दीवानी, फौजदारी और आपातकालीन कानूनी अधिकार, व्यावहारिक अगले कदम और सत्यापित सरकारी पोर्टल लिंक।"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setLang((l) => (l === "en" ? "hi" : "en"))}
          className="h-10 px-4 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#F3EFE6] cursor-pointer w-fit"
        >
          <Languages className="w-4 h-4 text-[#7D5C1E]" strokeWidth={1.5} />
          {lang === "en" ? "हिन्दी में पढ़ें (Hindi)" : "Read in English"}
        </button>
      </div>

      {/* Urgent Emergency Strip */}
      <div className="rounded-xl border border-[#9E2A2B]/25 bg-[#FCEDEE]/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-[13px] text-[#7A1D1E]">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <span>
            {lang === "en"
              ? "Urgent helplines (Free 24x7): Police / Emergency 112 · Women Helpline 181 · Cyber Fraud 1930 · NALSA Free Legal Aid 15100"
              : "आपातकालीन मुफ्त हेल्पलाइन (24x7): पुलिस 112 · महिला हेल्पलाइन 181 · साइबर ठगी 1930 · NALSA मुफ्त कानूनी सहायता 15100"}
          </span>
        </div>
        <Link
          href="/triage"
          className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium inline-flex items-center gap-1 shrink-0 w-fit"
        >
          {lang === "en" ? "Guided problem triage" : "समस्या मार्गदर्शक"}
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
        </Link>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["All", "Emergency & Safety", "Criminal", "Civil"] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`h-8 px-3 rounded-lg text-[12px] border cursor-pointer ${
                  category === cat
                    ? "bg-[#0F1E33] text-white border-[#0F1E33]"
                    : "bg-white text-[#435166] border-[#0F1E33]/12 hover:bg-[#F3EFE6]"
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        <div className="relative sm:w-72">
          <Search
            className="w-4 h-4 text-[#6F7B8C] absolute left-3 top-2.5"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === "en"
                ? "Search situation (arrest, rent, salary, UPI)..."
                : "विषय खोजें (गिरफ्तारी, किराया, वेतन, UPI)..."
            }
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px] text-[#0F1E33]"
          />
        </div>
      </div>

      {/* Topics */}
      <div className="space-y-5">
        {filtered.map((topic) => {
          const title = lang === "en" ? topic.titleEn : topic.titleHi;
          const summary = lang === "en" ? topic.summaryEn : topic.summaryHi;
          const rights = lang === "en" ? topic.rightsEn : topic.rightsHi;
          const steps = lang === "en" ? topic.nextStepsEn : topic.nextStepsHi;

          return (
            <article
              key={topic.id}
              id={topic.id}
              className="nyaya-surface rounded-2xl p-5 sm:p-6 space-y-4 nyaya-shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#0F1E33]/8 pb-3">
                <div className="space-y-1">
                  <span
                    className={`inline-block text-[11px] font-mono-meta px-2 py-0.5 rounded ${
                      topic.category === "Emergency & Safety"
                        ? "bg-[#FCEDEE] text-[#9E2A2B]"
                        : topic.category === "Criminal"
                        ? "bg-[#FBF2E4] text-[#9A580A]"
                        : "bg-[#E6F2EC] text-[#265E43]"
                    }`}
                  >
                    {topic.category}
                  </span>
                  <h2 className="font-editorial text-[22px] font-medium text-[#0F1E33]">
                    {title}
                  </h2>
                </div>

                <a
                  href={topic.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] text-[#7D5C1E] hover:underline inline-flex items-center gap-1"
                >
                  {topic.officialSourceName}
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              </div>

              <p className="text-[14px] text-[#435166] leading-relaxed">
                {summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 space-y-2">
                  <div className="text-[12px] font-medium text-[#0F1E33]">
                    {lang === "en" ? "Your key rights" : "आपके मुख्य अधिकार"}
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[#435166] list-disc pl-4">
                    {rights.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 space-y-2">
                  <div className="text-[12px] font-medium text-[#0F1E33]">
                    {lang === "en" ? "Practical next steps" : "अगले व्यावहारिक कदम"}
                  </div>
                  <ol className="space-y-1.5 text-[13px] text-[#435166] list-decimal pl-4">
                    {steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <Link
                  href="/legal-aid"
                  className="h-8 px-3 rounded-lg border border-[#0F1E33]/14 text-[12px] font-medium text-[#0F1E33] hover:bg-[#F3EFE6] inline-flex items-center"
                >
                  {lang === "en"
                    ? "Check free legal aid"
                    : "मुफ्त कानूनी सहायता जांचें"}
                </Link>
                <Link
                  href="/assistant"
                  className="h-8 px-3 rounded-lg bg-[#0F1E33] text-white text-[12px] font-medium hover:bg-[#1A2F4D] inline-flex items-center gap-1"
                >
                  {lang === "en" ? "Ask NYAI" : "NYAI से पूछें"}
                  <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
