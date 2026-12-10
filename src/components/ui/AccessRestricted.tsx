"use client";

import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export function AccessRestricted({
  backHref = "/",
  backLabel = "Return to NYAY",
  reason = "You are not an authorised participant with granted client consent for this CaseLink workspace. Private case records, hearings, and documents remain strictly restricted.",
}: {
  backHref?: string;
  backLabel?: string;
  reason?: string;
}) {
  return (
    <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-2xl p-8 nyaya-shadow-sm space-y-5">
      <div className="w-10 h-10 rounded-lg bg-[#FCEDEE] text-[#9E2A2B] flex items-center justify-center">
        <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
      </div>
      <div className="space-y-2">
        <h1 className="font-editorial text-[26px] leading-tight font-medium text-[#0F1E33]">
          Access restricted
        </h1>
        <p className="text-[14px] text-[#435166] leading-relaxed">{reason}</p>
      </div>
      <div className="pt-2">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#0F1E33] text-white text-[13px] font-medium hover:bg-[#1A2F4D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
