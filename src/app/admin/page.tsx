"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Eye,
  FileText,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatBytes, formatDateTime } from "@/lib/format";
import type {
  StaffPermission,
  VerificationSubmission,
} from "@/types/nyaya";

const PERMISSION_OPTIONS: {
  id: StaffPermission;
  label: string;
  description: string;
}[] = [
  {
    id: "aadhaar_bar_inspection",
    label: "Aadhaar & Bar inspection",
    description:
      "Inspect uploaded Aadhaar copies and Bar Council certificates, approve or reject verifications.",
  },
  {
    id: "user_directory",
    label: "User directory",
    description:
      "Browse registered Citizens and Advocates with Aadhaar matching and verification statuses.",
  },
  {
    id: "audit_logs",
    label: "Audit logs",
    description:
      "View administrative verification, moderation, and staff session audit entries.",
  },
  {
    id: "forum_moderation",
    label: "Forum moderation",
    description:
      "Review and remove non-compliant posts from the Legal Forum.",
  },
  {
    id: "case_oversight",
    label: "CaseLink oversight",
    description:
      "Inspect active CaseLink workspaces and anonymized request pipeline counts.",
  },
  {
    id: "manage_staff_codes",
    label: "Employee & code management",
    description:
      "Main Big Admin privilege: create employee access codes and toggle employee permissions.",
  },
];

type AdminTab =
  | "inspection"
  | "directory"
  | "oversight"
  | "audit"
  | "staff";

