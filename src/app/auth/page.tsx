"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  LogIn,
  Mail,
  Phone,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UserPlus,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import {
  CIVIL_SPECIALTIES,
  CRIMINAL_SPECIALTIES,
  type LawyerPracticeCategory,
} from "@/lib/legal-classifications";
import type { VerificationDocumentUpload } from "@/types/nyaya";

type AuthMode = "login" | "create" | "manage";

interface OtpConfigState {
  databaseConfigured: boolean;
  emailConfigured: boolean;
  smsConfigured: boolean;
  missing: string[];
}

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
    dockerDbReady,
    isAuthenticated,
    isAdminSession,
    emailAndPhoneVerified,
    activeUser,
    loginAccount,
    refreshServerState,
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

  // OTP provider live status
  const [otpConfig, setOtpConfig] = useState<OtpConfigState | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/api/otp/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setOtpConfig(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Shared notices
  const [error, setError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Universal standalone login state
  const [identifier, setIdentifier] = useState("");
  const [secret, setSecret] = useState("");

  // Compulsory Email & Phone OTP state (Create Account)
  const [roleTab, setRoleTab] = useState<"citizen" | "lawyer">("citizen");
  const [aadhaarName, setAadhaarName] = useState("");
  const [aadhaarLast4, setAadhaarLast4] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [emailVerifiedTarget, setEmailVerifiedTarget] = useState<string | null>(
    null
  );
  const [phoneVerifiedTarget, setPhoneVerifiedTarget] = useState<string | null>(
    null
  );
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [phoneCooldown, setPhoneCooldown] = useState(0);

  const [createPassword, setCreatePassword] = useState("");
  const [city, setCity] = useState("");
  const [jurisdiction, setJurisdiction] = useState("");
  const [aadhaarFile, setAadhaarFile] =
    useState<VerificationDocumentUpload | null>(null);

  // Advocate-specific creation fields
  const [stateBarCouncil, setStateBarCouncil] = useState("");
  const [barCouncilId, setBarCouncilId] = useState("");
  const [enrollmentDate, setEnrollmentDate] = useState("");
  const [lawyerCategory, setLawyerCategory] =
    useState<LawyerPracticeCategory>("civil");
  const [civilSpecialties, setCivilSpecialties] = useState<string[]>([]);
  const [criminalSpecialties, setCriminalSpecialties] = useState<string[]>([]);
  const [qualifications, setQualifications] = useState("");
  const [yearsExperience, setYearsExperience] = useState("1");
  const [feeMin, setFeeMin] = useState("");
  const [feeMax, setFeeMax] = useState("");
  const [publicContactEmail, setPublicContactEmail] = useState("");
  const [publicContactPhone, setPublicContactPhone] = useState("");
  const [bio, setBio] = useState("");
  const [barCertFile, setBarCertFile] =
    useState<VerificationDocumentUpload | null>(null);
  const [aadhaarConsent, setAadhaarConsent] = useState(false);

  // Cooldown timers
  useEffect(() => {
    if (emailCooldown <= 0) return;
    const t = window.setTimeout(() => setEmailCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [emailCooldown]);

  useEffect(() => {
    if (phoneCooldown <= 0) return;
    const t = window.setTimeout(() => setPhoneCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phoneCooldown]);

  // Account Management / Advocate Profile Edit State
  const [manageEmailInput, setManageEmailInput] = useState(
    activeUser.email ?? ""
  );
  const [managePhoneInput, setManagePhoneInput] = useState(
    activeUser.phone ?? ""
  );
  const [manageEmailOtp, setManageEmailOtp] = useState("");
  const [managePhoneOtp, setManagePhoneOtp] = useState("");

  const [editCategory, setEditCategory] = useState<LawyerPracticeCategory>(
    activeUser.lawyerCategory ?? "civil"
  );
  const [editCivilSpecs, setEditCivilSpecs] = useState<string[]>(
    activeUser.civilSpecialties ?? []
  );
  const [editCriminalSpecs, setEditCriminalSpecs] = useState<string[]>(
    activeUser.criminalSpecialties ?? []
  );
  const [editQualifications, setEditQualifications] = useState(
    activeUser.qualifications ?? ""
  );
  const [editJurisdiction, setEditJurisdiction] = useState(
    activeUser.jurisdiction ?? activeUser.city ?? ""
  );
  const [editYearsExp, setEditYearsExp] = useState(
    String(activeUser.yearsExperience ?? 0)
  );
  const [editFeeMin, setEditFeeMin] = useState(
    typeof activeUser.feeMin === "number" ? String(activeUser.feeMin) : ""
  );
  const [editFeeMax, setEditFeeMax] = useState(
    typeof activeUser.feeMax === "number" ? String(activeUser.feeMax) : ""
  );
  const [editPubEmail, setEditPubEmail] = useState(
    activeUser.publicContactEmail ?? ""
  );
  const [editPubPhone, setEditPubPhone] = useState(
    activeUser.publicContactPhone ?? ""
  );
  const [editCasesWon, setEditCasesWon] = useState(
    typeof activeUser.casesWon === "number" ? String(activeUser.casesWon) : ""
  );
  const [editCasesLost, setEditCasesLost] = useState(
    typeof activeUser.casesLost === "number" ? String(activeUser.casesLost) : ""
  );
  const [editOutcomeNote, setEditOutcomeNote] = useState(
    activeUser.outcomeDefinitionNote ?? ""
  );
  const [editBio, setEditBio] = useState(activeUser.bio ?? "");

  const toggleItem = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    item: string
  ) => {
    setList((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const handleSendOtp = async (
    channel: "email" | "phone",
    targetValue: string,
    purpose: "registration" | "migration"
  ) => {
    setError(null);
    setSubmittedNotice(null);
    if (!targetValue.trim()) {
      setError(
        channel === "email"
          ? "Enter a valid email address first."
          : "Enter a valid mobile phone number first."
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, target: targetValue, purpose }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const cfgNote = Array.isArray(data.missingConfig)
          ? ` Missing configuration: ${data.missingConfig.join(", ")}.`
          : "";
        setError((data.error || "Unable to send OTP.") + cfgNote);
        if (typeof data.cooldownSeconds === "number") {
          if (channel === "email") setEmailCooldown(data.cooldownSeconds);
          else setPhoneCooldown(data.cooldownSeconds);
        }
        return;
      }

      if (channel === "email") setEmailCooldown(data.cooldownSeconds ?? 60);
      else setPhoneCooldown(data.cooldownSeconds ?? 60);
      setSubmittedNotice(
        `OTP sent to ${data.target}. Valid for 10 minutes.`
      );
    } catch {
      setError("Network error while dispatching OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (
    channel: "email" | "phone",
    targetValue: string,
    codeValue: string,
    isMigration = false
  ) => {
    setError(null);
    setSubmittedNotice(null);
    setBusy(true);
    try {
      const res = await fetch("/api/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          target: targetValue,
          otp: codeValue.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "OTP verification failed.");
        return;
      }

      if (channel === "email") setEmailVerifiedTarget(data.target);
      else setPhoneVerifiedTarget(data.target);

      setSubmittedNotice(
        `${channel === "email" ? "Email" : "Mobile number"} verified successfully.`
      );
      if (isMigration) {
        await refreshServerState();
      }
    } catch {
      setError("Network error while verifying OTP.");
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);
    setBusy(true);

    try {
      if (dockerDbReady || otpConfig?.databaseConfigured) {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password: secret }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          await refreshServerState();
          setIdentifier("");
          setSecret("");
          if (data.kind === "admin") {
            router.push("/admin");
          } else if (data.user?.role === "lawyer") {
            router.push("/lawyer");
          } else {
            router.push("/dashboard");
          }
          return;
        }
        if (res.status !== 503) {
          setError(data.error ?? "Invalid credentials.");
          return;
        }
      }

      const localRes = loginAccount({ identifier, secret });
      if (!localRes.ok) {
        setError(localRes.error ?? "Invalid credentials.");
        return;
      }
      setIdentifier("");
      setSecret("");
      if (localRes.kind === "admin") router.push("/admin");
      else if (localRes.user?.role === "lawyer") router.push("/lawyer");
      else router.push("/dashboard");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);

    const digits = aadhaarLast4.replace(/\D/g, "");
    if (!aadhaarName.trim() || digits.length !== 4) {
      setError("Enter full legal name as printed on Aadhaar and last 4 digits.");
      return;
    }
    if (!email.trim() || !phone.trim()) {
      setError("Both email address and mobile phone number are compulsory.");
      return;
    }
    if (!emailVerifiedTarget || !phoneVerifiedTarget) {
      setError(
        "Complete BOTH Email OTP verification and Mobile OTP verification before registering."
      );
      return;
    }
    if (createPassword.trim().length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (!aadhaarFile) {
      setError("Upload a copy of your Aadhaar card.");
      return;
    }
    if (roleTab === "lawyer") {
      if (!stateBarCouncil.trim() || !barCouncilId.trim() || !barCertFile) {
        setError(
          "Advocates must provide State Bar Council, enrolment number, and Bar Certificate."
        );
        return;
      }
      if (
        (lawyerCategory === "civil" || lawyerCategory === "both") &&
        civilSpecialties.length === 0
      ) {
        setError("Select at least one Civil Law specialty.");
        return;
      }
      if (
        (lawyerCategory === "criminal" || lawyerCategory === "both") &&
        criminalSpecialties.length === 0
      ) {
        setError("Select at least one Criminal Law specialty.");
        return;
      }
      if (!feeMin || Number(feeMin) < 0) {
        setError("Provide your Discovery per-hearing fee budget (INR).");
        return;
      }
    }
    if (!aadhaarConsent) {
      setError("Confirm document accuracy and consent.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: roleTab,
          aadhaarMatchedName: aadhaarName,
          aadhaarLast4: digits,
          email: emailVerifiedTarget,
          phone: phoneVerifiedTarget,
          password: createPassword,
          city,
          jurisdiction: jurisdiction || city,
          aadhaarDocument: aadhaarFile,
          stateBarCouncil: roleTab === "lawyer" ? stateBarCouncil : undefined,
          barCouncilId: roleTab === "lawyer" ? barCouncilId : undefined,
          enrollmentDate: roleTab === "lawyer" ? enrollmentDate : undefined,
          lawyerCategory: roleTab === "lawyer" ? lawyerCategory : undefined,
          civilSpecialties: roleTab === "lawyer" ? civilSpecialties : undefined,
          criminalSpecialties:
            roleTab === "lawyer" ? criminalSpecialties : undefined,
          qualifications: roleTab === "lawyer" ? qualifications : undefined,
          yearsExperience:
            roleTab === "lawyer" ? Number(yearsExperience) || 0 : undefined,
          feeMin: roleTab === "lawyer" && feeMin ? Number(feeMin) : undefined,
          feeMax:
            roleTab === "lawyer" && (feeMax || feeMin)
              ? Number(feeMax || feeMin)
              : undefined,
          publicContactEmail:
            roleTab === "lawyer" ? publicContactEmail || undefined : undefined,
          publicContactPhone:
            roleTab === "lawyer" ? publicContactPhone || undefined : undefined,
          bio: roleTab === "lawyer" ? bio : undefined,
          barCertificateDocument:
            roleTab === "lawyer" ? barCertFile ?? undefined : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        const cfgNote = Array.isArray(data.missingConfig)
          ? ` Missing configuration: ${data.missingConfig.join(", ")}.`
          : "";
        setError((data.error || "Registration failed.") + cfgNote);
        return;
      }

      await refreshServerState();
      setSubmittedNotice(
        `Registered ${data.user.fullName} with permanent ID ${data.user.uniqueCode}. Email and mobile verified; document review pending.`
      );
      router.push(roleTab === "lawyer" ? "/lawyer" : "/dashboard");
    } catch {
      setError("Network error during registration.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAdvocateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedNotice(null);
    setBusy(true);

    try {
      const res = await fetch("/api/lawyers/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lawyerCategory: editCategory,
          civilSpecialties:
            editCategory === "criminal" ? [] : editCivilSpecs,
          criminalSpecialties:
            editCategory === "civil" ? [] : editCriminalSpecs,
          qualifications: editQualifications,
          jurisdiction: editJurisdiction,
          yearsExperience: Number(editYearsExp) || 0,
          feeMin: editFeeMin ? Number(editFeeMin) : null,
          feeMax: editFeeMax ? Number(editFeeMax) : editFeeMin ? Number(editFeeMin) : null,
          publicContactEmail: editPubEmail || null,
          publicContactPhone: editPubPhone || null,
          casesWon: editCasesWon !== "" ? Number(editCasesWon) : null,
          casesLost: editCasesLost !== "" ? Number(editCasesLost) : null,
          outcomeDefinitionNote: editOutcomeNote || null,
          bio: editBio,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Failed to update advocate profile.");
        return;
      }
      await refreshServerState();
      setSubmittedNotice("Advocate profile, practice classification, and fees updated.");
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setBusy(false);
    }
  };

  const mySubmissions = state.verificationSubmissions.filter(
    (s) => s.userId === activeUser.id
  );

  return (
    <div className="max-w-3xl mx-auto space-y-8 nyaya-enter">
      {/* Header */}
      <div className="border-b border-[#E5E2DA] pb-6 space-y-4">
        <div className="space-y-1.5">
          <div className="text-[12px] text-[#9A742B] font-medium">
            NYAY Account & Verification
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            {mode === "login"
              ? "Sign in"
              : mode === "create"
              ? "Create verified account"
              : "Account management"}
          </h1>
          <p className="text-[14px] text-[#555961]">
            {mode === "login"
              ? "Sign in with your email, Client ID / Advocate ID, Aadhaar name, or assigned credential."
              : mode === "create"
              ? "Compulsory Email OTP + Mobile OTP verification, Aadhaar copy, and automatic Client (CA) / Advocate (AD) numeric ID assignment."
              : "Review your permanent Client / Advocate ID, OTP verification status, and professional details."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {[
            { id: "login" as const, label: "Log in", icon: LogIn },
            { id: "create" as const, label: "Create account", icon: UserPlus },
            ...(isAuthenticated && !isAdminSession
              ? [
                  {
                    id: "manage" as const,
                    label: "Account management",
                    icon: Settings,
                  },
                ]
              : []),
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

      {/* Live Missing OTP / DB Configuration Transparency Notice */}
      {mode !== "login" && otpConfig && otpConfig.missing.length > 0 && (
        <div className="rounded-lg border border-[#8F530B]/30 bg-[#FAF2E6] p-4 space-y-1.5 text-[13px]">
          <div className="font-medium text-[#8F530B] inline-flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" strokeWidth={1.6} />
            Live verification services require server configuration
          </div>
          <p className="text-[#555961]">
            NYAY enforces real Email OTP and SMS OTP verification and never
            bypasses missing credentials. Configure the following server
            environment variables to activate registration & OTP delivery:
          </p>
          <ul className="list-disc pl-5 font-mono-meta text-[11px] text-[#15191F] space-y-0.5">
            {otpConfig.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      )}

      {submittedNotice && (
        <div className="rounded-lg border border-[#E5E2DA] bg-[#EEF5F1]/80 p-4 text-[13px] text-[#2D6A4F] font-medium flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
          <span>{submittedNotice}</span>
        </div>
      )}

      {error && (
        <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
          {error}
        </div>
      )}

      {/* MODE 1: LOG IN */}
      {mode === "login" && (
        <div className="nyaya-surface rounded-xl p-6 space-y-5">
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Email, Client ID / Advocate ID, or full name
              </label>
              <input
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g., user@domain.in or CA0001"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                Password
              </label>
              <input
                required
                type="password"
                autoComplete="current-password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Enter password"
                className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" strokeWidth={1.5} />
                Sign in
              </button>
              <button
                type="button"
                onClick={() => selectMode("create")}
                className="text-[13px] text-[#555961] hover:text-[#15191F] underline underline-offset-4 cursor-pointer"
              >
                Create a new account →
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODE 2: CREATE ACCOUNT WITH MANDATORY EMAIL + MOBILE OTP & ADVOCATE CLASSIFICATION */}
      {mode === "create" && (
        <div className="nyaya-surface rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-6 border-b border-[#E5E2DA] pb-3">
            <button
              type="button"
              onClick={() => setRoleTab("citizen")}
              className={`pb-3 -mb-3.5 border-b-2 text-[14px] cursor-pointer ${
                roleTab === "citizen"
                  ? "border-[#14243A] text-[#15191F] font-medium"
                  : "border-transparent text-[#7C8088]"
              }`}
            >
              Client / Citizen Registration (auto-assigned CA ID)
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
              Advocate Registration (auto-assigned AD ID)
            </button>
          </div>

          <form onSubmit={handleCreateAccount} className="space-y-5">
            {/* Step A: Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                  Full legal name (as on Aadhaar) *
                </label>
                <input
                  required
                  value={aadhaarName}
                  onChange={(e) => setAadhaarName(e.target.value)}
                  placeholder="Enter full legal name"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-[#15191F] mb-1">
                  Aadhaar last 4 *
                </label>
                <input
                  required
                  maxLength={4}
                  pattern="\d{4}"
                  value={aadhaarLast4}
                  onChange={(e) =>
                    setAadhaarLast4(e.target.value.replace(/\D/g, "").slice(0, 4))
                  }
                  placeholder="4 digits"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta"
                />
              </div>
            </div>

            {/* Step B: Mandatory Email OTP & Mobile OTP Verification */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Email Verification */}
              <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-medium text-[#15191F] inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                    Email address (compulsory) *
                  </label>
                  {emailVerifiedTarget && (
                    <span className="text-[11px] font-medium text-[#2D6A4F]">
                      Verified
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    type="email"
                    value={email}
                    disabled={Boolean(emailVerifiedTarget)}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@domain.com"
                    className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] disabled:opacity-70"
                  />
                  {!emailVerifiedTarget && (
                    <button
                      type="button"
                      disabled={busy || emailCooldown > 0}
                      onClick={() =>
                        handleSendOtp("email", email, "registration")
                      }
                      className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {emailCooldown > 0
                        ? `Resend (${emailCooldown}s)`
                        : "Send OTP"}
                    </button>
                  )}
                </div>
                {!emailVerifiedTarget && (
                  <div className="flex gap-2">
                    <input
                      maxLength={6}
                      value={emailOtp}
                      onChange={(e) =>
                        setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="6-digit Email OTP"
                      className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                    />
                    <button
                      type="button"
                      disabled={busy || emailOtp.length !== 6}
                      onClick={() => handleVerifyOtp("email", email, emailOtp)}
                      className="h-9 px-3 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      Verify
                    </button>
                  </div>
                )}
              </div>

              {/* Mobile Phone Verification */}
              <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[12px] font-medium text-[#15191F] inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.5} />
                    Mobile number (compulsory) *
                  </label>
                  {phoneVerifiedTarget && (
                    <span className="text-[11px] font-medium text-[#2D6A4F]">
                      Verified
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    type="tel"
                    value={phone}
                    disabled={Boolean(phoneVerifiedTarget)}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+9198XXXXXXXX"
                    className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta disabled:opacity-70"
                  />
                  {!phoneVerifiedTarget && (
                    <button
                      type="button"
                      disabled={busy || phoneCooldown > 0}
                      onClick={() =>
                        handleSendOtp("phone", phone, "registration")
                      }
                      className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {phoneCooldown > 0
                        ? `Resend (${phoneCooldown}s)`
                        : "Send OTP"}
                    </button>
                  )}
                </div>
                {!phoneVerifiedTarget && (
                  <div className="flex gap-2">
                    <input
                      maxLength={6}
                      value={phoneOtp}
                      onChange={(e) =>
                        setPhoneOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="6-digit Mobile OTP"
                      className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                    />
                    <button
                      type="button"
                      disabled={busy || phoneOtp.length !== 6}
                      onClick={() => handleVerifyOtp("phone", phone, phoneOtp)}
                      className="h-9 px-3 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      Verify
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[12px] text-[#555961] mb-1">
                  City *
                </label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#555961] mb-1">
                  Primary jurisdiction
                </label>
                <input
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Courts / tribunal forum"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] text-[#555961] mb-1">
                  Password (min 6 chars) *
                </label>
                <input
                  required
                  type="password"
                  minLength={6}
                  value={createPassword}
                  onChange={(e) => setCreatePassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />
              </div>
            </div>

            {/* Required Aadhaar Upload */}
            <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[#15191F]">
                  Upload Aadhaar card copy (PDF / JPG / PNG) *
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
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setAadhaarFile(await readUploadFile(f));
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {/* Advocate Legal Classification, Separate Specialties & Fee Range */}
            {roleTab === "lawyer" && (
              <div className="space-y-5 pt-3 border-t border-[#E5E2DA]">
                <div className="space-y-2">
                  <label className="block text-[13px] font-medium text-[#15191F]">
                    Practice Area Classification *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "civil", label: "Civil Law" },
                        { id: "criminal", label: "Criminal Law" },
                        { id: "both", label: "Both Civil & Criminal" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setLawyerCategory(cat.id)}
                        className={`h-9 px-3 rounded-lg text-[12px] font-medium border cursor-pointer transition-colors ${
                          lawyerCategory === cat.id
                            ? "bg-[#14243A] text-white border-[#14243A]"
                            : "bg-[#F7F6F2] text-[#555961] border-[#E5E2DA] hover:text-[#15191F]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(lawyerCategory === "civil" || lawyerCategory === "both") && (
                  <div className="space-y-2">
                    <div className="text-[12px] font-medium text-[#15191F]">
                      Civil Law Specialties *
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CIVIL_SPECIALTIES.map((spec) => {
                        const selected = civilSpecialties.includes(spec);
                        return (
                          <button
                            key={spec}
                            type="button"
                            onClick={() =>
                              toggleItem(
                                civilSpecialties,
                                setCivilSpecialties,
                                spec
                              )
                            }
                            className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                              selected
                                ? "bg-[#14243A] text-white"
                                : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961]"
                            }`}
                          >
                            {spec}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(lawyerCategory === "criminal" ||
                  lawyerCategory === "both") && (
                  <div className="space-y-2">
                    <div className="text-[12px] font-medium text-[#15191F]">
                      Criminal Law Specialties *
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {CRIMINAL_SPECIALTIES.map((spec) => {
                        const selected = criminalSpecialties.includes(spec);
                        return (
                          <button
                            key={spec}
                            type="button"
                            onClick={() =>
                              toggleItem(
                                criminalSpecialties,
                                setCriminalSpecialties,
                                spec
                              )
                            }
                            className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer transition-colors ${
                              selected
                                ? "bg-[#14243A] text-white"
                                : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961]"
                            }`}
                          >
                            {spec}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      State Bar Council *
                    </label>
                    <input
                      required
                      value={stateBarCouncil}
                      onChange={(e) => setStateBarCouncil(e.target.value)}
                      placeholder="Bar Council name"
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Bar enrolment number *
                    </label>
                    <input
                      required
                      value={barCouncilId}
                      onChange={(e) => setBarCouncilId(e.target.value)}
                      placeholder="Enrolment ID"
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Enrolment date *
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

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Professional qualifications
                    </label>
                    <input
                      value={qualifications}
                      onChange={(e) => setQualifications(e.target.value)}
                      placeholder="e.g., LL.B., LL.M."
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Experience (yrs) *
                    </label>
                    <input
                      required
                      type="number"
                      min={0}
                      max={65}
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Discovery fee budget / hearing (INR) *
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        required
                        type="number"
                        min={0}
                        value={feeMin}
                        onChange={(e) => setFeeMin(e.target.value)}
                        placeholder="Min"
                        className="w-1/2 h-10 px-2 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px] font-mono-meta"
                      />
                      <input
                        type="number"
                        min={0}
                        value={feeMax}
                        onChange={(e) => setFeeMax(e.target.value)}
                        placeholder="Max"
                        className="w-1/2 h-10 px-2 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[12px] font-mono-meta"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Public professional email (optional)
                    </label>
                    <input
                      type="email"
                      value={publicContactEmail}
                      onChange={(e) => setPublicContactEmail(e.target.value)}
                      placeholder="Defaults to verified email"
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] text-[#555961] mb-1">
                      Public professional phone (optional)
                    </label>
                    <input
                      type="tel"
                      value={publicContactPhone}
                      onChange={(e) => setPublicContactPhone(e.target.value)}
                      placeholder="Defaults to verified phone"
                      className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                    />
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Factual practice overview (forums & courts)..."
                  className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                />

                <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-medium text-[#15191F]">
                      Upload Bar Council Certificate / COP *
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
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setBarCertFile(await readUploadFile(f));
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="border-l-2 border-[#9A742B] pl-3 py-0.5 text-[12px] text-[#555961] flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.5} />
                  <span>
                    Documents never auto-verify credentials. Bar Council
                    verification requires administrative review alongside verified
                    email and mobile OTPs.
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
                I confirm my entered details match my official documents and
                consent to NYAY identity & OTP verification.
              </span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer disabled:opacity-60"
            >
              {roleTab === "citizen" ? (
                <UserPlus className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              )}
              Complete registration & issue permanent ID
            </button>
          </form>
        </div>
      )}

      {/* MODE 3: ACCOUNT MANAGEMENT & SAFE VERIFICATION MIGRATION */}
      {mode === "manage" && (
        <>
          {!isAuthenticated || isAdminSession ? (
            <div className="nyaya-surface rounded-xl p-6 space-y-3">
              <p className="text-[14px] text-[#555961]">
                {isAdminSession
                  ? "Staff accounts are managed inside Operations Console."
                  : "Sign in to manage your account."}
              </p>
              <Link
                href={isAdminSession ? "/admin" : "/auth?mode=login"}
                className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
              >
                {isAdminSession ? "Open Console" : "Sign in"}
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Permanent ID & Verification Card */}
              <div className="nyaya-surface rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DA] pb-4">
                  <div>
                    <div className="text-[12px] font-mono-meta text-[#9A742B]">
                      Permanent ID: {activeUser.uniqueCode || "Pending allocation"} ·{" "}
                      {activeUser.role === "lawyer" ? "Advocate" : "Citizen"}
                    </div>
                    <div className="text-[20px] font-medium text-[#15191F] mt-0.5">
                      {activeUser.fullName}
                    </div>
                  </div>

                  {activeUser.verificationStatus === "pending" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF2E6] text-[#8F530B] text-[12px] font-medium">
                      <Clock className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Document Review Pending
                    </span>
                  ) : activeUser.verificationStatus === "rejected" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FBF0F0] text-[#9E2A2B] text-[12px] font-medium">
                      <ShieldAlert className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Rejected
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EEF5F1] text-[#2D6A4F] text-[12px] font-medium">
                      <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Identity Verified
                    </span>
                  )}
                </div>

                {/* Email & Phone OTP Status / Safe Migration Verification */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#15191F]">
                        Email verification
                      </span>
                      <span
                        className={
                          activeUser.emailVerified
                            ? "text-[#2D6A4F] font-medium"
                            : "text-[#9E2A2B] font-medium"
                        }
                      >
                        {activeUser.emailVerified ? "Verified" : "Unverified"}
                      </span>
                    </div>
                    {activeUser.emailVerified ? (
                      <div className="text-[13px] font-mono-meta text-[#555961]">
                        {activeUser.email}
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <input
                            type="email"
                            value={manageEmailInput}
                            onChange={(e) => setManageEmailInput(e.target.value)}
                            placeholder="Enter email address"
                            className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                          />
                          <button
                            type="button"
                            disabled={busy || emailCooldown > 0}
                            onClick={() =>
                              handleSendOtp(
                                "email",
                                manageEmailInput,
                                "migration"
                              )
                            }
                            className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[12px] font-medium cursor-pointer"
                          >
                            {emailCooldown > 0
                              ? `${emailCooldown}s`
                              : "Send OTP"}
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            maxLength={6}
                            value={manageEmailOtp}
                            onChange={(e) =>
                              setManageEmailOtp(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            placeholder="6-digit Email OTP"
                            className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                          />
                          <button
                            type="button"
                            disabled={busy || manageEmailOtp.length !== 6}
                            onClick={() =>
                              handleVerifyOtp(
                                "email",
                                manageEmailInput,
                                manageEmailOtp,
                                true
                              )
                            }
                            className="h-9 px-3 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer"
                          >
                            Verify
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#15191F]">
                        Mobile verification
                      </span>
                      <span
                        className={
                          activeUser.phoneVerified
                            ? "text-[#2D6A4F] font-medium"
                            : "text-[#9E2A2B] font-medium"
                        }
                      >
                        {activeUser.phoneVerified ? "Verified" : "Unverified"}
                      </span>
                    </div>
                    {activeUser.phoneVerified ? (
                      <div className="text-[13px] font-mono-meta text-[#555961]">
                        {activeUser.phone}
                      </div>
                    ) : (
                      <>
                        <div className="flex gap-2">
                          <input
                            type="tel"
                            value={managePhoneInput}
                            onChange={(e) => setManagePhoneInput(e.target.value)}
                            placeholder="+9198XXXXXXXX"
                            className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                          />
                          <button
                            type="button"
                            disabled={busy || phoneCooldown > 0}
                            onClick={() =>
                              handleSendOtp(
                                "phone",
                                managePhoneInput,
                                "migration"
                              )
                            }
                            className="h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[12px] font-medium cursor-pointer"
                          >
                            {phoneCooldown > 0
                              ? `${phoneCooldown}s`
                              : "Send OTP"}
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            maxLength={6}
                            value={managePhoneOtp}
                            onChange={(e) =>
                              setManagePhoneOtp(
                                e.target.value.replace(/\D/g, "").slice(0, 6)
                              )
                            }
                            placeholder="6-digit Mobile OTP"
                            className="flex-1 h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                          />
                          <button
                            type="button"
                            disabled={busy || managePhoneOtp.length !== 6}
                            onClick={() =>
                              handleVerifyOtp(
                                "phone",
                                managePhoneInput,
                                managePhoneOtp,
                                true
                              )
                            }
                            className="h-9 px-3 rounded-md bg-[#14243A] text-white text-[12px] font-medium cursor-pointer"
                          >
                            Verify
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {!emailAndPhoneVerified && (
                  <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
                    Protected application features remain locked until both
                    email and mobile phone OTPs are verified.
                  </div>
                )}
              </div>

              {/* Advocate Profile Management (Civil/Criminal Classification, Specialties, Fees, Verified Stats) */}
              {activeUser.role === "lawyer" && (
                <form
                  onSubmit={handleSaveAdvocateProfile}
                  className="nyaya-surface rounded-xl p-6 space-y-5"
                >
                  <div className="border-b border-[#E5E2DA] pb-3">
                    <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                      Advocate Practice Profile & Fees
                    </h2>
                    <p className="text-[12px] text-[#7C8088]">
                      Your permanent ID ({activeUser.uniqueCode}) remains fixed
                      across all updates.
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "civil", label: "Civil Law" },
                        { id: "criminal", label: "Criminal Law" },
                        { id: "both", label: "Both Civil & Criminal" },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEditCategory(cat.id)}
                        className={`h-9 px-3 rounded-lg text-[12px] font-medium border cursor-pointer ${
                          editCategory === cat.id
                            ? "bg-[#14243A] text-white border-[#14243A]"
                            : "bg-[#F7F6F2] text-[#555961] border-[#E5E2DA]"
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {(editCategory === "civil" || editCategory === "both") && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[#15191F]">
                        Civil Law Specialties
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CIVIL_SPECIALTIES.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() =>
                              toggleItem(editCivilSpecs, setEditCivilSpecs, s)
                            }
                            className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer ${
                              editCivilSpecs.includes(s)
                                ? "bg-[#14243A] text-white"
                                : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961]"
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(editCategory === "criminal" || editCategory === "both") && (
                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[#15191F]">
                        Criminal Law Specialties
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {CRIMINAL_SPECIALTIES.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() =>
                              toggleItem(
                                editCriminalSpecs,
                                setEditCriminalSpecs,
                                s
                              )
                            }
                            className={`h-7 px-2.5 rounded-full text-[11px] font-medium cursor-pointer ${
                              editCriminalSpecs.includes(s)
                                ? "bg-[#14243A] text-white"
                                : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961]"
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Qualifications
                      </label>
                      <input
                        value={editQualifications}
                        onChange={(e) => setEditQualifications(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Jurisdiction
                      </label>
                      <input
                        value={editJurisdiction}
                        onChange={(e) => setEditJurisdiction(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Experience (yrs)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editYearsExp}
                        onChange={(e) => setEditYearsExp(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Min Fee / Hearing (INR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editFeeMin}
                        onChange={(e) => setEditFeeMin(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Max Fee / Hearing (INR)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editFeeMax}
                        onChange={(e) => setEditFeeMax(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Public professional email
                      </label>
                      <input
                        type="email"
                        value={editPubEmail}
                        onChange={(e) => setEditPubEmail(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#555961] mb-1">
                        Public professional phone
                      </label>
                      <input
                        type="tel"
                        value={editPubPhone}
                        onChange={(e) => setEditPubPhone(e.target.value)}
                        className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta"
                      />
                    </div>
                  </div>

                  {/* Verified Court Outcome Records (strictly with definition note) */}
                  <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-3">
                    <div className="text-[12px] font-medium text-[#15191F]">
                      Verified Court Outcomes (optional — enter only if
                      supported by official court records)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] text-[#555961] mb-1">
                          Cases won
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editCasesWon}
                          onChange={(e) => setEditCasesWon(e.target.value)}
                          placeholder="Leave blank"
                          className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#555961] mb-1">
                          Cases lost
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={editCasesLost}
                          onChange={(e) => setEditCasesLost(e.target.value)}
                          placeholder="Leave blank"
                          className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px] font-mono-meta"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-[#555961] mb-1">
                          Outcome definition & record basis (mandatory if counts
                          entered)
                        </label>
                        <input
                          value={editOutcomeNote}
                          onChange={(e) => setEditOutcomeNote(e.target.value)}
                          placeholder="e.g., Final contested decrees on e-Courts 2020–2026"
                          className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-white text-[13px]"
                        />
                      </div>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Practice biography..."
                    className="w-full p-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />

                  <button
                    type="submit"
                    disabled={busy}
                    className="nyaya-interactive h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium hover:bg-[#1E3352] cursor-pointer disabled:opacity-60"
                  >
                    Save advocate profile
                  </button>
                </form>
              )}

              {/* Uploaded Document Records */}
              <div className="nyaya-surface rounded-xl p-6 space-y-3">
                <h2 className="font-editorial text-[20px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Uploaded verification documents ({mySubmissions.length})
                </h2>
                {mySubmissions.length === 0 ? (
                  <p className="text-[13px] text-[#7C8088]">
                    No document inspection submissions on record yet.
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
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AuthOnboardingPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto py-12 text-[14px] text-[#7C8088]">
          Loading account portal...
        </div>
      }
    >
      <AuthOnboardingInner />
    </Suspense>
  );
}
