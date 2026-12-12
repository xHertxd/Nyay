"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BookOpen,
  Briefcase,
  Check,
  ChevronDown,
  Compass,
  FileSearch,
  FolderKanban,
  Home,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  MessageSquareText,
  Monitor,
  Moon,
  PenTool,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { useTheme, type ThemePreference } from "@/lib/theme-context";
import { formatDateTime } from "@/lib/format";

function getInitials(name: string): string {
  const cleaned = name.replace(/^Adv\.\s*/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NY";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    isAuthenticated,
    isAdminSession,
    emailAndPhoneVerified,
    activeUser,
    signedInAccounts,
    activeStaffGrant,
    signOut,
    switchActiveUser,
    unreadNotificationsCount,
    myNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    resetAllData,
    supabaseReady,
    dockerDbReady,
  } = useNyaya();

  const { theme, resolvedTheme, setTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);

  const themeOptions: {
    id: ThemePreference;
    label: string;
    icon: typeof Monitor;
  }[] = [
    { id: "system", label: "System", icon: Monitor },
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
  ];
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const isLawyer = !isAdminSession && isAuthenticated && activeUser.role === "lawyer";

  const sidebarSections = isAdminSession
    ? [
        {
          label: "Governance",
          items: [
            { href: "/admin", label: "Operations Console", icon: ShieldCheck },
          ],
        },
      ]
    : isLawyer
    ? [
        {
          label: "Chambers",
          items: [
            { href: "/lawyer", label: "Advocate hub", icon: Briefcase },
            { href: "/lawyer/discover", label: "Discovery deck", icon: Compass },
            { href: "/lawyer/cases", label: "Managed cases", icon: FolderKanban },
            { href: "/forum", label: "Forum & DMs", icon: MessageSquare },
          ],
        },
        {
          label: "Research",
          items: [
            { href: "/assistant", label: "NYAI Legal AI", icon: MessageSquareText },
            { href: "/analyze", label: "Analyze briefs", icon: FileSearch },
            { href: "/navigator", label: "Justice navigator", icon: BookOpen },
          ],
        },
      ]
    : [
          {
            label: "Member",
            items: [
              { href: "/dashboard", label: "Overview", icon: Home },
              { href: "/connect", label: "Find advocates", icon: Briefcase },
              { href: "/citizen", label: "Offers & CaseLink", icon: UserCheck },
              { href: "/cases", label: "My cases", icon: FolderKanban },
              { href: "/forum", label: "Legal forum", icon: MessageSquare },
            ],
          },
        {
          label: "Tools",
          items: [
            { href: "/assistant", label: "Ask NYAI", icon: MessageSquareText },
            { href: "/analyze", label: "Analyze", icon: FileSearch },
            { href: "/documents", label: "Document studio", icon: PenTool },
            { href: "/navigator", label: "Justice navigator", icon: BookOpen },
          ],
        },
      ];

  const mobileBottomItems = isAdminSession
    ? [{ href: "/admin", label: "Console", icon: ShieldCheck }]
    : isLawyer
    ? [
        { href: "/lawyer", label: "Hub", icon: Briefcase },
        { href: "/lawyer/discover", label: "Discover", icon: Compass },
        { href: "/forum", label: "Forum", icon: MessageSquare },
        { href: "/lawyer/cases", label: "Cases", icon: FolderKanban },
      ]
    : [
        { href: "/dashboard", label: "Overview", icon: Home },
        { href: "/forum", label: "Forum", icon: MessageSquare },
        { href: "/assistant", label: "NYAI", icon: MessageSquareText },
        { href: "/cases", label: "CaseLink", icon: FolderKanban },
      ];

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/citizen" || href === "/lawyer" || href === "/dashboard") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const aadhaarName = isAdminSession
    ? activeStaffGrant?.employeeName ?? "NYAY Staff"
    : !isAuthenticated
    ? "Guest"
    : activeUser.aadhaarMatchedName || activeUser.fullName.replace(/^Adv\.\s*/i, "");
  const initials = getInitials(aadhaarName);

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
      <div
        className={`mx-1 px-2.5 py-2 rounded-lg border text-[12px] ${
          isLawyer || isAdminSession
            ? "bg-[#1B2F4B] border-white/10 text-white/90"
            : "bg-white border-[#E5E2DA] text-[#15191F]"
        }`}
      >
        <div className="font-medium">
          {isAdminSession
            ? "NYAY Governance"
            : isLawyer
            ? "Advocate Chambers"
            : isAuthenticated
            ? "Member Workspace"
            : "NYAY Portal"}
        </div>
        <div
          className={`text-[11px] font-mono-meta mt-0.5 ${
            isLawyer || isAdminSession ? "text-[#CBD5E1]" : "text-[#7C8088]"
          }`}
        >
          {isAdminSession
            ? activeStaffGrant?.designation ?? "Staff"
            : isLawyer
            ? `${activeUser.uniqueCode || "AD"} · ${activeUser.barCouncilId || "Advocate"}`
            : isAuthenticated
            ? `${activeUser.uniqueCode || "CA"} · Aadhaar ${activeUser.aadhaarLast4 || "XXXX"}`
            : "Sign in required"}
        </div>
      </div>

      {sidebarSections.map((section) => (
        <div key={section.label} className="space-y-1">
          <div
            className={`px-2.5 pb-1 text-[12px] ${
              isLawyer ? "text-[#94A3B8]" : "text-[#7C8088]"
            }`}
          >
            {section.label}
          </div>
          {section.items.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`h-9 px-2.5 rounded-lg flex items-center gap-2.5 text-[14px] transition-colors ${
                  isLawyer
                    ? active
                      ? "bg-[#1F3554] text-white font-medium border border-white/12"
                      : "text-[#CBD5E1] hover:text-white hover:bg-white/6"
                    : active
                    ? "bg-white text-[#15191F] font-medium border border-[#E5E2DA]"
                    : "text-[#555961] hover:text-[#15191F] hover:bg-[#EFEDE7]/75"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isLawyer
                      ? active
                        ? "text-[#D4B475]"
                        : "text-[#94A3B8]"
                      : active
                      ? "text-[#9A742B]"
                      : "text-[#7C8088]"
                  }`}
                  strokeWidth={1.5}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F6F2] text-[#15191F]">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Primary sidebar"
        className={`hidden lg:flex lg:flex-col lg:w-[244px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r transition-colors ${
          isLawyer
            ? "border-[#1E3352] bg-[#14243A] text-white"
            : "border-[#E5E2DA] bg-[#F3F1EB]/70 text-[#15191F]"
        }`}
      >
        <div
          className={`h-14 px-5 border-b flex items-center justify-between shrink-0 ${
            isLawyer ? "border-white/10" : "border-[#E5E2DA]"
          }`}
        >
          <Link
            href="/"
            className="flex items-baseline gap-1.5 focus-visible:rounded"
          >
            <span
              className={`text-[17px] font-semibold tracking-tight ${
                isLawyer ? "text-white" : "text-[#14243A]"
              }`}
            >
              NYAY.
            </span>
            <span
              className={`text-[12px] ${
                isLawyer ? "text-[#D4B475]" : "text-[#9A742B]"
              }`}
            >
              न्याय
            </span>
          </Link>
          <span
            className={`text-[11px] font-mono-meta ${
              isLawyer ? "text-[#94A3B8]" : "text-[#7C8088]"
            }`}
          >
            {isLawyer ? "Advocate" : "Member"}
          </span>
        </div>

        {renderSidebarLinks()}

        <div
          className={`px-4 py-3 border-t text-[11px] leading-snug ${
            isLawyer
              ? "border-white/10 text-[#94A3B8]"
              : "border-[#E5E2DA] text-[#7C8088]"
          }`}
        >
          <div
            className={`font-medium ${
              isLawyer ? "text-white" : "text-[#15191F]"
            }`}
          >
            Justice, within reach.
          </div>
          <div className="mt-0.5">Hemang Luthra & Atharv Garg</div>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#15191F]/35 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            className={`relative z-10 w-[260px] max-w-[82vw] h-full border-r flex flex-col ${
              isLawyer
                ? "bg-[#14243A] border-[#1E3352] text-white"
                : "bg-[#F7F6F2] border-[#E5E2DA] text-[#15191F]"
            }`}
          >
            <div
              className={`h-14 px-4 border-b flex items-center justify-between ${
                isLawyer ? "border-white/10" : "border-[#E5E2DA]"
              }`}
            >
              <Link
                href="/"
                onClick={() => setMobileSidebarOpen(false)}
                className="flex items-baseline gap-1.5"
              >
                <span
                  className={`text-[17px] font-semibold ${
                    isLawyer ? "text-white" : "text-[#14243A]"
                  }`}
                >
                  NYAY.
                </span>
                <span
                  className={`text-[12px] ${
                    isLawyer ? "text-[#D4B475]" : "text-[#9A742B]"
                  }`}
                >
                  न्याय
                </span>
              </Link>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileSidebarOpen(false)}
                className={`h-8 w-8 rounded-md inline-flex items-center justify-center cursor-pointer ${
                  isLawyer ? "hover:bg-white/10" : "hover:bg-[#EFEDE7]"
                }`}
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            {renderSidebarLinks(() => setMobileSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Right Column: Top Bar + Main Content + Footer */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar with Top-Right Account Icon Holder */}
        <header className="sticky top-0 z-40 h-14 border-b border-[#E5E2DA] bg-[#F7F6F2]/92 backdrop-blur-sm">
          <div className="max-w-[1120px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            {/* Left: Mobile Menu + Brand on <lg, subtle tagline on lg+ */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden h-8 w-8 rounded-md hover:bg-[#EFEDE7] inline-flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <Link
                href="/"
                className="lg:hidden flex items-baseline gap-1.5 shrink-0"
              >
                <span className="text-[16px] font-semibold tracking-tight text-[#14243A]">
                  NYAY.
                </span>
                <span className="text-[12px] text-[#9A742B]">न्याय</span>
              </Link>

              {(dockerDbReady || supabaseReady) && (
                <span className="hidden lg:inline text-[12px] text-[#7C8088] truncate">
                  {dockerDbReady
                    ? "Docker PostgreSQL connected"
                    : "Connected to Supabase"}
                </span>
              )}
            </div>

            {/* Top-Right Corner: Theme Switcher, Auth/Account Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {/* 3-option Theme Selector: System / Light / Dark */}
              <div
                role="group"
                aria-label="Theme preference"
                className="hidden sm:inline-flex items-center h-8 p-0.5 rounded-full border border-[#E5E2DA] bg-white"
              >
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTheme(opt.id)}
                      title={
                        opt.id === "system"
                          ? `System (${resolvedTheme})`
                          : `${opt.label} theme`
                      }
                      aria-label={opt.label}
                      aria-pressed={active}
                      className={`h-7 px-2 rounded-full text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                        active
                          ? "bg-[#14243A] text-white"
                          : "text-[#7C8088] hover:text-[#15191F]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span className="hidden lg:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {!isAuthenticated ? (
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/auth?mode=login"
                    className="h-8 px-3 rounded-full text-[12px] font-medium text-[#555961] hover:text-[#15191F] hover:bg-[#EFEDE7] transition-colors inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Log in
                  </Link>
                  <Link
                    href="/auth?mode=create"
                    className="h-8 px-3 rounded-full border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] text-[12px] font-medium text-[#15191F] transition-colors inline-flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Create account
                  </Link>
                </div>
              ) : (
                <>
                  {/* Notification Trigger (Citizen & Advocate sessions) */}
                  {!isAdminSession && (
                    <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setAccountOpen(false);
                  }}
                  className="relative h-9 w-9 rounded-full border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] transition-colors inline-flex items-center justify-center cursor-pointer text-[#555961]"
                >
                  <Bell className="w-4 h-4" strokeWidth={1.5} />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#9A742B]" />
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setNotifOpen(false)}
                    />
                    <div className="nyaya-pop absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] z-40 rounded-xl bg-white border border-[#E5E2DA] nyaya-shadow-float overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#E5E2DA] flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[#15191F]">
                          Notifications ({unreadNotificationsCount})
                        </span>
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllNotificationsRead}
                            className="text-[12px] text-[#9A742B] hover:text-[#15191F] cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-[340px] overflow-y-auto divide-y divide-[#E5E2DA]">
                        {myNotifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-[13px] text-[#7C8088]">
                            No notifications for {aadhaarName}
                          </div>
                        ) : (
                          myNotifications.map((n) => {
                            const targetHref =
                              n.notificationType === "forum_comment" ||
                              n.notificationType === "forum_dm"
                                ? "/forum"
                                : n.caseId
                                ? isLawyer
                                  ? `/lawyer/cases/${n.caseId}`
                                  : `/cases/${n.caseId}`
                                : isLawyer
                                ? "/lawyer"
                                : "/citizen";
                            return (
                              <Link
                                key={n.id}
                                href={targetHref}
                                onClick={() => {
                                  markNotificationRead(n.id);
                                  setNotifOpen(false);
                                }}
                                className={`block px-4 py-3 hover:bg-[#F7F6F2] transition-colors ${
                                  !n.readAt ? "bg-[#F5F0E3]/40" : "bg-white"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="text-[13px] font-medium text-[#15191F]">
                                    {n.title}
                                  </div>
                                  {!n.readAt && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#9A742B] shrink-0 mt-1.5" />
                                  )}
                                </div>
                                <p className="text-[12px] text-[#555961] mt-1 line-clamp-2">
                                  {n.content}
                                </p>
                                <div className="text-[11px] font-mono-meta text-[#7C8088] mt-1">
                                  {formatDateTime(n.createdAt)}
                                </div>
                              </Link>
                            );
                          })
                        )}
                      </div>

                      <div className="px-4 py-2 bg-[#F7F6F2] border-t border-[#E5E2DA] text-[11px] text-[#7C8088]">
                        In-app alerts only; email delivery requires provider
                        setup.
                      </div>
                    </div>
                  </>
                )}
                    </div>
                  )}

                  {/* Top-Right Account Icon Holder */}
                  <div className="relative">
                    <button
                      type="button"
                      aria-label="Account menu"
                      onClick={() => {
                        setAccountOpen((v) => !v);
                        setNotifOpen(false);
                      }}
                      className="h-9 pl-1.5 pr-2.5 rounded-full border border-[#E5E2DA] bg-white hover:bg-[#EFEDE7] transition-colors inline-flex items-center gap-2.5 cursor-pointer"
                    >
                      <span className="relative w-6 h-6 rounded-full bg-[#14243A] text-white text-[11px] font-medium inline-flex items-center justify-center shrink-0">
                        {initials}
                        <span
                          title={
                            isAdminSession
                              ? activeStaffGrant?.designation
                              : activeUser.aadhaarVerified
                              ? "Aadhaar name matched"
                              : activeUser.verificationStatus === "rejected"
                              ? "Verification rejected"
                              : "Pending verification"
                          }
                          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                            isAdminSession
                              ? "bg-[#9A742B]"
                              : activeUser.aadhaarVerified
                              ? "bg-[#2D6A4F]"
                              : activeUser.verificationStatus === "rejected"
                              ? "bg-[#9E2A2B]"
                              : "bg-[#9A742B]"
                          }`}
                        />
                      </span>
                      <span className="hidden sm:flex flex-col items-start leading-none text-left">
                        <span className="text-[12px] font-medium text-[#15191F] max-w-[140px] truncate">
                          {aadhaarName}
                        </span>
                        <span className="text-[10px] font-mono-meta text-[#7C8088] mt-0.5">
                          {isAdminSession
                            ? activeStaffGrant?.accessCode
                            : activeUser.uniqueCode
                            ? `${activeUser.uniqueCode} · ${
                                activeUser.role === "lawyer" ? "Advocate" : "Citizen"
                              }`
                            : `Aadhaar · ${activeUser.aadhaarLast4 || "XXXX"}`}
                        </span>
                      </span>
                      <ChevronDown
                        className="w-3.5 h-3.5 text-[#7C8088]"
                        strokeWidth={1.5}
                      />
                    </button>

                    {accountOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-30"
                          onClick={() => setAccountOpen(false)}
                        />
                        <div className="nyaya-pop absolute right-0 mt-2 w-[310px] z-40 rounded-xl bg-white border border-[#E5E2DA] nyaya-shadow-float overflow-hidden">
                          {/* Active Identity Summary */}
                          <div className="px-4 py-3.5 border-b border-[#E5E2DA] bg-[#F7F6F2]/70 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[#7C8088]">
                                {isAdminSession
                                  ? `Staff · ${activeStaffGrant?.designation}`
                                  : `Account · ${
                                      activeUser.role === "lawyer"
                                        ? "Advocate"
                                        : "Citizen"
                                    }`}
                              </span>
                              {!isAdminSession && (
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                    activeUser.aadhaarVerified
                                      ? "text-[#2D6A4F]"
                                      : activeUser.verificationStatus === "rejected"
                                      ? "text-[#9E2A2B]"
                                      : "text-[#8F530B]"
                                  }`}
                                >
                                  <ShieldCheck
                                    className="w-3.5 h-3.5"
                                    strokeWidth={1.5}
                                  />
                                  {activeUser.aadhaarVerified
                                    ? "Aadhaar matched"
                                    : activeUser.verificationStatus === "rejected"
                                    ? "Rejected"
                                    : "Pending inspection"}
                                </span>
                              )}
                            </div>
                            <div className="text-[14px] font-medium text-[#15191F]">
                              {aadhaarName}
                            </div>
                            <div className="font-mono-meta text-[11px] text-[#7C8088]">
                              {isAdminSession
                                ? `Staff ID · ${activeStaffGrant?.accessCode}`
                                : `${
                                    activeUser.uniqueCode
                                      ? `ID ${activeUser.uniqueCode} · `
                                      : ""
                                  }Aadhaar XXXX XXXX ${
                                    activeUser.aadhaarLast4 || "XXXX"
                                  }${
                                    activeUser.barCouncilId
                                      ? ` · Bar ${activeUser.barCouncilId}`
                                      : ""
                                  }`}
                            </div>
                          </div>

                          {/* Signed-in Account Menu Actions */}
                          <div className="p-1.5 border-b border-[#E5E2DA] space-y-0.5">
                            {isAdminSession ? (
                              <Link
                                href="/admin"
                                onClick={() => setAccountOpen(false)}
                                className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-[#15191F] hover:bg-[#F7F6F2] transition-colors"
                              >
                                <ShieldCheck
                                  className="w-4 h-4 text-[#9A742B]"
                                  strokeWidth={1.5}
                                />
                                <span>Operations Console</span>
                              </Link>
                            ) : (
                              <Link
                                href="/auth?mode=manage"
                                onClick={() => setAccountOpen(false)}
                                className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-[#15191F] hover:bg-[#F7F6F2] transition-colors"
                              >
                                <Settings
                                  className="w-4 h-4 text-[#555961]"
                                  strokeWidth={1.5}
                                />
                                <span>Account management</span>
                              </Link>
                            )}
                            <Link
                              href="/auth?mode=login"
                              onClick={() => setAccountOpen(false)}
                              className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2.5 text-[13px] font-medium text-[#15191F] hover:bg-[#F7F6F2] transition-colors"
                            >
                              <UserPlus
                                className="w-4 h-4 text-[#555961]"
                                strokeWidth={1.5}
                              />
                              <span>Add another account</span>
                            </Link>
                          </div>

                          {/* Isolated Accounts Added to This Session (only when >1 added) */}
                          {signedInAccounts.length > 1 && (
                            <div className="p-1.5 border-b border-[#E5E2DA] space-y-0.5 max-h-[180px] overflow-y-auto">
                              <div className="px-2.5 py-1 text-[11px] text-[#7C8088]">
                                Your signed-in profiles (isolated)
                              </div>
                              {signedInAccounts.map((p) => {
                                const selected =
                                  !isAdminSession && p.id === activeUser.id;
                                const pAadhaar =
                                  p.aadhaarMatchedName ||
                                  p.fullName.replace(/^Adv\.\s*/i, "");
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => {
                                      switchActiveUser(p.id);
                                      setAccountOpen(false);
                                    }}
                                    className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                      selected
                                        ? "bg-[#F7F6F2] text-[#15191F]"
                                        : "hover:bg-[#F7F6F2]/60 text-[#555961]"
                                    }`}
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="w-6 h-6 rounded-full bg-[#EFEDE7] text-[#14243A] text-[10px] font-medium inline-flex items-center justify-center shrink-0">
                                        {getInitials(pAadhaar)}
                                      </span>
                                      <div className="min-w-0">
                                        <div className="text-[13px] font-medium text-[#15191F] truncate">
                                          {pAadhaar}
                                        </div>
                                        <div className="text-[11px] text-[#7C8088] truncate">
                                          {p.role === "citizen"
                                            ? `Citizen · Aadhaar ${p.aadhaarLast4}`
                                            : `Advocate · ${p.barCouncilId}`}
                                        </div>
                                      </div>
                                    </div>
                                    {selected && (
                                      <Check
                                        className="w-3.5 h-3.5 text-[#9A742B] shrink-0"
                                        strokeWidth={1.75}
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {/* Theme Preference (System / Light / Dark) */}
                          <div className="px-3.5 py-2.5 border-b border-[#E5E2DA] space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-[#7C8088]">
                              <span>Theme</span>
                              <span className="font-mono-meta">
                                {theme === "system"
                                  ? `System · ${resolvedTheme}`
                                  : theme}
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              {themeOptions.map((opt) => {
                                const Icon = opt.icon;
                                const active = theme === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setTheme(opt.id)}
                                    className={`h-7 rounded-md text-[11px] font-medium inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                                      active
                                        ? "bg-[#14243A] text-white"
                                        : "border border-[#E5E2DA] bg-[#F7F6F2] text-[#555961] hover:text-[#15191F]"
                                    }`}
                                  >
                                    <Icon className="w-3 h-3" strokeWidth={1.6} />
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="px-3.5 py-2.5 flex items-center justify-between text-[12px] text-[#555961]">
                            <button
                              type="button"
                              onClick={() => {
                                signOut();
                                setAccountOpen(false);
                              }}
                              className="inline-flex items-center gap-1.5 text-[#15191F] hover:text-[#9E2A2B] font-medium cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                              Sign out
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                resetAllData();
                                setAccountOpen(false);
                              }}
                              className="inline-flex items-center gap-1 text-[#7C8088] hover:text-[#15191F] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                              Reset
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-24 md:pb-14">
          {isAdminSession &&
          pathname !== "/admin" &&
          pathname !== "/auth" &&
          pathname !== "/" ? (
            <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-xl p-6 space-y-4">
              <div className="text-[12px] text-[#9A742B] font-medium">
                Account Isolation Policy
              </div>
              <h1 className="font-editorial text-[26px] font-normal text-[#15191F]">
                Staff accounts operate only in Governance
              </h1>
              <p className="text-[14px] text-[#555961]">
                You are signed in as{" "}
                <span className="font-medium text-[#15191F]">
                  {activeStaffGrant?.employeeName} ({activeStaffGrant?.designation})
                </span>
                . Administrative accounts cannot act as Citizens or Advocates.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  href="/admin"
                  className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
                >
                  Open Operations Console
                </Link>
                <Link
                  href="/auth?mode=login"
                  className="h-9 px-4 rounded-lg border border-[#E5E2DA] bg-white text-[13px] font-medium text-[#15191F] inline-flex items-center"
                >
                  Add separate personal account
                </Link>
              </div>
            </div>
          ) : isAuthenticated &&
            !isAdminSession &&
            !emailAndPhoneVerified &&
            pathname !== "/" &&
            pathname !== "/auth" &&
            pathname !== "/assistant" &&
            pathname !== "/connect" &&
            pathname !== "/navigator" ? (
            <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-xl p-6 space-y-4">
              <div className="text-[12px] text-[#9E2A2B] font-medium">
                Email & Mobile OTP Verification Required
              </div>
              <h1 className="font-editorial text-[26px] font-normal text-[#15191F]">
                Complete contact verification to continue
              </h1>
              <p className="text-[14px] text-[#555961]">
                Accounts with an unverified email or phone number cannot access
                Case Offers, CaseLink connections, or case workspaces. Verify
                both via OTP in Account Management.
              </p>
              <Link
                href="/auth?mode=manage"
                className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
              >
                Verify Email & Phone OTP →
              </Link>
            </div>
          ) : !isAuthenticated &&
            pathname !== "/" &&
            pathname !== "/auth" &&
            pathname !== "/assistant" &&
            pathname !== "/connect" &&
            pathname !== "/navigator" &&
            !pathname.startsWith("/lawyer/") ? (
            <div className="max-w-xl mx-auto my-12 nyaya-surface rounded-xl p-6 space-y-4">
              <div className="text-[12px] text-[#9A742B] font-medium">
                Sign in required
              </div>
              <h1 className="font-editorial text-[26px] font-normal text-[#15191F]">
                Access requires a NYAY account
              </h1>
              <p className="text-[14px] text-[#555961]">
                Sign in or create a verified NYAY profile to access this
                workspace.
              </p>
              <div className="flex gap-2.5">
                <Link
                  href="/auth?mode=login"
                  className="h-9 px-4 rounded-lg bg-[#14243A] text-white text-[13px] font-medium inline-flex items-center"
                >
                  Log in
                </Link>
                <Link
                  href="/auth?mode=create"
                  className="h-9 px-4 rounded-lg border border-[#E5E2DA] bg-white text-[13px] font-medium text-[#15191F] inline-flex items-center"
                >
                  Create account
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E5E2DA] pb-20 md:pb-8">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#7C8088]">
            <div className="space-y-0.5">
              <div className="text-[#15191F] font-medium">
                NYAY. न्याय · Justice, within reach.
              </div>
              <div>
                Built by Hemang Luthra and Atharv Garg · Inspired by UN SDG 16
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#555961]">
              <Link href="/forum" className="hover:text-[#15191F]">
                Forum
              </Link>
              <Link href="/citizen" className="hover:text-[#15191F]">
                Legal requests
              </Link>
              <Link href="/lawyer" className="hover:text-[#15191F]">
                Advocate Hub
              </Link>
              <Link href="/navigator" className="hover:text-[#15191F]">
                Navigator
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#F7F6F2]/95 backdrop-blur-sm border-t border-[#E5E2DA] flex items-center justify-around px-2"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[11px] ${
                active ? "text-[#15191F] font-medium" : "text-[#7C8088]"
              }`}
            >
              <Icon className="w-4 h-4" strokeWidth={1.5} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