function generateRandomStaffCode(prefix = "NYAY"): string {
  const num = Math.floor(100 + Math.random() * 900);
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const c1 = chars[Math.floor(Math.random() * chars.length)];
  const c2 = chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${c1}${c2}-${num}`;
}

export default function AdminDashboardPage() {
  const {
    state,
    activeUser,
    activeStaffGrant,
    hasStaffPermission,
    loginAccount,
    unlockStaffAccess,
    lockStaffAccess,
    reviewVerificationSubmission,
    createStaffAccessGrant,
    updateStaffAccessGrant,
    deleteForumPostByStaff,
  } = useNyaya();

  // Gate state when locked
  const citizenProfiles = useMemo(
    () => state.profiles.filter((p) => p.role === "citizen"),
    [state.profiles]
  );
  const [gateCitizenId, setGateCitizenId] = useState<string>(
    () =>
      (activeUser.role === "citizen"
        ? activeUser.id
        : citizenProfiles[0]?.id) ?? ""
  );
  const [gateCode, setGateCode] = useState("");
  const [gateError, setGateError] = useState<string | null>(null);

  // Active tab (resolved safely to first allowed tab if current isn't permitted)
  const [requestedTab, setRequestedTab] = useState<AdminTab>("inspection");

  // Inspection filters & modal state
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [inspecting, setInspecting] = useState<VerificationSubmission | null>(
    null
  );
  const [matchedAadhaarCheck, setMatchedAadhaarCheck] = useState(false);
  const [matchedBarCheck, setMatchedBarCheck] = useState(false);
  const [adminNote, setAdminNote] = useState("");
  const [inspectError, setInspectError] = useState<string | null>(null);

  // Main Big Admin — Create Employee Form
  const [empName, setEmpName] = useState("");
  const [empDesignation, setEmpDesignation] = useState("");
  const [empCode, setEmpCode] = useState("NYAY-EMP-101");
  const [empCitizenId, setEmpCitizenId] = useState("any");
  const [empPerms, setEmpPerms] = useState<StaffPermission[]>([
    "aadhaar_bar_inspection",
  ]);
  const [staffNotice, setStaffNotice] = useState<string | null>(null);
  const [staffError, setStaffError] = useState<string | null>(null);

  const allowedTabs = useMemo(() => {
    const tabs: { id: AdminTab; label: string }[] = [];
    if (hasStaffPermission("aadhaar_bar_inspection")) {
      tabs.push({ id: "inspection", label: "Verification queue" });
    }
    if (hasStaffPermission("user_directory")) {
      tabs.push({ id: "directory", label: "Registered users" });
    }
    if (
      hasStaffPermission("forum_moderation") ||
      hasStaffPermission("case_oversight")
    ) {
      tabs.push({ id: "oversight", label: "Forum & case oversight" });
    }
    if (hasStaffPermission("audit_logs")) {
      tabs.push({ id: "audit", label: "Audit log" });
    }
    if (hasStaffPermission("manage_staff_codes")) {
      tabs.push({ id: "staff", label: "Employees & access codes" });
    }
    return tabs;
  }, [hasStaffPermission]);

  const currentTab: AdminTab | null = useMemo(() => {
    if (allowedTabs.length === 0) return null;
    if (allowedTabs.some((t) => t.id === requestedTab)) return requestedTab;
    return allowedTabs[0].id;
  }, [allowedTabs, requestedTab]);

  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGateError(null);

    if (activeUser.role === "citizen" && gateCitizenId === activeUser.id) {
      const res = unlockStaffAccess(gateCode);
      if (!res.ok) {
        setGateError(res.error ?? "Invalid staff access code.");
        return;
      }
      setGateCode("");
      return;
    }

    const res = loginAccount({
      userId: gateCitizenId,
      staffAccessCode: gateCode,
    });
    if (!res.ok) {
      setGateError(res.error ?? "Unable to unlock Admin Console.");
      return;
    }
    setGateCode("");
  };

  // LOCKED / ACCESS GATE VIEW
  if (!activeStaffGrant) {
    return (
      <div className="max-w-xl mx-auto py-6 space-y-6 nyaya-enter">
        <div className="border-b border-[#E5E2DA] pb-5 space-y-1.5">
          <div className="text-[12px] text-[#9A742B] font-medium inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
            Citizen + Employee Code Required
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            NYAY Admin & Staff Gate
          </h1>
          <p className="text-[14px] text-[#555961]">
            Admin portals are restricted to registered Citizen logins paired
            with an authorized NYAY employee or Main Big Admin access code.
          </p>
        </div>

        {activeUser.role !== "citizen" && (
          <div className="border-l-2 border-[#9A742B] pl-3.5 py-1 text-[13px] text-[#555961]">
            Current session is an Advocate ({activeUser.fullName}). Select a
            Citizen account below and enter your issued staff access code to
            sign in cleanly.
          </div>
        )}

        {gateError && (
          <div className="border-l-2 border-[#9E2A2B] pl-3.5 py-1 text-[13px] text-[#9E2A2B]">
            {gateError}
          </div>
        )}

        <form
          onSubmit={handleGateSubmit}
          className="nyaya-surface rounded-xl p-6 space-y-4"
        >
          <div>
            <label className="block text-[13px] font-medium text-[#15191F] mb-1.5">
              Sign in as Citizen
            </label>
            <select
              value={gateCitizenId}
              onChange={(e) => setGateCitizenId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] text-[#15191F]"
            >
              {citizenProfiles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.aadhaarMatchedName} (Aadhaar XXXX {c.aadhaarLast4})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#15191F] mb-1.5">
              NYAY Staff / Main Big Admin access code
            </label>
            <input
              required
              value={gateCode}
              onChange={(e) => setGateCode(e.target.value)}
              placeholder="e.g., NYAY-MAIN-2026"
              className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px] font-mono-meta uppercase placeholder:normal-case"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="submit"
              className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
            >
              <KeyRound className="w-4 h-4" strokeWidth={1.5} />
              Unlock Admin Console
            </button>

            <Link
              href="/auth?mode=login"
              className="text-[12px] text-[#555961] hover:text-[#15191F] underline underline-offset-4"
            >
              Use full sign-in portal →
            </Link>
          </div>
        </form>

        <div className="border-t border-[#E5E2DA] pt-4 text-[12px] text-[#7C8088] space-y-1">
          <div className="font-medium text-[#555961]">
            Configured access tiers
          </div>
          <p>
            Main Big Admin (<span className="font-mono-meta">NYAY-MAIN-2026</span>{" "}
            · Full access + issue/manage employee codes) · KYC Verification
            Officer (<span className="font-mono-meta">NYAY-KYC-402</span> for
            Ananya Sharma) · Compliance & Forum Officer (
            <span className="font-mono-meta">NYAY-COMP-718</span>).
          </p>
        </div>
      </div>
    );
  }

  const submissions = state.verificationSubmissions.filter((s) =>
    statusFilter === "all" ? true : s.status === statusFilter
  );

  const pendingCount = state.verificationSubmissions.filter(
    (s) => s.status === "pending"
  ).length;

  const openInspector = (sub: VerificationSubmission) => {
    setInspecting(sub);
    setMatchedAadhaarCheck(false);
    setMatchedBarCheck(false);
    setAdminNote("");
    setInspectError(null);
  };

  const handleDecision = (decision: "approved" | "rejected") => {
    if (!inspecting) return;
    if (decision === "approved") {
      if (!matchedAadhaarCheck) {
        setInspectError(
          "Confirm that the entered name and Aadhaar ending match the uploaded Aadhaar card copy."
        );
        return;
      }
      if (inspecting.role === "lawyer" && !matchedBarCheck) {
        setInspectError(
          "Confirm that the Bar Council Certificate matches the entered enrolment details."
        );
        return;
      }
    }
    reviewVerificationSubmission(inspecting.id, decision, adminNote);
    setInspecting(null);
  };

  const handleToggleCreatePerm = (perm: StaffPermission) => {
    setEmpPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    setStaffNotice(null);

    const res = createStaffAccessGrant({
      employeeName: empName,
      designation: empDesignation,
      accessCode: empCode,
      assignedCitizenId: empCitizenId,
      permissions: empPerms,
    });

    if (!res.ok || !res.grant) {
      setStaffError(res.error ?? "Could not create employee access.");
      return;
    }

    setStaffNotice(
      `Issued access code ${res.grant.accessCode} for ${res.grant.employeeName} (${res.grant.designation}).`
    );
    setEmpName("");
    setEmpDesignation("");
    setEmpCode(generateRandomStaffCode("NYAY"));
    setEmpPerms(["aadhaar_bar_inspection"]);
  };

  const handleToggleEmployeePermission = (
    grantId: string,
    currentPerms: StaffPermission[],
    perm: StaffPermission
  ) => {
    const next = currentPerms.includes(perm)
      ? currentPerms.filter((p) => p !== perm)
      : [...currentPerms, perm];
    updateStaffAccessGrant(grantId, { permissions: next });
  };

  return (
    <div className="space-y-8 nyaya-enter">
      {/* Header with Active Employee Identity & Permissions */}
      <div className="border-b border-[#E5E2DA] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-[12px] text-[#9A742B] flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            {activeStaffGrant.isMainAdmin
              ? "Main Big Admin · Root Authority"
              : `${activeStaffGrant.designation} · Scoped Staff Session`}
          </div>
          <h1 className="font-editorial text-[34px] font-normal text-[#15191F]">
            NYAY Governance & Operations
          </h1>
          <p className="text-[13px] text-[#555961]">
            Signed in as{" "}
            <span className="font-medium text-[#15191F]">
              {activeStaffGrant.employeeName}
            </span>{" "}
            via Citizen{" "}
            <span className="font-medium text-[#15191F]">
              {activeUser.aadhaarMatchedName}
            </span>{" "}
            (Aadhaar XXXX {activeUser.aadhaarLast4})
          </p>
        </div>

        <button
          type="button"
          onClick={lockStaffAccess}
          className="nyaya-interactive h-9 px-3.5 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[12px] font-medium text-[#15191F] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
          Lock admin session
        </button>
      </div>

      {/* Role-scoped Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E2DA] pb-4">
        {allowedTabs.map((tab) => {
          const active = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRequestedTab(tab.id)}
              className={`nyaya-interactive h-9 px-3.5 rounded-lg text-[13px] font-medium cursor-pointer ${
                active
                  ? "bg-[#14243A] text-white"
                  : "border border-[#E5E2DA] bg-white text-[#555961] hover:text-[#15191F] hover:bg-[#F7F6F2]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: VERIFICATION INSPECTION QUEUE */}
      {currentTab === "inspection" &&
        hasStaffPermission("aadhaar_bar_inspection") && (
          <section className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
              {[
                { label: "Total submissions", value: state.verificationSubmissions.length },
                { label: "Pending inspection", value: pendingCount },
                {
                  label: "Approved accounts",
                  value: state.profiles.filter(
                    (p) => p.verificationStatus === "approved"
                  ).length,
                },
                {
                  label: "Rejected submissions",
                  value: state.verificationSubmissions.filter(
                    (s) => s.status === "rejected"
                  ).length,
                },
              ].map((s) => (
                <div key={s.label}>
                  <div className="text-[12px] text-[#7C8088]">{s.label}</div>
                  <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E2DA] pb-3">
              <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                Aadhaar & Bar verification queue ({submissions.length})
              </h2>

              <div className="flex items-center gap-4 text-[13px]">
                {(["all", "pending", "approved", "rejected"] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`capitalize cursor-pointer ${
                        statusFilter === st
                          ? "text-[#15191F] font-medium"
                          : "text-[#7C8088] hover:text-[#15191F]"
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>

            {submissions.length === 0 ? (
              <p className="py-6 text-[14px] text-[#7C8088]">
                No verification submissions in this filter.
              </p>
            ) : (
              <div className="divide-y divide-[#E5E2DA] border-b border-[#E5E2DA]">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[15px] font-medium text-[#15191F]">
                          {sub.role === "lawyer"
                            ? `Adv. ${sub.enteredAadhaarName}`
                            : sub.enteredAadhaarName}
                        </span>
                        <span className="text-[11px] font-mono-meta px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                          {sub.role === "lawyer" ? "Advocate" : "Citizen"}
                        </span>
                        <span
                          className={`text-[12px] font-medium capitalize ${
                            sub.status === "approved"
                              ? "text-[#2D6A4F]"
                              : sub.status === "rejected"
                              ? "text-[#9E2A2B]"
                              : "text-[#8F530B]"
                          }`}
                        >
                          · {sub.status}
                        </span>
                      </div>

                      <div className="text-[13px] text-[#555961]">
                        Aadhaar ending{" "}
                        <span className="font-mono-meta">
                          XXXX {sub.enteredAadhaarLast4}
                        </span>{" "}
                        · {sub.city}
                        {sub.barCouncilId && (
                          <>
                            {" "}
                            · {sub.stateBarCouncil} (
                            <span className="font-mono-meta">
                              {sub.barCouncilId}
                            </span>
                            )
                          </>
                        )}
                      </div>

                      <div className="text-[11px] font-mono-meta text-[#7C8088]">
                        Submitted {formatDateTime(sub.submittedAt)} · Aadhaar:{" "}
                        {sub.aadhaarDocument.fileName}
                        {sub.barCertificateDocument
                          ? ` · Bar Cert: ${sub.barCertificateDocument.fileName}`
                          : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openInspector(sub)}
                        className="nyaya-interactive h-9 px-3.5 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Inspect & match
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

      {/* TAB 2: REGISTERED USER DIRECTORY */}
      {currentTab === "directory" && hasStaffPermission("user_directory") && (
        <section className="space-y-4">
          <div className="border-b border-[#E5E2DA] pb-3 flex items-center justify-between">
            <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
              Registered Citizens & Advocates ({state.profiles.length})
            </h2>
            <Users className="w-4 h-4 text-[#7C8088]" strokeWidth={1.5} />
          </div>

          <div className="divide-y divide-[#E5E2DA] border-b border-[#E5E2DA]">
            {state.profiles.map((p) => (
              <div
                key={p.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-medium text-[#15191F]">
                      {p.fullName}
                    </span>
                    <span className="text-[11px] font-mono-meta px-2 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                      {p.role === "lawyer" ? "Advocate" : "Citizen"}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#555961]">
                    Aadhaar name: {p.aadhaarMatchedName} · Ending XXXX{" "}
                    {p.aadhaarLast4} · {p.city}
                    {p.barCouncilId ? ` · Bar ${p.barCouncilId}` : ""}
                  </div>
                </div>
                <span
                  className={`text-[12px] font-medium capitalize ${
                    p.verificationStatus === "approved"
                      ? "text-[#2D6A4F]"
                      : p.verificationStatus === "rejected"
                      ? "text-[#9E2A2B]"
                      : "text-[#8F530B]"
                  }`}
                >
                  {p.verificationStatus ?? "approved"}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: FORUM & CASELINK OVERSIGHT */}
      {currentTab === "oversight" &&
        (hasStaffPermission("forum_moderation") ||
          hasStaffPermission("case_oversight")) && (
          <section className="space-y-6">
            {hasStaffPermission("case_oversight") && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#E5E2DA] pb-6">
                {[
                  { label: "Legal requests", value: state.requests.length },
                  {
                    label: "Active CaseLinks",
                    value: state.cases.filter(
                      (c) => c.connectionStatus === "active"
                    ).length,
                  },
                  { label: "Recorded hearings", value: state.hearings.length },
                  {
                    label: "Shared case files",
                    value: state.attachments.filter((a) => !a.deletedAt).length,
                  },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="text-[12px] text-[#7C8088]">{s.label}</div>
                    <div className="text-[28px] font-normal text-[#15191F] tabular-nums mt-0.5">
                      {s.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hasStaffPermission("forum_moderation") && (
              <div className="space-y-3">
                <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Legal Forum oversight ({state.forumPosts.length})
                </h2>
                {state.forumPosts.length === 0 ? (
                  <p className="text-[13px] text-[#7C8088] py-4">
                    No active forum threads.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E5E2DA] border-b border-[#E5E2DA]">
                    {state.forumPosts.map((post) => (
                      <div
                        key={post.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="text-[14px] font-medium text-[#15191F] truncate">
                            {post.title}
                          </div>
                          <div className="text-[12px] text-[#7C8088]">
                            {post.category} · {post.jurisdictionCity} ·{" "}
                            {post.isAnonymous
                              ? "Posted anonymously"
                              : "Named post"}{" "}
                            · {formatDateTime(post.createdAt)}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => deleteForumPostByStaff(post.id)}
                          className="h-8 px-3 rounded-md border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          Remove thread
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

      {/* TAB 4: AUDIT LOGS */}
      {currentTab === "audit" && hasStaffPermission("audit_logs") && (
        <section className="space-y-3">
          <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
            Administrative audit log ({state.adminAuditLogs.length})
          </h2>
          <div className="divide-y divide-[#E5E2DA]">
            {state.adminAuditLogs.map((log) => (
              <div
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px]"
              >
                <div>
                  <span className="text-[#15191F]">{log.action}</span>
                  {log.actorLabel && (
                    <span className="ml-2 text-[11px] font-mono-meta text-[#9A742B]">
                      [{log.actorLabel}]
                    </span>
                  )}
                </div>
                <span className="font-mono-meta text-[11px] text-[#7C8088] shrink-0">
                  {formatDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: MAIN BIG ADMIN — EMPLOYEES & ACCESS CODES */}
      {currentTab === "staff" && hasStaffPermission("manage_staff_codes") && (
        <section className="space-y-8">
          {/* Issue New Employee Access Code */}
          <div className="nyaya-surface rounded-xl p-6 space-y-5">
            <div className="border-b border-[#E5E2DA] pb-3">
              <h2 className="font-editorial text-[22px] font-normal text-[#15191F]">
                Issue NYAY employee access code
              </h2>
              <p className="text-[13px] text-[#555961] mt-0.5">
                Assign unique access codes and granular console permissions to
                NYAY employees. Employees sign in via their Citizen account
                using the code below.
              </p>
            </div>

            {staffNotice && (
              <div className="rounded-lg border border-[#E5E2DA] bg-[#EEF5F1] px-4 py-3 text-[13px] text-[#2D6A4F] font-medium">
                {staffNotice}
              </div>
            )}

            {staffError && (
              <div className="border-l-2 border-[#9E2A2B] pl-3 py-1 text-[13px] text-[#9E2A2B]">
                {staffError}
              </div>
            )}

            <form onSubmit={handleCreateEmployee} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#15191F] mb-1">
                    Employee full name
                  </label>
                  <input
                    required
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="e.g., Ritu Deshmukh"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#15191F] mb-1">
                    Role / designation
                  </label>
                  <input
                    required
                    value={empDesignation}
                    onChange={(e) => setEmpDesignation(e.target.value)}
                    placeholder="e.g., Senior KYC Reviewer"
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[14px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#15191F] mb-1">
                    Assigned access code
                  </label>
                  <div className="flex gap-2">
                    <input
                      required
                      value={empCode}
                      onChange={(e) => setEmpCode(e.target.value.toUpperCase())}
                      className="flex-1 h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px] font-mono-meta uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => setEmpCode(generateRandomStaffCode("NYAY"))}
                      className="h-10 px-3 rounded-lg border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Generate
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-medium text-[#15191F] mb-1">
                    Bound Citizen login
                  </label>
                  <select
                    value={empCitizenId}
                    onChange={(e) => setEmpCitizenId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  >
                    <option value="any">
                      Any verified Citizen holding this code
                    </option>
                    {citizenProfiles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.aadhaarMatchedName} only (Aadhaar XXXX{" "}
                        {c.aadhaarLast4})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[12px] font-medium text-[#15191F]">
                  Granted module accesses
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PERMISSION_OPTIONS.filter(
                    (o) => o.id !== "manage_staff_codes"
                  ).map((perm) => {
                    const checked = empPerms.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        className={`p-3 rounded-lg border text-left cursor-pointer transition-colors flex items-start gap-2.5 ${
                          checked
                            ? "border-[#14243A] bg-[#F7F6F2]"
                            : "border-[#E5E2DA] bg-white hover:bg-[#F7F6F2]/50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleCreatePerm(perm.id)}
                          className="mt-0.5 accent-[#14243A]"
                        />
                        <div>
                          <div className="text-[13px] font-medium text-[#15191F]">
                            {perm.label}
                          </div>
                          <div className="text-[11px] text-[#7C8088] leading-snug">
                            {perm.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="nyaya-interactive h-10 px-5 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#1E3352] cursor-pointer"
              >
                <Plus className="w-4 h-4" strokeWidth={1.5} />
                Create employee access code
              </button>
            </form>
          </div>

          {/* Active & Suspended Staff Directory */}
          <div className="space-y-3">
            <h2 className="font-editorial text-[22px] font-normal text-[#15191F] border-b border-[#E5E2DA] pb-2">
              NYAY employees & access codes ({state.staffAccessGrants.length})
            </h2>

            <div className="divide-y divide-[#E5E2DA] border-b border-[#E5E2DA]">
              {state.staffAccessGrants.map((grant) => {
                const boundCitizen =
                  grant.assignedCitizenId === "any"
                    ? "Any Citizen login"
                    : state.profiles.find(
                        (p) => p.id === grant.assignedCitizenId
                      )?.aadhaarMatchedName ?? grant.assignedCitizenId;

                return (
                  <div key={grant.id} className="py-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[15px] font-medium text-[#15191F]">
                            {grant.employeeName}
                          </span>
                          <span className="text-[12px] text-[#555961]">
                            · {grant.designation}
                          </span>
                          {grant.isMainAdmin && (
                            <span className="text-[10px] font-mono-meta px-2 py-0.5 rounded bg-[#14243A] text-white">
                              Main Big Admin
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-medium ${
                              grant.isActive
                                ? "text-[#2D6A4F]"
                                : "text-[#9E2A2B]"
                            }`}
                          >
                            {grant.isActive ? "· Active" : "· Suspended"}
                          </span>
                        </div>

                        <div className="text-[12px] text-[#555961] flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            Code:{" "}
                            <span className="font-mono-meta px-1.5 py-0.5 rounded bg-[#EFEDE7] text-[#15191F]">
                              {grant.accessCode}
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-[#7C8088]" />
                            {boundCitizen}
                          </span>
                          <span className="text-[#7C8088]">
                            Issued by {grant.createdBy}
                          </span>
                        </div>
                      </div>

                      {!grant.isMainAdmin && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              updateStaffAccessGrant(grant.id, {
                                accessCode: generateRandomStaffCode("NYAY"),
                              })
                            }
                            className="h-8 px-3 rounded-md border border-[#E5E2DA] bg-white hover:bg-[#F7F6F2] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" strokeWidth={1.5} />
                            Rotate code
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateStaffAccessGrant(grant.id, {
                                isActive: !grant.isActive,
                              })
                            }
                            className={`h-8 px-3 rounded-md text-[12px] font-medium cursor-pointer ${
                              grant.isActive
                                ? "border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B]"
                                : "border border-[#2D6A4F]/30 bg-[#EEF5F1] text-[#2D6A4F]"
                            }`}
                          >
                            {grant.isActive ? "Suspend code" : "Reactivate"}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Permission Toggles */}
                    <div className="flex flex-wrap gap-1.5">
                      {PERMISSION_OPTIONS.map((opt) => {
                        const enabled =
                          grant.isMainAdmin ||
                          grant.permissions.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={grant.isMainAdmin}
                            onClick={() =>
                              handleToggleEmployeePermission(
                                grant.id,
                                grant.permissions,
                                opt.id
                              )
                            }
                            className={`h-7 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                              grant.isMainAdmin
                                ? "bg-[#F5F0E3] text-[#14243A] cursor-default"
                                : enabled
                                ? "bg-[#14243A] text-white cursor-pointer"
                                : "border border-[#E5E2DA] bg-white text-[#7C8088] hover:text-[#15191F] cursor-pointer"
                            }`}
                          >
                            {enabled && (
                              <Check className="w-3 h-3" strokeWidth={1.75} />
                            )}
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Side-by-Side Document Inspector Modal */}
      {inspecting && (
        <div className="fixed inset-0 z-50 bg-[#15191F]/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="nyaya-pop bg-white rounded-xl border border-[#E5E2DA] nyaya-shadow-float max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5E2DA] flex items-center justify-between gap-4">
              <div>
                <div className="text-[12px] text-[#9A742B] font-medium">
                  Verification Inspector ·{" "}
                  {inspecting.role === "lawyer" ? "Advocate" : "Citizen"}
                </div>
                <div className="font-editorial text-[22px] text-[#15191F]">
                  {inspecting.enteredAadhaarName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="p-1.5 rounded-md text-[#7C8088] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Entered Details */}
              <div className="lg:col-span-5 space-y-4">
                <div className="text-[13px] font-medium text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Entered applicant details
                </div>

                <dl className="space-y-3 text-[13px]">
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      Entered Aadhaar name
                    </dt>
                    <dd className="font-medium text-[#15191F]">
                      {inspecting.enteredAadhaarName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      Aadhaar last 4 digits
                    </dt>
                    <dd className="font-mono-meta text-[#15191F]">
                      XXXX XXXX {inspecting.enteredAadhaarLast4}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[#7C8088]">
                      City & jurisdiction
                    </dt>
                    <dd className="text-[#15191F]">{inspecting.city}</dd>
                  </div>

                  {inspecting.role === "lawyer" && (
                    <>
                      <div>
                        <dt className="text-[11px] text-[#7C8088]">
                          State Bar Council
                        </dt>
                        <dd className="text-[#15191F]">
                          {inspecting.stateBarCouncil}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[#7C8088]">
                          Bar enrolment number
                        </dt>
                        <dd className="font-mono-meta text-[#15191F]">
                          {inspecting.barCouncilId}
                        </dd>
                      </div>
                      {inspecting.enrollmentDate && (
                        <div>
                          <dt className="text-[11px] text-[#7C8088]">
                            Enrolment date
                          </dt>
                          <dd className="font-mono-meta text-[#15191F]">
                            {inspecting.enrollmentDate}
                          </dd>
                        </div>
                      )}
                    </>
                  )}
                </dl>

                <div className="pt-3 border-t border-[#E5E2DA] space-y-2.5">
                  <label className="flex items-start gap-2 text-[13px] text-[#15191F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={matchedAadhaarCheck}
                      onChange={(e) => {
                        setMatchedAadhaarCheck(e.target.checked);
                        setInspectError(null);
                      }}
                      className="mt-1 accent-[#14243A]"
                    />
                    <span>
                      Entered name & last 4 digits match the uploaded Aadhaar
                      card copy
                    </span>
                  </label>

                  {inspecting.role === "lawyer" && (
                    <label className="flex items-start gap-2 text-[13px] text-[#15191F] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={matchedBarCheck}
                        onChange={(e) => {
                          setMatchedBarCheck(e.target.checked);
                          setInspectError(null);
                        }}
                        className="mt-1 accent-[#14243A]"
                      />
                      <span>
                        Bar Council certificate matches State Bar Council &
                        enrolment number
                      </span>
                    </label>
                  )}
                </div>

                <div>
                  <label className="block text-[12px] text-[#555961] mb-1">
                    Verification / rejection note
                  </label>
                  <input
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Optional inspection remark..."
                    className="w-full h-9 px-3 rounded-md border border-[#E5E2DA] bg-[#F7F6F2] text-[13px]"
                  />
                </div>

                {inspectError && (
                  <div className="border-l-2 border-[#9E2A2B] pl-3 text-[12px] text-[#9E2A2B]">
                    {inspectError}
                  </div>
                )}
              </div>

              {/* Right: Uploaded Document Previews */}
              <div className="lg:col-span-7 space-y-4">
                <div className="text-[13px] font-medium text-[#15191F] border-b border-[#E5E2DA] pb-2">
                  Uploaded documents for inspection
                </div>

                <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#15191F] inline-flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Aadhaar Card Copy · {inspecting.aadhaarDocument.fileName}
                    </span>
                    <span className="font-mono-meta text-[#7C8088]">
                      {formatBytes(inspecting.aadhaarDocument.sizeBytes)}
                    </span>
                  </div>

                  {inspecting.aadhaarDocument.dataUrl &&
                  inspecting.aadhaarDocument.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={inspecting.aadhaarDocument.dataUrl}
                      alt="Uploaded Aadhaar card copy"
                      className="max-h-56 rounded border border-[#E5E2DA] bg-white"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono-meta text-[12px] bg-white p-3 rounded border border-[#E5E2DA] text-[#15191F]">
                      {inspecting.aadhaarDocument.previewText ||
                        "Uploaded Aadhaar PDF attached."}
                    </pre>
                  )}
                </div>

                {inspecting.barCertificateDocument && (
                  <div className="rounded-lg border border-[#E5E2DA] bg-[#F7F6F2] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#15191F] inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" strokeWidth={1.5} />
                        Bar Certificate ·{" "}
                        {inspecting.barCertificateDocument.fileName}
                      </span>
                      <span className="font-mono-meta text-[#7C8088]">
                        {formatBytes(
                          inspecting.barCertificateDocument.sizeBytes
                        )}
                      </span>
                    </div>

                    {inspecting.barCertificateDocument.dataUrl &&
                    inspecting.barCertificateDocument.mimeType.startsWith(
                      "image/"
                    ) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={inspecting.barCertificateDocument.dataUrl}
                        alt="Uploaded Bar Council certificate"
                        className="max-h-56 rounded border border-[#E5E2DA] bg-white"
                      />
                    ) : (
                      <pre className="whitespace-pre-wrap font-mono-meta text-[12px] bg-white p-3 rounded border border-[#E5E2DA] text-[#15191F]">
                        {inspecting.barCertificateDocument.previewText ||
                          "Uploaded Bar Certificate PDF attached."}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#E5E2DA] bg-[#F7F6F2] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDecision("rejected")}
                className="h-9 px-4 rounded-md border border-[#9E2A2B]/30 bg-[#FBF0F0] text-[#9E2A2B] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.6} />
                Reject
              </button>
              <button
                type="button"
                onClick={() => handleDecision("approved")}
                className="h-9 px-4 rounded-md bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-[#1E3352] cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" strokeWidth={1.6} />
                Approve & verify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
