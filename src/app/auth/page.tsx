"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserPlus,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import type { VerificationDocumentUpload } from "@/types/nyaya";

async function readUploadFile(file: File): Promise<VerificationDocumentUpload> {
  let previewText = `Uploaded document: ${file.name}\nType: ${file.type || "Document"}\nSize: ${Math.round(file.size / 1024)} KB`;
  let dataUrl: string | undefined;

  if (file.type.startsWith("text/")) {
    previewText = await file.text();
  } else if (file.size <= 3 * 1024 * 1024) {
    dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.readAsDataURL(file);
    });
  }

  return {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    sizeBytes: file.size,
    previewText,
    dataUrl,
  };
}

export default function AuthOnboardingPage() {
  const {
    state,
    activeUser,
    switchActiveUser,
    createAccountWithVerification,
  } = useNyaya();

  const [roleTab, setRoleTab] = useState<"citizen" | "lawyer">("citizen");
  const [aadhaarName, setAadhaarName] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");
  const [city, setCity] = useState("New Delhi");
  const [aadhaarFile, setAadhaarFile] =
    useState<VerificationDocumentUpload | null>(null);

  // Lawyer-specific fields
  const [stateBarCouncil, setStateBarCouncil] = useState("Bar Council of Delhi");
  const [barCouncilId, setBarCouncilId] = useState("");
  const [enrollmentDate, setEnrollmentDate] = useState("");
  const [practiceAreasText, setPracticeAreasText] = useState(
    "Consumer Protection, Civil Recovery"
  );
  const [yearsExperience, setYearsExperience] = useState("5");
  const [bio, setBio] = useState("");
  const [barCertFile, setBarCertFile] =
    useState<VerificationDocumentUpload | null>(null);

  const [aadhaarConsent, setAadhaarConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const handleAadhaarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await readUploadFile(file);
    setAadhaarFile(parsed);
    setError(null);
  };

  const handleBarCertFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const parsed = await readUploadFile(file);
    setBarCertFile(parsed);
    setError(null);
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    const digits = aadhaarLast4.replace(/\D/g, "");
    if (!aadhaarName.trim() || digits.length !== 4) {
      setError(
        "Enter your full legal name exactly as printed on your Aadhaar card and the last 4 digits."
      );
      return;
    }

    if (!aadhaarFile) {
      setError(
        "You must upload a copy of your Aadhaar card for administrative matching before creating an account."
      );
      return;
    }

    if (roleTab === "lawyer") {
      if (!barCouncilId.trim() || !stateBarCouncil.trim()) {
        setError(
          "Advocates must enter their State Bar Council and Bar enrolment number."
        );
        return;
      }
      if (!barCertFile) {
        setError(
          "Advocates must upload their Bar Council Enrolment Certificate or Certificate of Practice (COP) for admin review."
        );
        return;
      }
    }

    if (!aadhaarConsent) {
      setError(
        "Confirm that the entered details match your uploaded documents."
      );
      return;
    }

    const { profile } = createAccountWithVerification({
      role: roleTab,
      aadhaarMatchedName: aadhaarName,
      aadhaarLast4: digits,
      city,
      aadhaarDocument: aadhaarFile,
      stateBarCouncil: roleTab === "lawyer" ? stateBarCouncil : undefined,
      barCouncilId: roleTab === "lawyer" ? barCouncilId : undefined,
      enrollmentDate: roleTab === "lawyer" ? enrollmentDate : undefined,
      practiceAreas:
        roleTab === "lawyer"
          ? practiceAreasText
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      yearsExperience:
        roleTab === "lawyer" ? Number(yearsExperience) || 1 : undefined,
      bio: roleTab === "lawyer" ? bio : undefined,
      barCertificateDocument:
        roleTab === "lawyer" ? barCertFile ?? undefined : undefined,
    });

    setSubmittedNotice(
      `Account created for ${profile.fullName} with status "Pending Admin Verification". An administrator must inspect your uploaded Aadhaar card${
        roleTab === "lawyer" ? " and Bar Council certificate" : ""
      } and match your entered details before verification is granted.`
    );

    setAadhaarName("");
    setAadhaarLast4("");
    setAadhaarFile(null);
    setBarCouncilId("");
    setEnrollmentDate("");
    setBio("");
    setBarCertFile(null);
    setAadhaarConsent(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 nyaya-enter">
      <div className="border-b border-[#E5E2DA] pb-6 space-y-1.5">
        <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
          Account creation & Aadhaar verification
        </h1>
        <p className="text-[14px] text-[#555961]">
          Every account requires an Aadhaar card copy (plus Bar Council
          certificate for Advocates). Admin reviews and matches uploaded
          documents against entered details.
        </p>
      </div>

      {/* Current Account Status */}
      <div className="nyaya-surface rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[12px] text-[#7C8088]">Current active account</div>
            <div className="text-[15px] font-medium text-[#15191F]">
              {activeUser.fullName} · Aadhaar XXXX {activeUser.aadhaarLast4}
            </div>
          </div>

          {activeUser.verificationStatus === "pending" ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF2E6] text-[#8F530B] text-[12px] font-medium">
              <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
              Pending Admin Inspection
            </span>
          ) : activeUser.verificationStatus === "rejected" ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBF0F0] text-[#9E2A2B] text-[12px] font-medium">
              <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.5} />
              Rejected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF5F1] text-[#2D6A4F] text-[12px] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
              Verified & Aadhaar matched
            </span>
          )}
        </div>

        {activeUser.verificationRejectionReason && (
          <div className="border-l-2 border-[#9E2A2B] pl-3 text-[12px] text-[#9E2A2B]">
            Admin note: {activeUser.verificationRejectionReason}
          </div>
        )}

        <div className="pt-2 border-t border-[#E5E2DA] flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-[#7C8088] mr-1">
            Switch existing account:
          </span>
          {state.profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => switchActiveUser(p.id)}
              className={`h-8 px-3 rounded-md text-[12px] font-medium cursor-pointer transition-colors ${
                p.id === activeUser.id
                  ? "bg-[#14243A] text-white"
                  : "border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[#15191F]"
              }`}
            >
              {p.aadhaarMatchedName} (
              {p.role === "lawyer" ? "Advocate" : "Member"}
              {p.verificationStatus === "pending" ? " · Pending" : ""})
            </button>
          ))}
        </div>
      </div>

      {/* Create New Account Form */}
      <div className="nyaya-surface rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4 border-b border-[#E5E2DA] pb-3">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setRoleTab("citizen")}
              className={`pb-3 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
                roleTab === "citizen"
                  ? "border-[#14243A] text-[#15191F] font-medium"
                  : "border-transparent text-[#7C8088]"
              }`}
            >
              Create Member Account
            </button>
            <button
              type="button"
              onClick={() => setRoleTab("lawyer")}
              className={`pb-3 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
                roleTab === "lawyer"
                  ? "border-[#14243A] text-[#15191F] font-medium"
                  : "border-transparent text-[#7C8088]"
              }`}
            >
              Create Advocate Account
            </button>
          </div>
        </div>

        {submittedNotice && (
          <div className="rounded-lg border border-[#E5E2DA] bg-[#FAF2E6]/70 p-4 text-[13px] text-[#15191F] space-y-2">
            <div className="flex items-start gap-2 text-[#8F530B] font-medium">
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                strokeWidth={1.5}
              />
              <span>{submittedNotice}</span>
            </div>
            <div>
              <Link
                href="/admin"
                className="text-[12px] font-medium text-[#14243A] underline underline-offset-4"
              >
                Open Admin Console to inspect & approve uploaded documents →
              </Link>
            </div>
          </div>
        )}

        {error && (
          <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
            {error}
          </div>
        )}

        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Full legal name (exactly as on Aadhaar card)
              </label>
              <input
                required
                value={aadhaarName}
                onChange={(e) => setAadhaarName(e.target.value)}
                placeholder="e.g., Hemang Luthra"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Aadhaar last 4 digits
              </label>
              <input
                required
                maxLength={4}
                pattern="\d{4}"
                value={aadhaarLast4}
                onChange={(e) =>
                  setAadhaarLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="4821"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#15191F] mb-1">
              City & jurisdiction
            </label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
            />
          </div>

          {/* Required Aadhaar Card Copy Upload */}
          <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[13px] font-medium text-[#15191F]">
                Upload Aadhaar card copy (masked e-Aadhaar / PDF / JPG / PNG) *
              </label>
              {aadhaarFile && (
                <span className="text-[12px] text-[#2D6A4F] font-medium inline-flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {aadhaarFile.fileName}
                </span>
              )}
            </div>
            <label className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] text-[#15191F] inline-flex items-center gap-2 cursor-pointer">
              <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
              {aadhaarFile ? "Replace Aadhaar copy" : "Choose Aadhaar file"}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.txt"
                onChange={handleAadhaarFileChange}
                className="hidden"
              />
            </label>
          </div>

          {roleTab === "lawyer" && (
            <div className="space-y-4 pt-2 border-t border-[#E5E2DA]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    State Bar Council
                  </label>
                  <input
                    required
                    value={stateBarCouncil}
                    onChange={(e) => setStateBarCouncil(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Bar enrolment number
                  </label>
                  <input
                    required
                    value={barCouncilId}
                    onChange={(e) => setBarCouncilId(e.target.value)}
                    placeholder="e.g., D/2847/2014"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Enrolment date
                  </label>
                  <input
                    required
                    type="date"
                    value={enrollmentDate}
                    onChange={(e) => setEnrollmentDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Practice areas (comma-separated)
                  </label>
                  <input
                    value={practiceAreasText}
                    onChange={(e) => setPracticeAreasText(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Years of experience
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Brief factual practice biography (forums & jurisdictions)..."
                className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
              />

              {/* Required Bar Certificate Upload */}
              <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-medium text-[#15191F]">
                    Upload Bar Council Enrolment Certificate / COP *
                  </label>
                  {barCertFile && (
                    <span className="text-[12px] text-[#2D6A4F] font-medium inline-flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {barCertFile.fileName}
                    </span>
                  )}
                </div>
                <label className="h-9 px-3.5 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[13px] text-[#15191F] inline-flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {barCertFile
                    ? "Replace Bar certificate"
                    : "Choose Bar certificate file"}
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.txt"
                    onChange={handleBarCertFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="border-l-2 border-[#9A742B] pl-3 py-0.5 text-[12px] text-[#555961] flex items-start gap-2">
                <Lock className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>
                  Uploading documents never auto-verifies an account. An
                  administrator must inspect both your Aadhaar card and Bar
                  Council certificate and match your entered details.
                </span>
              </div>
            </div>
          )}

          <label className="flex items-start gap-2.5 text-[13px] text-[#15191F] cursor-pointer">
            <input
              type="checkbox"
              checked={aadhaarConsent}
              onChange={(e) => setAadhaarConsent(e.target.checked)}
              className="mt-1 accent-[#14243A]"
            />
            <span>
              I confirm my entered name matches my Aadhaar card and submit my
              uploaded documents for administrator verification.
            </span>
          </label>

          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
          >
            {roleTab === "citizen" ? (
              <UserPlus className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
            )}
            {roleTab === "citizen"
              ? "Submit Member account for inspection"
              : "Submit Advocate account for inspection"}
          </button>
        </form>
      </div>
    </div>
  );
}
