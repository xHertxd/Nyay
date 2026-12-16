"use client";

import React, { use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  MapPin,
  Phone,
  Scale,
  ShieldCheck,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import {
  formatCategoryLabel,
  formatFeeRange,
} from "@/lib/legal-classifications";
import { LawyerReviewSection } from "@/components/reviews/LawyerReviewSection";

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
      <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-xl p-8 space-y-4">
        <h1 className="font-editorial text-[24px] font-normal text-[#15191F]">
          Advocate profile not found
        </h1>
        <Link
          href="/connect"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#9A742B]"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Return to Advocate Directory
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 nyaya-enter">
      <Link
        href="/connect"
        className="inline-flex items-center gap-1.5 text-[13px] text-[#555961] hover:text-[#15191F]"
      >
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
        Back to Advocate Directory
      </Link>

      <div className="nyaya-surface rounded-xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E5E2DA] pb-5">
          <div className="space-y-1.5">
            <div className="font-mono-meta text-[12px] text-[#9A742B]">
              {profile.uniqueCode || "Advocate Record"} ·{" "}
              {formatCategoryLabel(profile.lawyerCategory)}
            </div>
            <h1 className="font-editorial text-[32px] font-normal text-[#15191F]">
              {profile.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#555961]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                {profile.jurisdiction || profile.city}
              </span>
              {profile.barCouncilId && (
                <>
                  <span>·</span>
                  <span className="font-mono-meta">
                    {profile.stateBarCouncil} ({profile.barCouncilId})
                  </span>
                </>
              )}
              <span>·</span>
              <span>{profile.yearsExperience ?? 0} years in practice</span>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[12px] font-medium shrink-0 ${
              profile.verified
                ? "bg-[#EEF5F1] text-[#2D6A4F]"
                : "bg-[#FAF2E6] text-[#8F530B]"
            }`}
          >
            <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            {profile.verified ? "Bar Verified" : "Pending review"}
          </span>
        </div>

        {/* Key Professional Specs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg bg-[#F7F6F2] border border-[#E5E2DA] p-4 text-[13px]">
          <div>
            <div className="text-[11px] text-[#7C8088]">Qualifications</div>
            <div className="font-medium text-[#15191F] mt-0.5">
              {profile.qualifications || "Specified upon verification"}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#7C8088]">
              Hearing fee range
            </div>
            <div className="font-mono-meta font-medium text-[#15191F] mt-0.5">
              {formatFeeRange(profile.feeMin, profile.feeMax)}
            </div>
          </div>
        </div>

        {profile.bio && (
          <div className="space-y-2">
            <h2 className="text-[13px] font-medium text-[#7C8088]">
              Practice biography
            </h2>
            <p className="text-[15px] text-[#15191F] leading-relaxed">
              {profile.bio}
            </p>
          </div>
        )}

        {/* Separated Civil & Criminal Specialties */}
        <div className="space-y-4">
          {(profile.civilSpecialties ?? []).length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[13px] font-medium text-[#7C8088]">
                Civil Law Specialties
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile.civilSpecialties!.map((area) => (
                  <span
                    key={area}
                    className="px-3 py-1 rounded-lg bg-[#EFEDE7] text-[13px] text-[#15191F]"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(profile.criminalSpecialties ?? []).length > 0 && (
            <div className="space-y-2">
              <h2 className="text-[13px] font-medium text-[#7C8088]">
                Criminal Law Specialties
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile.criminalSpecialties!.map((area) => (
                  <span
                    key={area}
                    className="px-3 py-1 rounded-lg bg-[#EFEDE7] text-[13px] text-[#15191F]"
                  >
                    {area}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {(typeof profile.casesWon === "number" ||
          typeof profile.casesLost === "number") && (
          <div className="rounded-lg border border-[#E5E2DA] p-4 space-y-1 text-[13px]">
            <div className="font-medium text-[#15191F]">
              Disclosed Case Outcome Records: {profile.casesWon ?? 0} Won ·{" "}
              {profile.casesLost ?? 0} Lost
            </div>
            {profile.outcomeDefinitionNote && (
              <div className="text-[12px] text-[#555961]">
                Outcome basis: {profile.outcomeDefinitionNote}
              </div>
            )}
          </div>
        )}

        {/* Dual Contact Channels */}
        <div className="pt-2 border-t border-[#E5E2DA] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {profile.publicContactEmail && (
              <a
                href={`mailto:${profile.publicContactEmail}`}
                className="h-9 px-3.5 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-medium text-[#15191F] inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                {profile.publicContactEmail}
              </a>
            )}
            {profile.publicContactPhone && (
              <a
                href={`tel:${profile.publicContactPhone}`}
                className="h-9 px-3.5 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] font-mono-meta text-[#15191F] inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                {profile.publicContactPhone}
              </a>
            )}
          </div>

          <Link
            href="/citizen"
            className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
          >
            Submit Case Offer for CaseLink
          </Link>
        </div>

        <div className="rounded-lg bg-[#F7F6F2] border border-[#E5E2DA] p-4 text-[12px] text-[#555961] flex items-start gap-2.5">
          <Scale className="w-4 h-4 text-[#9A742B] shrink-0 mt-0.5" strokeWidth={1.5} />
          <span>
            Displayed for informational directory discovery under NYAY’s
            consent-based connection model. Connections require an advocate-issued
            single-use CaseLink code and full 5-point citizen verification.
          </span>
        </div>
      </div>

      {/* Verified Client Ratings & Reviews */}
      <LawyerReviewSection lawyerId={profile.id} lawyerName={profile.fullName} />
    </div>
  );
}
