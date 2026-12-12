"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  Lock,
  LogIn,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserPlus,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import type { VerificationDocumentUpload } from "@/types/nyaya";

type AuthMode = "login" | "create" | "manage";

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

function AuthOnboardingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");

  const {
    state,
    activeUser,
    activeStaffGrant,
    loginAccount,
    unlockStaffAccess,
    lockStaffAccess,
    updateAadhaarProfile,
    createAccountWithVerification,
  } = useNyaya();

  const mode: AuthMode =
    modeParam === "create" || modeParam === "manage" || modeParam === "login"
      ? modeParam
      : "login";

  const selectMode = (nextMode: AuthMode) => {
    setError(null);
    setSubmittedNotice(null);
    router.replace(`/auth?mode=${nextMode}`, { scroll: false });
  };

  // Shared status messages
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  // Login state
  const [loginMethod, setLoginMethod] = useState<"select" | "aadhaar">("select");
  const [selectedUserId, setSelectedUserId] = useState<string>(
    () => activeUser.id
  );
  const [loginAadhaarName, setLoginAadhaarName] = useState("");
  const [loginAadhaarLast4, setLoginAadhaarLast4] = useState("");
  const [loginStaffCode, setLoginStaffCode] = useState("");

  // Account creation state
  const [roleTab, setRoleTab] = useState<"citizen" | "lawyer">("citizen");
  const [aadhaarName, setAadhaarName] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");
  const [city, setCity] = useState("New Delhi");
  const [aadhaarFile, setAadhaarFile] =
    useState<VerificationDocumentUpload | null>(null);

  // Advocate-specific creation fields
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

  // Account management state (tracks edits scoped by activeUser.id)
  const [manageDraft, setManageDraft] = useState<{
    userId: string;
    name: string;
    last4: string;
    city: string;
  } | null>(null);
  const [manageStaffCode, setManageStaffCode] = useState("");

  const manageName =
    manageDraft?.userId === activeUser.id
      ? manageDraft.name
      : activeUser.aadhaarMatchedName;
  const manageLast4 =
    manageDraft?.userId === activeUser.id
      ? manageDraft.last4
      : activeUser.aadhaarLast4;
  const manageCity =
    manageDraft?.userId === activeUser.id
      ? manageDraft.city
      : activeUser.city;

  const setManageField = (field: "name" | "last4" | "city", val: string) => {
    setManageDraft({
      userId: activeUser.id,
      name: field === "name" ? val : manageName,
      last4: field === "last4" ? val : manageLast4,
      city: field === "city" ? val : manageCity,
    });
  };

  const mySubmissions = state.verificationSubmissions.filter(
    (s) => s.userId === activeUser.id
  );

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

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    const res =
      loginMethod === "select"
        ? loginAccount({
            userId: selectedUserId,
            staffAccessCode: loginStaffCode,
          })
        : loginAccount({
            aadhaarName: loginAadhaarName,
            aadhaarLast4: loginAadhaarLast4,
            staffAccessCode: loginStaffCode,
          });

    if (!res.ok || !res.user) {
      setError(res.error ?? "Unable to log in.");
      return;
    }

    if (res.staffGrant) {
      setSubmittedNotice(
        `Signed in as Citizen ${res.user.aadhaarMatchedName} with NYAY Staff Access: ${res.staffGrant.employeeName} (${res.staffGrant.designation}). Redirecting to Admin Console...`
      );
      setLoginStaffCode("");
      router.push("/admin");
      return;
    }

    setSubmittedNotice(
      `Signed in as ${res.user.fullName} (${
        res.user.role === "lawyer" ? "Advocate" : "Citizen"
      }).`
    );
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
      `Account created for ${profile.fullName} with status "Pending Admin Verification". An authorized NYAY staff verifier must inspect your uploaded Aadhaar card${
        roleTab === "lawyer" ? " and Bar Council certificate" : ""
      } before verification is granted.`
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

  const handleSaveProfileChanges = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    const digits = manageLast4.replace(/\D/g, "");
    if (!manageName.trim() || digits.length !== 4) {
      setError(
        "Aadhaar-matched name and exact 4-digit Aadhaar ending are required."
      );
      return;
    }

    updateAadhaarProfile({
      aadhaarMatchedName: manageName,
      aadhaarLast4: digits,
      city: manageCity,
    });

    setSubmittedNotice("Updated Aadhaar-matched profile details.");
  };

  const handleUnlockFromManage = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    const res = unlockStaffAccess(manageStaffCode);
    if (!res.ok || !res.grant) {
      setError(res.error ?? "Invalid staff access code.");
      return;
    }
    setManageStaffCode("");
    setSubmittedNotice(
      `Unlocked NYAY Staff session: ${res.grant.employeeName} (${res.grant.designation}).`
    );
    router.push("/admin");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 nyaya-enter">
      {/* Header + Top Tab Switcher */}
      <div className="border-b border-[#E5E2DA] pb-6 space-y-4">
        <div className="space-y-1.5">
          <div className="text-[12px] text-[#9A742B] font-medium">
            NYAY Account & Staff Portal
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            {mode === "login"
              ? "Sign in to NYAY"
              : mode === "create"
              ? "Create a verified NYAY account"
              : "Account management"}
          </h1>
          <p className="text-[14px] text-[#555961]">
            {mode === "login"
              ? "Sign in with your Citizen or Advocate identity. NYAY employees and the Main Big Admin sign in through a Citizen account paired with an assigned staff access code."
              : mode === "create"
              ? "Every account requires an Aadhaar card copy (plus Bar Council certificate for Advocates) before NYAY verification staff inspect and approve."
              : "Manage your Aadhaar-matched profile details, uploaded inspection documents, and Citizen staff access session."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { id: "login" as const, label: "Log in", icon: LogIn },
            { id: "create" as const, label: "Create new account", icon: UserPlus },
            { id: "manage" as const, label: "Account management", icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectMode(tab.id)}
                className={`nyaya-interactive h-9 px-3.5 rounded-lg text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer ${
                  active
                    ? "bg-[#14243A] text-white"
                    : "border border-[#E5E2DA] bg-white text-[#555961] hover:text-[#15191F] hover:bg-[#F7F6F2]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notices & Errors */}
      {submittedNotice && (
        <div className="rounded-lg border border-[#E5E2DA] bg-[#EEF5F1]/80 p-4 text-[13px] text-[#15191F] space-y-1.5">
          <div className="flex items-start gap-2 text-[#2D6A4F] font-medium">
            <CheckCircle2
              className="w-4 h-4 shrink-0 mt-0.5"
              strokeWidth={1.5}
            />
            <span>{submittedNotice}</span>
          </div>
          {activeStaffGrant && (
            <div>
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#14243A] underline underline-offset-4"
              >
                Open NYAY Staff Console <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
          {error}
        </div>
      )}

      {/* MODE 1: LOG IN */}
      {mode === "login" && (
        <div className="nyaya-surface rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#E5E2DA] pb-3">
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setLoginMethod("select")}
                className={`pb-3 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
                  loginMethod === "select"
                    ? "border-[#14243A] text-[#15191F] font-medium"
                    : "border-transparent text-[#7C8088]"
                }`}
              >
                Registered profiles
              </button>
              <button
                type="button"
                onClick={() => setLoginMethod("aadhaar")}
                className={`pb-3 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
                  loginMethod === "aadhaar"
                    ? "border-[#14243A] text-[#15191F] font-medium"
                    : "border-transparent text-[#7C8088]"
                }`}
              >
                Sign in with Aadhaar credentials
              </button>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-5">
            {loginMethod === "select" ? (
              <div className="space-y-2.5">
                <label className="block text-[13px] font-medium text-[#15191F]">
                  Choose registered Citizen or Advocate account
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {state.profiles.map((p) => {
                    const selected = selectedUserId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedUserId(p.id)}
                        className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? "border-[#14243A] bg-[#F7F6F2]"
                            : "border-[#E5E2DA] bg-white hover:bg-[#F7F6F2]/60"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-[#15191F] truncate">
                            {p.fullName}
                          </span>
                          <span
                            className={`text-[10px] font-mono-meta px-1.5 py-0.5 rounded ${
                              p.role === "citizen"
                                ? "bg-[#EFEDE7] text-[#14243A]"
                                : "bg-[#14243A] text-white"
                            }`}
                          >
                            {p.role === "citizen" ? "Citizen" : "Advocate"}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono-meta text-[#7C8088] mt-1">
                          Aadhaar XXXX {p.aadhaarLast4} ·{" "}
                          {p.verificationStatus === "approved"
                            ? "Verified"
                            : p.verificationStatus === "rejected"
                            ? "Rejected"
                            : "Pending inspection"}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                    Aadhaar legal name
                  </label>
                  <input
                    required
                    value={loginAadhaarName}
                    onChange={(e) => setLoginAadhaarName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                    Last 4 digits
                  </label>
                  <input
                    required
                    maxLength={4}
                    value={loginAadhaarLast4}
                    onChange={(e) =>
                      setLoginAadhaarLast4(
                        e.target.value.replace(/\D/g, "").slice(0, 4)
                      )
                    }
                    placeholder="4821"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta"
                  />
                </div>
              </div>
            )}

            {/* Citizen Staff / Admin Code Field */}
            <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[#15191F] inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                  NYAY Staff / Admin Access Code (Citizen login only)
                </label>
                <span className="text-[11px] text-[#7C8088]">Optional</span>
              </div>
              <input
                value={loginStaffCode}
                onChange={(e) => setLoginStaffCode(e.target.value)}
                placeholder="Enter assigned employee or Main Big Admin code (leave blank for standard sign in)"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-white text-[13px] font-mono-meta uppercase placeholder:normal-case"
              />
              <p className="text-[12px] text-[#555961]">
                Admin and NYAY employee dashboards open only when signing in as
                a Citizen with a valid access code granted by the Main Big Admin.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
              >
                <LogIn className="w-4 h-4" strokeWidth={1.5} />
                {loginStaffCode.trim()
                  ? "Sign in & open Staff Console"
                  : "Sign in to NYAY"}
              </button>

              <button
                type="button"
                onClick={() => selectMode("create")}
                className="text-[13px] text-[#555961] hover:text-[#15191F] underline underline-offset-4 cursor-pointer"
              >
                Need a new account? Create one →
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODE 2: CREATE NEW ACCOUNT */}
      {mode === "create" && (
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
                Create Citizen Account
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
                    setAadhaarLast4(
                      e.target.value.replace(/\D/g, "").slice(0, 4)
                    )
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
                    authorized NYAY verification officer must inspect both your
                    Aadhaar card and Bar Council certificate before approval.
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
                uploaded documents for verification inspection.
              </span>
            </label>

            <button
              type="submit"
              className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
            >
              {roleTab === "citizen" ? (
                <UserPlus className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              )}
              {roleTab === "citizen"
                ? "Create Citizen account & submit for inspection"
                : "Create Advocate account & submit for inspection"}
            </button>
          </form>
        </div>
      )}

      {/* MODE 3: ACCOUNT MANAGEMENT */}
      {mode === "manage" && (
        <div className="space-y-6">
          {/* Active Verification Status Card */}
          <div className="nyaya-surface rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4">
              <div>
                <div className="text-[12px] text-[#7C8088]">
                  Active account ·{" "}
                  {activeUser.role === "lawyer" ? "Advocate" : "Citizen"}
                </div>
                <div className="text-[18px] font-medium text-[#15191F] mt-0.5">
                  {activeUser.fullName}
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
                Inspection note: {activeUser.verificationRejectionReason}
              </div>
            )}

            <form onSubmit={handleSaveProfileChanges} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Aadhaar-matched legal name
                  </label>
                  <input
                    required
                    value={manageName}
                    onChange={(e) => setManageField("name", e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Aadhaar last 4 digits
                  </label>
                  <input
                    required
                    maxLength={4}
                    value={manageLast4}
                    onChange={(e) =>
                      setManageField(
                        "last4",
                        e.target.value.replace(/\D/g, "").slice(0, 4)
                      )
                    }
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] text-[#555961] mb-1">
                  City & jurisdiction
                </label>
                <input
                  required
                  value={manageCity}
                  onChange={(e) => setManageField("city", e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                />
              </div>

              <button
                type="submit"
                className="nyaya-interactive h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] cursor-pointer"
              >
                Save account details
              </button>
            </form>
          </div>

          {/* Submitted Verification Documents */}
          <div className="nyaya-surface rounded-xl p-6 space-y-3">
            <h2 className="font-editorial text-[20px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
              Uploaded verification records ({mySubmissions.length})
            </h2>
            {mySubmissions.length === 0 ? (
              <p className="text-[13px] text-[#7C8088]">
                Verified baseline profile. Any newly uploaded Aadhaar or Bar
                documents appear here.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA]">
                {mySubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]"
                  >
                    <div>
                      <div className="font-medium text-[#15191F]">
                        Aadhaar: {sub.aadhaarDocument.fileName}
                        {sub.barCertificateDocument
                          ? ` · Bar Cert: ${sub.barCertificateDocument.fileName}`
                          : ""}
                      </div>
                      <div className="text-[11px] font-mono-meta text-[#7C8088] mt-0.5">
                        Submitted for {sub.enteredAadhaarName} (XXXX{" "}
                        {sub.enteredAadhaarLast4})
                      </div>
                    </div>
                    <span className="text-[12px] font-medium capitalize text-[#555961]">
                      {sub.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Citizen Staff / Main Admin Access Activation */}
          <div className="nyaya-surface rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E2DA] pb-3">
              <div>
                <h2 className="font-editorial text-[20px] font-normal text-[#15191F]">
                  NYAY Employee & Admin Access
                </h2>
                <p className="text-[12px] text-[#7C8088] mt-0.5">
                  Requires signing in with a Citizen account and entering an
                  authorized employee or Main Big Admin code.
                </p>
              </div>
              <KeyRound className="w-4 h-4 text-[#9A742B]" strokeWidth={1.5} />
            </div>

            {activeUser.role !== "citizen" ? (
              <div className="border-l-2 border-[#9A742B] pl-3 py-1 text-[13px] text-[#555961] space-y-1.5">
                <p>
                  You are currently active as an Advocate ({activeUser.fullName}
                  ). Switch to or log in as a Citizen account in{" "}
                  <button
                    type="button"
                    onClick={() => selectMode("login")}
                    className="font-medium text-[#14243A] underline underline-offset-4 cursor-pointer"
                  >
                    Log in
                  </button>{" "}
                  to unlock a staff access code.
                </p>
              </div>
            ) : activeStaffGrant ? (
              <div className="rounded-lg border border-[#E5E2DA] bg-[#F5F0E3]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium text-[#15191F]">
                    Active staff grant: {activeStaffGrant.employeeName} ·{" "}
                    {activeStaffGrant.designation}
                  </div>
                  <div className="text-[12px] text-[#555961] mt-0.5">
                    Permissions:{" "}
                    {activeStaffGrant.isMainAdmin
                      ? "All Main Big Admin controls & employee code management"
                      : activeStaffGrant.permissions.join(", ")}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href="/admin"
                    className="h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    Open Console <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={lockStaffAccess}
                    className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[12px] text-[#555961] hover:text-[#15191F] cursor-pointer"
                  >
                    Lock
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleUnlockFromManage}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  required
                  value={manageStaffCode}
                  onChange={(e) => setManageStaffCode(e.target.value)}
                  placeholder="Enter employee or Main Admin access code..."
                  className="flex-1 h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta uppercase placeholder:normal-case"
                />
                <button
                  type="submit"
                  className="nyaya-interactive h-10 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Unlock Staff Console
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AuthOnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto py-12 text-[14px] text-[#7C8088]">
          Loading NYAY account portal...
        </div>
      }
    >
      <AuthOnboardingInner />
    </Suspense>
  );
}
