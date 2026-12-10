"use client";

import React, { useState } from "react";
import { ExternalLink, Globe, Phone, Search } from "lucide-react";
import { PUBLIC_JUSTICE_RESOURCES } from "@/lib/legal-corpus";
import { formatDate } from "@/lib/format";

const CATEGORIES = [
  "All",
  "Legal Aid",
  "Consumer",
  "Transparency & RTI",
  "Public Grievance",
  "Digital Advisory",
] as const;

export default function JusticeNavigatorPage() {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("All");

  const filtered = PUBLIC_JUSTICE_RESOURCES.filter((r) => {
    const matchCat = catFilter === "All" || r.category === catFilter;
    const matchQuery =
      !search.trim() ||
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.purpose.toLowerCase().includes(search.toLowerCase()) ||
      r.location.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="space-y-6 nyaya-enter">
      <div className="border-b border-[#0F1E33]/10 pb-6 space-y-1.5">
        <div className="text-[12px] font-mono-meta text-[#7D5C1E]">
          Justice Navigator · Verified Public Institutions
        </div>
        <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
          Official legal aid & grievance portals
        </h1>
        <p className="text-[14px] text-[#435166] max-w-2xl">
          Verified directory of Indian statutory legal aid bodies and official
          grievance redressal portals with eligibility and direct links.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`h-8 px-3 rounded-lg text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                catFilter === c
                  ? "bg-[#0F1E33] text-white font-medium"
                  : "bg-white border border-[#0F1E33]/12 text-[#435166] hover:bg-[#F3EFE6]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative md:w-72">
          <Search
            className="w-4 h-4 text-[#6F7B8C] absolute left-3 top-2.5"
            strokeWidth={1.5}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search portal or service"
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#0F1E33]/14 bg-white text-[13px]"
          />
        </div>
      </div>

      {/* Resource Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((res) => (
          <div
            key={res.id}
            className="nyaya-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 nyaya-shadow-sm"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-mono-meta text-[#7D5C1E]">
                  {res.category} · {res.location}
                </span>
                <span className="text-[11px] font-mono-meta text-[#6F7B8C]">
                  Verified {formatDate(res.verifiedDate)}
                </span>
              </div>

              <h2 className="font-editorial text-[21px] font-medium text-[#0F1E33]">
                {res.name}
              </h2>

              <p className="text-[13px] text-[#435166] leading-relaxed">
                {res.purpose}
              </p>

              <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/8 p-3 text-[12px] text-[#435166]">
                <span className="font-medium text-[#0F1E33]">Eligibility: </span>
                {res.eligibility}
              </div>
            </div>

            <div className="pt-3 border-t border-[#0F1E33]/8 flex flex-wrap items-center justify-between gap-3 text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[#435166]">
                <Phone className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                {res.contact}
              </span>

              <a
                href={res.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#0F1E33] hover:text-[#7D5C1E]"
              >
                <Globe className="w-3.5 h-3.5" strokeWidth={1.5} />
                Official portal
                <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
