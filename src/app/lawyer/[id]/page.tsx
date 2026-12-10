"use client";

import React, { use } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, Scale, ShieldCheck } from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";

export default function LawyerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { getProfile } = useNyaya();
  const profile = getProfile(id);

  if (!profile || profile.role !== "lawyer") {
    return (
      <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-2xl p-8 space-y-4">
        <h1 className="font-editorial text-[24px] font-medium text-[#0F1E33]">
          Advocate profile not found
        </h1>
        <Link
          href="/connect"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#7D5C1E]"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Return to NYAYA Connect
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 nyaya-enter">
      <Link
        href="/connect"
        className="inline-flex items-center gap-1.5 text-[13px] text-[#435166] hover:text-[#0F1E33]"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
        Back to NYAYA Connect
      </Link>

      <div className="nyaya-surface rounded-2xl p-6 sm:p-8 space-y-6 nyaya-shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#0F1E33]/8 pb-5">
          <div className="space-y-1.5">
            <div className="font-mono-meta text-[12px] text-[#7D5C1E]">
              Fictional Demo Profile · Bar Council Record
            </div>
            <h1 className="font-editorial text-[32px] font-medium text-[#0F1E33]">
              {profile.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#435166]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#7D5C1E]" strokeWidth={1.5} />
                {profile.city}
              </span>
              <span>·</span>
              <span className="font-mono-meta">
                Enrolment {profile.barCouncilId} ({profile.enrollmentYear})
              </span>
              <span>·</span>
              <span>{profile.yearsExperience} years in practice</span>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#ECF5F0] text-[#1E6B47] text-[12px] font-medium shrink-0">
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            {profile.verified ? "Verified in demo" : "Pending review"}
          </span>
        </div>

        <div className="space-y-2">
          <h2 className="text-[13px] font-medium text-[#6F7B8C]">
            Practice biography
          </h2>
          <p className="text-[15px] text-[#0F1E33] leading-relaxed">
            {profile.bio}
          </p>
        </div>

        {profile.practiceAreas && (
          <div className="space-y-2">
            <h2 className="text-[13px] font-medium text-[#6F7B8C]">
              Practice areas
            </h2>
            <div className="flex flex-wrap gap-2">
              {profile.practiceAreas.map((area) => (
                <span
                  key={area}
                  className="px-3 py-1 rounded-lg bg-[#FAF8F4] border border-[#0F1E33]/10 text-[13px] text-[#0F1E33]"
                >
                  {area}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl bg-[#FAF8F4] border border-[#0F1E33]/10 p-4 text-[12px] text-[#435166] flex items-start gap-2.5">
          <Scale className="w-4 h-4 text-[#7D5C1E] shrink-0 mt-0.5" strokeWidth={1.5} />
          <span>
            Displayed purely for informational verification under NYAY’s
            consent-based matching model. No promotional claims, paid boosts, or
            unverified success statistics are shown.
          </span>
        </div>
      </div>
    </div>
  );
}
