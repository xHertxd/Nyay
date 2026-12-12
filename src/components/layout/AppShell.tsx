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
  FolderKanban,
  Home,
  Menu,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { useNyaya } from "@/lib/nyaya-context";
import { formatDateTime } from "@/lib/format";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    state,
    activeUser,
    switchActiveUser,
    unreadNotificationsCount,
    myNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    resetAllData,
    supabaseReady,
  } = useNyaya();

  const [notifOpen, setNotifOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isLawyer = activeUser.role === "lawyer";

  const navItems = isLawyer
    ? [
        { href: "/lawyer", label: "Hub" },
        { href: "/lawyer/discover", label: "Discover" },
        { href: "/forum", label: "Forum" },
        { href: "/lawyer/cases", label: "CaseLink" },
        { href: "/assistant", label: "Intelligence" },
        { href: "/navigator", label: "Navigator" },
      ]
    : [
        { href: "/dashboard", label: "Overview" },
        { href: "/assistant", label: "Intelligence" },
        { href: "/forum", label: "Forum" },
        { href: "/connect", label: "Connect" },
        { href: "/cases", label: "CaseLink" },
        { href: "/documents", label: "Studio" },
        { href: "/analyze", label: "Analyze" },
        { href: "/navigator", label: "Navigator" },
      ];

  const mobileBottomItems = isLawyer
    ? [
        { href: "/lawyer", label: "Hub", icon: Briefcase },
        { href: "/lawyer/discover", label: "Discover", icon: Compass },
        { href: "/lawyer/cases", label: "CaseLink", icon: FolderKanban },
        { href: "/navigator", label: "Navigator", icon: BookOpen },
      ]
    : [
        { href: "/dashboard", label: "Overview", icon: Home },
        { href: "/assistant", label: "Ask NYAY", icon: MessageSquareText },
        { href: "/connect", label: "Connect", icon: Compass },
        { href: "/cases", label: "CaseLink", icon: FolderKanban },
      ];

  const isActivePath = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/citizen" || href === "/lawyer" || href === "/dashboard") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6F2] text-[#15191F]">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-40 h-14 border-b border-[#E5E2DA] bg-[#F7F6F2]/92 backdrop-blur-sm">
        <div className="max-w-[1160px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-8 min-w-0">
            <Link
              href="/"
              className="flex items-baseline gap-1.5 shrink-0 focus-visible:rounded"
            >
              <span className="text-[16px] font-semibold tracking-tight text-[#14243A]">
                NYAY.
              </span>
              <span className="text-[12px] text-[#9A742B]">न्याय</span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-5"
            >
              {navItems.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`text-[13px] whitespace-nowrap transition-colors ${
                      active
                        ? "text-[#15191F] font-medium"
                        : "text-[#7C8088] hover:text-[#15191F]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/demo"
              className={`hidden sm:inline-block text-[13px] transition-colors ${
                isActivePath("/demo")
                  ? "text-[#15191F] font-medium"
                  : "text-[#7C8088] hover:text-[#15191F]"
              }`}
            >
              Demo
            </Link>

            <span className="hidden sm:inline-block w-px h-3.5 bg-[#E5E2DA]" />

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRoleMenuOpen(false);
                }}
                className="relative h-8 w-8 rounded-md hover:bg-[#EFEDE7] transition-colors inline-flex items-center justify-center cursor-pointer text-[#555961]"
              >
                <Bell className="w-4 h-4" strokeWidth={1.5} />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#9A742B]" />
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-[340px] max-w-[calc(100vw-2rem)] z-40 rounded-lg bg-white border border-[#E5E2DA] nyaya-shadow-float overflow-hidden">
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
                          No notifications for {activeUser.fullName}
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
                      In-app alerts only; email delivery requires provider setup.
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Active Persona Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="h-8 px-2.5 rounded-md hover:bg-[#EFEDE7] transition-colors inline-flex items-center gap-1.5 text-[13px] text-[#15191F] cursor-pointer"
              >
                <span className="hidden sm:inline font-medium truncate max-w-[140px]">
                  {activeUser.fullName}
                </span>
                <span className="text-[12px] text-[#7C8088]">
                  {activeUser.role === "lawyer" ? "Advocate" : "Citizen"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#7C8088]" strokeWidth={1.5} />
              </button>

              {roleMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setRoleMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-[280px] z-40 rounded-lg bg-white border border-[#E5E2DA] nyaya-shadow-float overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-[#E5E2DA] text-[12px] text-[#7C8088]">
                      Switch perspective
                    </div>

                    <div className="p-1 space-y-0.5">
                      {state.profiles.map((p) => {
                        const selected = p.id === activeUser.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              switchActiveUser(p.id);
                              setRoleMenuOpen(false);
                            }}
                            className={`w-full text-left px-3 py-2 rounded-md flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#F7F6F2] text-[#15191F]"
                                : "hover:bg-[#F7F6F2]/60 text-[#555961]"
                            }`}
                          >
                            <div>
                              <div className="text-[13px] font-medium text-[#15191F]">
                                {p.fullName}
                              </div>
                              <div className="text-[11px] text-[#7C8088]">
                                {p.role === "citizen"
                                  ? `Citizen · ${p.city}`
                                  : `Advocate · ${p.barCouncilId}`}
                              </div>
                            </div>
                            {selected && (
                              <Check className="w-3.5 h-3.5 text-[#9A742B]" strokeWidth={1.75} />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="px-3.5 py-2 border-t border-[#E5E2DA] flex items-center justify-between text-[12px] text-[#555961]">
                      <Link
                        href="/auth"
                        onClick={() => setRoleMenuOpen(false)}
                        className="hover:text-[#15191F]"
                      >
                        Onboarding
                      </Link>
                      <Link
                        href="/admin"
                        onClick={() => setRoleMenuOpen(false)}
                        className="hover:text-[#15191F]"
                      >
                        Admin
                      </Link>
                      <Link
                        href="/citizen"
                        onClick={() => setRoleMenuOpen(false)}
                        className="hover:text-[#15191F]"
                      >
                        Citizen Hub
                      </Link>
                    </div>

                    <div className="px-3.5 py-2 border-t border-[#E5E2DA] bg-[#F7F6F2] flex items-center justify-between text-[11px] text-[#7C8088]">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" strokeWidth={1.5} />
                        {supabaseReady ? "Supabase" : "Demo store"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          resetAllData();
                          setRoleMenuOpen(false);
                        }}
                        className="inline-flex items-center gap-1 text-[#555961] hover:text-[#15191F] cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" strokeWidth={1.5} />
                        Reset
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              aria-label="Toggle menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden h-8 w-8 rounded-md hover:bg-[#EFEDE7] inline-flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Menu className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-[#E5E2DA] bg-white px-4 py-3 space-y-1 max-h-[75vh] overflow-y-auto">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block py-2 px-2 rounded-md text-[14px] ${
                  isActivePath(item.href)
                    ? "text-[#15191F] font-medium bg-[#F7F6F2]"
                    : "text-[#555961]"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 border-t border-[#E5E2DA] flex gap-4 text-[13px] text-[#555961] px-2">
              <Link href="/demo" onClick={() => setMobileMenuOpen(false)}>
                Demo
              </Link>
              <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
                Onboarding
              </Link>
              <Link href="/admin" onClick={() => setMobileMenuOpen(false)}>
                Admin
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Canvas */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-24 md:pb-16">
        {children}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#E5E2DA] pb-20 md:pb-10">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-[12px] text-[#7C8088]">
          <div className="space-y-1">
            <div className="text-[#15191F] font-medium">
              NYAY. न्याय · Justice, within reach.
            </div>
            <div>
              Built by Hemang Luthra and Atharv Garg · Inspired by UN SDG 16
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#555961]">
            <Link href="/citizen" className="hover:text-[#15191F]">
              Citizen Hub
            </Link>
            <Link href="/lawyer" className="hover:text-[#15191F]">
              Advocate Hub
            </Link>
            <Link href="/navigator" className="hover:text-[#15191F]">
              Navigator
            </Link>
            <Link href="/demo" className="hover:text-[#15191F]">
              Demo
            </Link>
          </div>
        </div>
      </footer>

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
