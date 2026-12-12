"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { createInitialNyayaState } from "@/lib/demo-seed";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type {
  CaseAttachment,
  CaseHearing,
  CaseMessage,
  CaseNotification,
  CaseParticipant,
  CaseReminder,
  CaseStatus,
  CaseTimelineEvent,
  CaseUpdate,
  CaseWorkspace,
  ConnectionStatus,
  DateConfirmation,
  DateSource,
  DocumentCategory,
  ForumComment,
  ForumDirectMessage,
  ForumPost,
  HearingStatus,
  LegalRequest,
  MessageKind,
  NyayaState,
  RequestUrgency,
  ReviewStatus,
  StaffAccessGrant,
  StaffPermission,
  TimelineEventType,
  UpdatePriority,
  UpdateType,
  UserProfile,
  UserRole,
  VerificationDocumentUpload,
  VerificationSubmission,
} from "@/types/nyaya";

const STORAGE_KEY = "nyay_caselink_state_v1";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface RecordHearingInput {
  courtName: string;
  caseReference: string;
  hearingDate: string;
  hearingStatus: HearingStatus;
  adjournmentReason?: string;
  nextHearingDate?: string;
  outcome?: string;
  nextActionRequired?: string;
  dateConfirmation: DateConfirmation;
  dateSource: DateSource;
  supportingAttachmentId?: string | null;
}

export interface NyayaContextValue {
  state: NyayaState;
  hydrated: boolean;
  supabaseReady: boolean;
  dockerDbReady: boolean;
  isAuthenticated: boolean;
  isAdminSession: boolean;
  emailAndPhoneVerified: boolean;
  activeUser: UserProfile;
  refreshServerState: () => Promise<void>;
  syncCaseFromServer: (caseId: string) => Promise<void>;
  signedInAccounts: UserProfile[];
  activeStaffGrant: StaffAccessGrant | null;
  hasStaffPermission: (perm: StaffPermission) => boolean;
  unreadNotificationsCount: number;
  myNotifications: CaseNotification[];

  // Account & staff RBAC actions
  switchActiveUser: (userId: string) => void;
  switchRandomLawyerFromCitizen: () => UserProfile | null;
  signOut: () => void;
  loginAccount: (input: {
    identifier: string;
    secret: string;
  }) => {
    ok: boolean;
    error?: string;
    kind?: "user" | "admin";
    user?: UserProfile;
    staffGrant?: StaffAccessGrant | null;
  };
  createStaffAccessGrant: (input: {
    employeeName: string;
    designation: string;
    accessCode: string;
    password: string;
    permissions: StaffPermission[];
  }) => { ok: boolean; error?: string; grant?: StaffAccessGrant };
  updateStaffAccessGrant: (
    grantId: string,
    patch: {
      permissions?: StaffPermission[];
      accessCode?: string;
      password?: string;
      isActive?: boolean;
    }
  ) => { ok: boolean; error?: string };
  deleteForumPostByStaff: (postId: string) => void;
  resetAllData: () => void;

  // Access control checks
  getProfile: (userId: string) => UserProfile | undefined;
  canAccessCase: (caseId: string, userId?: string) => boolean;
  isCaseLawyer: (caseId: string, userId?: string) => boolean;
  isCaseCitizen: (caseId: string, userId?: string) => boolean;

  // Matching & Post-Match CaseLink Activation
  createLegalRequest: (input: {
    title: string;
    category: string;
    jurisdictionCity: string;
    courtForum: string;
    anonymisedSummary: string;
    privateFacts: string;
    urgency: RequestUrgency;
  }) => LegalRequest;
  recordLawyerSwipe: (
    requestId: string,
    decision: "interested" | "passed",
    coverNote?: string
  ) => void;
  acceptLawyerInterest: (
    requestId: string,
    lawyerId: string,
    consentGranted: boolean
  ) => { caseId: string | null; error?: string };
  declineLawyerInterest: (interestId: string) => void;
  acknowledgeOnboarding: (caseId: string) => void;
  closeConnection: (caseId: string, reason: string) => void;

  // Lawyer case management
  updateCaseStatus: (caseId: string, newStatus: CaseStatus, reason?: string) => void;
  recordHearing: (caseId: string, input: RecordHearingInput) => CaseHearing | null;
  addLawyerNote: (caseId: string, content: string) => void;
  addReminder: (caseId: string, title: string, dueDate: string) => CaseReminder | null;
  toggleReminder: (reminderId: string) => void;

  // Share an Update & formal updates
  submitClientUpdate: (
    caseId: string,
    input: {
      title: string;
      content: string;
      priority: UpdatePriority;
      attachmentId?: string | null;
    }
  ) => CaseUpdate | null;
  reviewClientUpdate: (
    updateId: string,
    action: Extract<
      ReviewStatus,
      | "reviewed"
      | "clarification_requested"
      | "attached_to_timeline"
      | "converted_to_update"
      | "archived"
    >,
    clarificationPrompt?: string
  ) => void;
  postLawyerUpdate: (
    caseId: string,
    input: {
      updateType: Extract<UpdateType, "lawyer_update" | "instruction" | "document_request">;
      priority: UpdatePriority;
      title: string;
      content: string;
    }
  ) => CaseUpdate | null;

  // Two-way communication
  sendCaseMessage: (
    caseId: string,
    input: {
      message: string;
      messageKind: MessageKind;
      attachmentIds?: string[];
    }
  ) => CaseMessage | null;
  markCaseMessagesRead: (caseId: string) => void;

  // Document repository
  uploadAttachment: (
    caseId: string,
    input: {
      fileName: string;
      category: DocumentCategory;
      mimeType?: string;
      sizeBytes?: number;
      previewText?: string;
      dataUrl?: string;
    }
  ) => CaseAttachment | null;
  renameAttachment: (attachmentId: string, newName: string) => void;
  recategoriseAttachment: (attachmentId: string, category: DocumentCategory) => void;
  softDeleteAttachment: (attachmentId: string, reason: string) => { ok: boolean; error?: string };

  // Immutable timeline correction
  appendTimelineCorrection: (
    caseId: string,
    targetEventId: string,
    correctionNote: string
  ) => void;

  // Notifications
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;

  // Community Forum & Direct Messages
  createForumPost: (input: {
    title: string;
    category: string;
    jurisdictionCity: string;
    body: string;
    isAnonymous: boolean;
    flair?: string;
    isNsfw?: boolean;
  }) => ForumPost;
  updateForumPost: (
    postId: string,
    patch: {
      title?: string;
      category?: string;
      jurisdictionCity?: string;
      body?: string;
      isAnonymous?: boolean;
      flair?: string;
      isNsfw?: boolean;
      isResolved?: boolean;
      isLocked?: boolean;
    }
  ) => { ok: boolean; error?: string };
  deleteForumPost: (postId: string) => { ok: boolean; error?: string };
  toggleForumPostHelpful: (postId: string) => void;
  addForumComment: (
    postId: string,
    body: string,
    parentCommentId?: string | null
  ) => ForumComment | null;
  deleteForumComment: (commentId: string) => void;
  toggleForumCommentHelpful: (commentId: string) => void;
  sendForumDirectMessage: (input: {
    recipientId: string;
    message: string;
    postId?: string | null;
    maskAsAnonymous?: boolean;
  }) => ForumDirectMessage | null;
  markForumDmRead: (otherUserId: string) => void;
  updateAadhaarProfile: (input: {
    aadhaarMatchedName: string;
    aadhaarLast4: string;
    city?: string;
    password?: string;
  }) => void;
  createAccountWithVerification: (input: {
    role: UserRole;
    aadhaarMatchedName: string;
    aadhaarLast4: string;
    city: string;
    password: string;
    aadhaarDocument: VerificationDocumentUpload;
    stateBarCouncil?: string;
    barCouncilId?: string;
    enrollmentDate?: string;
    practiceAreas?: string[];
    yearsExperience?: number;
    bio?: string;
    barCertificateDocument?: VerificationDocumentUpload;
  }) => { profile: UserProfile; submission: VerificationSubmission };
  reviewVerificationSubmission: (
    submissionId: string,
    decision: "approved" | "rejected",
    adminNote?: string
  ) => void;
}

const NyayaContext = createContext<NyayaContextValue | null>(null);

export function NyayaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<NyayaState>(() => createInitialNyayaState());
  const [hydrated, setHydrated] = useState(false);
  const [dockerDbReady, setDockerDbReady] = useState(false);

  const refreshServerState = useCallback(async () => {
    try {
      const [acctRes, sessRes, casesRes] = await Promise.all([
        fetch("/api/accounts"),
        fetch("/api/auth/session"),
        fetch("/api/cases").catch(() => null),
      ]);
      const acctData = acctRes.ok ? await acctRes.json() : null;
      const sessData = sessRes.ok ? await sessRes.json() : null;
      const casesData = casesRes && casesRes.ok ? await casesRes.json() : null;
      if (!acctData || !acctData.connected) return;
      setDockerDbReady(true);
      setState((prev) => {
        const nextProfiles: UserProfile[] = Array.isArray(acctData.profiles)
          ? acctData.profiles
          : prev.profiles;
        let nextKind = prev.activeSessionKind;
        let nextUserId = prev.activeUserId;
        let nextStaffId = prev.activeStaffGrantId;
        let nextSignedIn = prev.signedInUserIds;

        if (sessData?.connected) {
          if (sessData.authenticated && sessData.kind === "admin" && sessData.adminGrant) {
            nextKind = "admin";
            nextUserId = "__admin_session__";
            nextStaffId = sessData.adminGrant.id;
          } else if (sessData.authenticated && sessData.kind === "user" && sessData.user) {
            nextKind = "user";
            nextUserId = sessData.user.id;
            nextStaffId = null;
            if (!nextSignedIn.includes(sessData.user.id)) {
              nextSignedIn = [...nextSignedIn, sessData.user.id];
            }
          } else if (!sessData.authenticated) {
            nextKind = "logged_out";
            nextUserId = "__logged_out__";
            nextStaffId = null;
          }
        }

        let mergedCases = prev.cases;
        let mergedParticipants = prev.participants;
        if (casesData && Array.isArray(casesData.cases)) {
          const incomingIds = new Set(casesData.cases.map((c: { id: string }) => c.id));
          const serverWorkspaces: CaseWorkspace[] = casesData.cases.map(
            (c: Record<string, unknown>) => ({
              id: String(c.id),
              requestId: String(c.offerId ?? ""),
              citizenId: String(c.citizenId),
              lawyerId: String(c.lawyerId),
              caseReference: String(c.caseReference),
              title: String(c.title),
              category: String(c.category),
              courtName: String(c.courtName || "Jurisdictional Forum"),
              agreedFee: typeof c.agreedFee === "number" ? c.agreedFee : 0,
              caseStatus: (c.caseStatus as CaseStatus) || "Onboarding",
              connectionStatus: (c.connectionStatus as ConnectionStatus) || "active",
              onboardingAcknowledgedByCitizen: true,
              onboardingAcknowledgedByLawyer: true,
              nextHearingDate: (c.nextHearingDate as string | null) ?? null,
              nextHearingConfirmation: c.nextHearingDate ? "tentative" : null,
              nextHearingSource: c.nextHearingDate ? "lawyer_entered" : null,
              closedAt: null,
              closedBy: null,
              closedReason: null,
              createdAt: String(c.createdAt || nowIso()),
            })
          );
          mergedCases = [
            ...serverWorkspaces,
            ...prev.cases.filter((c) => !incomingIds.has(c.id)),
          ];
          const extraParticipants: CaseParticipant[] = [];
          for (const sc of serverWorkspaces) {
            if (
              !prev.participants.some(
                (p) => p.caseId === sc.id && p.userId === sc.citizenId
              )
            ) {
              extraParticipants.push({
                id: `cp-${sc.id}-c`,
                caseId: sc.id,
                userId: sc.citizenId,
                role: "citizen",
                accessLevel: "full",
                consentStatus: "granted",
                createdAt: sc.createdAt,
              });
            }
            if (
              !prev.participants.some(
                (p) => p.caseId === sc.id && p.userId === sc.lawyerId
              )
            ) {
              extraParticipants.push({
                id: `cp-${sc.id}-l`,
                caseId: sc.id,
                userId: sc.lawyerId,
                role: "lawyer",
                accessLevel: "full",
                consentStatus: "granted",
                createdAt: sc.createdAt,
              });
            }
          }
          if (extraParticipants.length > 0) {
            mergedParticipants = [...prev.participants, ...extraParticipants];
          }
        }

        return {
          ...prev,
          activeSessionKind: nextKind,
          activeUserId: nextUserId,
          activeStaffGrantId: nextStaffId,
          signedInUserIds: nextSignedIn,
          profiles: nextProfiles,
          cases: mergedCases,
          participants: mergedParticipants,
          verificationSubmissions: Array.isArray(acctData.verificationSubmissions)
            ? acctData.verificationSubmissions
            : prev.verificationSubmissions,
          adminAuditLogs: Array.isArray(acctData.adminAuditLogs)
            ? acctData.adminAuditLogs
            : prev.adminAuditLogs,
          staffAccessGrants:
            Array.isArray(acctData.staffAccessGrants) &&
            acctData.staffAccessGrants.length > 0
              ? acctData.staffAccessGrants
              : prev.staffAccessGrants,
        };
      });
    } catch {
      // Optional outside Postgres environment
    }
  }, []);

  const syncCaseFromServer = useCallback(async (caseId: string) => {
    try {
      const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok || !data.caseWorkspace) return;
      const cw = data.caseWorkspace as Record<string, unknown>;
      const mappedCase: CaseWorkspace = {
        id: String(cw.id),
        requestId: String(cw.offer_id ?? ""),
        citizenId: String(cw.citizen_id),
        lawyerId: String(cw.lawyer_id),
        caseReference: String(cw.case_reference),
        title: String(cw.title),
        category: String(cw.category),
        courtName: String(cw.court_name || "Jurisdictional Forum"),
        agreedFee: typeof cw.agreed_fee === "number" ? cw.agreed_fee : 0,
        caseStatus: (cw.case_status as CaseStatus) || "Onboarding",
        connectionStatus: (cw.connection_status as ConnectionStatus) || "active",
        onboardingAcknowledgedByCitizen: Boolean(
          cw.onboarding_acknowledged_by_citizen ?? true
        ),
        onboardingAcknowledgedByLawyer: Boolean(
          cw.onboarding_acknowledged_by_lawyer ?? true
        ),
        nextHearingDate: (cw.next_hearing_date as string | null) ?? null,
        nextHearingConfirmation:
          (cw.next_hearing_confirmation as DateConfirmation | null) ?? null,
        nextHearingSource: (cw.next_hearing_source as DateSource | null) ?? null,
        closedAt: cw.closed_at ? String(cw.closed_at) : null,
        closedBy: cw.closed_by ? String(cw.closed_by) : null,
        closedReason: cw.closed_reason ? String(cw.closed_reason) : null,
        createdAt: String(cw.created_at || nowIso()),
      };
      const dbHearings: CaseHearing[] = Array.isArray(data.hearings)
        ? data.hearings.map((h: Record<string, unknown>) => ({
            id: String(h.id),
            caseId: String(h.case_id),
            courtName: String(h.court_name),
            caseReference: String(h.case_reference),
            hearingDate: String(h.hearing_date),
            previousHearingDate: h.previous_hearing_date
              ? String(h.previous_hearing_date)
              : null,
            hearingStatus: (h.hearing_status as HearingStatus) || "scheduled",
            adjournmentReason: h.adjournment_reason
              ? String(h.adjournment_reason)
              : null,
            nextHearingDate: h.next_hearing_date
              ? String(h.next_hearing_date)
              : null,
            outcome: h.outcome ? String(h.outcome) : null,
            nextActionRequired: h.next_action_required
              ? String(h.next_action_required)
              : null,
            dateConfirmation:
              (h.date_confirmation as DateConfirmation) || "tentative",
            dateSource: (h.date_source as DateSource) || "lawyer_entered",
            supportingAttachmentId: h.supporting_attachment_id
              ? String(h.supporting_attachment_id)
              : null,
            createdBy: String(h.created_by),
            createdAt: String(h.created_at),
          }))
        : [];
      const dbUpdates: CaseUpdate[] = Array.isArray(data.updates)
        ? data.updates.map((u: Record<string, unknown>) => ({
            id: String(u.id),
            caseId: String(u.case_id),
            senderId: String(u.sender_id),
            updateType: (u.update_type as UpdateType) || "lawyer_update",
            priority: (u.priority as UpdatePriority) || "routine",
            title: String(u.title),
            content: String(u.content),
            reviewStatus: (u.review_status as ReviewStatus) || "submitted",
            reviewedBy: u.reviewed_by ? String(u.reviewed_by) : null,
            reviewedAt: u.reviewed_at ? String(u.reviewed_at) : null,
            clarificationPrompt: u.clarification_prompt
              ? String(u.clarification_prompt)
              : null,
            attachmentId: u.attachment_id ? String(u.attachment_id) : null,
            createdAt: String(u.created_at),
          }))
        : [];
      const dbMessages: CaseMessage[] = Array.isArray(data.messages)
        ? data.messages.map((m: Record<string, unknown>) => ({
            id: String(m.id),
            caseId: String(m.case_id),
            senderId: String(m.sender_id),
            messageKind: (m.message_kind as MessageKind) || "ordinary",
            message: String(m.message),
            attachmentIds: Array.isArray(m.attachment_ids)
              ? (m.attachment_ids as string[])
              : [],
            createdAt: String(m.created_at),
            readAt: m.read_at ? String(m.read_at) : null,
          }))
        : [];
      const dbTimeline: CaseTimelineEvent[] = Array.isArray(data.timeline)
        ? data.timeline.map((t: Record<string, unknown>) => ({
            id: String(t.id),
            caseId: String(t.case_id),
            eventType: (t.event_type as TimelineEventType) || "case_created",
            eventDescription: String(t.event_description),
            actorId: String(t.actor_id),
            metadata: (t.metadata as Record<string, unknown>) ?? {},
            createdAt: String(t.created_at),
          }))
        : [];

      setState((prev) => ({
        ...prev,
        cases: [mappedCase, ...prev.cases.filter((c) => c.id !== caseId)],
        hearings: [...dbHearings, ...prev.hearings.filter((h) => h.caseId !== caseId)],
        updates: [...dbUpdates, ...prev.updates.filter((u) => u.caseId !== caseId)],
        messages: [...dbMessages, ...prev.messages.filter((m) => m.caseId !== caseId)],
        timeline: [...dbTimeline, ...prev.timeline.filter((t) => t.caseId !== caseId)],
      }));
    } catch {
      // Optional outside Postgres
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as NyayaState;
          if (
            parsed &&
            Array.isArray(parsed.cases) &&
            Array.isArray(parsed.profiles)
          ) {
            const defaults = createInitialNyayaState();
            const mergedProfiles = parsed.profiles.map((p) => ({
              ...p,
              aadhaarMatchedName:
                p.aadhaarMatchedName ||
                p.fullName.replace(/^Adv\.\s*/i, ""),
              aadhaarLast4: p.aadhaarLast4 || "",
              emailVerified: Boolean(p.emailVerified),
              phoneVerified: Boolean(p.phoneVerified),
              aadhaarVerified: Boolean(p.aadhaarVerified),
              verificationStatus: p.verificationStatus ?? "pending",
            }));
            setState({
              ...defaults,
              ...parsed,
              profiles: mergedProfiles,
              forumPosts: Array.isArray(parsed.forumPosts)
                ? parsed.forumPosts
                : defaults.forumPosts,
              forumComments: Array.isArray(parsed.forumComments)
                ? parsed.forumComments
                : defaults.forumComments,
              forumDms: Array.isArray(parsed.forumDms)
                ? parsed.forumDms
                : defaults.forumDms,
              verificationSubmissions: Array.isArray(parsed.verificationSubmissions)
                ? parsed.verificationSubmissions
                : defaults.verificationSubmissions,
              adminAuditLogs: Array.isArray(parsed.adminAuditLogs)
                ? parsed.adminAuditLogs
                : defaults.adminAuditLogs,
              staffAccessGrants:
                Array.isArray(parsed.staffAccessGrants) &&
                parsed.staffAccessGrants.length > 0
                  ? parsed.staffAccessGrants.map((g) => ({
                      ...g,
                      password: g.password || "NyayStaff@2026",
                    }))
                  : defaults.staffAccessGrants,
              activeSessionKind:
                parsed.activeSessionKind ??
                (parsed.activeStaffGrantId ? "admin" : "logged_out"),
              signedInUserIds: Array.isArray(parsed.signedInUserIds)
                ? parsed.signedInUserIds
                : defaults.signedInUserIds,
              activeStaffGrantId: parsed.activeStaffGrantId ?? null,
            });
          }
        }
      } catch {
        // Ignore malformed local state
      } finally {
        setHydrated(true);
      }

      void refreshServerState();
    });
    return () => {
      active = false;
    };
  }, [refreshServerState]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  const isAuthenticated = state.activeSessionKind !== "logged_out";

  const activeStaffGrant = useMemo(() => {
    if (
      state.activeSessionKind !== "admin" ||
      !state.activeStaffGrantId
    ) {
      return null;
    }
    const grant = state.staffAccessGrants.find(
      (g) => g.id === state.activeStaffGrantId
    );
    if (!grant || !grant.isActive) return null;
    return grant;
  }, [
    state.activeSessionKind,
    state.activeStaffGrantId,
    state.staffAccessGrants,
  ]);

  const isAdminSession =
    state.activeSessionKind === "admin" && Boolean(activeStaffGrant);

  const activeUser = useMemo<UserProfile>(() => {
    if (state.activeSessionKind === "user") {
      const found = state.profiles.find((p) => p.id === state.activeUserId);
      if (found) return found;
    }
    if (activeStaffGrant) {
      return {
        id: "__admin_session__",
        fullName: activeStaffGrant.employeeName,
        aadhaarMatchedName: activeStaffGrant.employeeName,
        aadhaarLast4: "0000",
        aadhaarVerified: true,
        verificationStatus: "approved",
        role: "citizen",
        city: "NYAY Operations",
        verified: true,
      };
    }
    return {
      id: "__logged_out__",
      fullName: "Guest",
      aadhaarMatchedName: "Guest",
      aadhaarLast4: "0000",
      aadhaarVerified: false,
      verificationStatus: "pending",
      role: "citizen",
      city: "",
      verified: false,
    };
  }, [
    state.activeSessionKind,
    state.profiles,
    state.activeUserId,
    activeStaffGrant,
  ]);

  const signedInAccounts = useMemo(() => {
    return state.profiles.filter((p) => state.signedInUserIds.includes(p.id));
  }, [state.profiles, state.signedInUserIds]);

  const hasStaffPermission = useCallback(
    (perm: StaffPermission) => {
      if (!activeStaffGrant) return false;
      return (
        activeStaffGrant.isMainAdmin ||
        activeStaffGrant.permissions.includes(perm)
      );
    },
    [activeStaffGrant]
  );

  const myNotifications = useMemo(
    () =>
      state.notifications
        .filter((n) => n.userId === state.activeUserId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.notifications, state.activeUserId]
  );

  const unreadNotificationsCount = useMemo(
    () => myNotifications.filter((n) => !n.readAt).length,
    [myNotifications]
  );

  const getProfile = useCallback(
    (userId: string) => state.profiles.find((p) => p.id === userId),
    [state.profiles]
  );

  const canAccessCase = useCallback(
    (caseId: string, userId?: string) => {
      const uidTarget = userId ?? state.activeUserId;
      return state.participants.some(
        (p) =>
          p.caseId === caseId &&
          p.userId === uidTarget &&
          p.consentStatus === "granted" &&
          p.accessLevel !== "revoked"
      );
    },
    [state.participants, state.activeUserId]
  );

  const isCaseLawyer = useCallback(
    (caseId: string, userId?: string) => {
      const uidTarget = userId ?? state.activeUserId;
      return state.participants.some(
        (p) =>
          p.caseId === caseId &&
          p.userId === uidTarget &&
          p.role === "lawyer" &&
          p.consentStatus === "granted" &&
          p.accessLevel === "full"
      );
    },
    [state.participants, state.activeUserId]
  );

  const isCaseCitizen = useCallback(
    (caseId: string, userId?: string) => {
      const uidTarget = userId ?? state.activeUserId;
      return state.participants.some(
        (p) =>
          p.caseId === caseId &&
          p.userId === uidTarget &&
          p.role === "citizen" &&
          p.consentStatus === "granted"
      );
    },
    [state.participants, state.activeUserId]
  );

  const switchActiveUser = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      activeSessionKind: "user",
      activeUserId: userId,
      signedInUserIds: prev.signedInUserIds.includes(userId)
        ? prev.signedInUserIds
        : [...prev.signedInUserIds, userId],
      activeStaffGrantId: null,
    }));
  }, []);

  const switchRandomLawyerFromCitizen = useCallback((): UserProfile | null => {
    const lawyers = state.profiles.filter((p) => p.role === "lawyer");
    if (lawyers.length === 0) return null;

    // Prefer an advocate connected to an active case or request of the current citizen, else pick randomly
    const matchedIds = Array.from(
      new Set([
        ...state.cases
          .filter((c) => c.citizenId === state.activeUserId)
          .map((c) => c.lawyerId),
        ...state.interests
          .filter((i) =>
            state.requests.some(
              (r) => r.id === i.requestId && r.citizenId === state.activeUserId
            )
          )
          .map((i) => i.lawyerId),
      ])
    );

    const pool =
      matchedIds.length > 0
        ? lawyers.filter((l) => matchedIds.includes(l.id))
        : lawyers;
    const chosen =
      pool[Math.floor(Math.random() * pool.length)] ?? lawyers[0];

    setState((prev) => ({
      ...prev,
      activeSessionKind: "user",
      activeUserId: chosen.id,
      signedInUserIds: prev.signedInUserIds.includes(chosen.id)
        ? prev.signedInUserIds
        : [...prev.signedInUserIds, chosen.id],
      activeStaffGrantId: null,
    }));

    return chosen;
  }, [state.profiles, state.cases, state.interests, state.requests, state.activeUserId]);

  const signOut = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeSessionKind: "logged_out",
      activeUserId: "__logged_out__",
      activeStaffGrantId: null,
    }));
    void fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  }, []);

  const loginAccount = useCallback(
    (input: { identifier: string; secret: string }) => {
      const ident = input.identifier.trim();
      const secret = input.secret.trim();
      if (!ident || !secret) {
        return {
          ok: false,
          error: "Enter your account name/code and verification passcode.",
        };
      }

      // 1. Check NYAY Employee / Main Admin credentials (logs strictly as Admin, never as Citizen)
      const upperIdent = ident.toUpperCase();
      const grant = state.staffAccessGrants.find(
        (g) => g.accessCode.trim().toUpperCase() === upperIdent
      );
      if (grant) {
        if (!grant.isActive) {
          return {
            ok: false,
            error: "This staff credential is inactive.",
          };
        }
        if (grant.password !== secret) {
          return {
            ok: false,
            error: "Invalid credentials. Check your code and password.",
          };
        }

        const timestamp = nowIso();
        setState((prev) => ({
          ...prev,
          activeSessionKind: "admin",
          activeUserId: "__admin_session__",
          activeStaffGrantId: grant.id,
          adminAuditLogs: [
            {
              id: uid("log"),
              action: `${grant.employeeName} (${grant.designation}) signed into NYAY Governance Console.`,
              actorLabel: `${grant.employeeName} · ${grant.designation}`,
              timestamp,
            },
            ...prev.adminAuditLogs,
          ],
        }));

        return { ok: true, kind: "admin" as const, staffGrant: grant };
      }

      // 2. Check Citizen / Advocate accounts (isolated profile login)
      const lowerIdent = ident.toLowerCase();
      const target = state.profiles.find(
        (p) =>
          p.aadhaarMatchedName.trim().toLowerCase() === lowerIdent ||
          p.fullName.trim().toLowerCase() === lowerIdent ||
          p.id.toLowerCase() === lowerIdent
      );

      if (!target) {
        return {
          ok: false,
          error:
            "No matching account found. Check your Aadhaar name or create a new account.",
        };
      }

      const validSecret = target.password
        ? target.password === secret
        : target.aadhaarLast4 === secret;
      if (!validSecret) {
        return {
          ok: false,
          error: "Incorrect passcode or Aadhaar ending for this account.",
        };
      }

      setState((prev) => ({
        ...prev,
        activeSessionKind: "user",
        activeUserId: target.id,
        signedInUserIds: prev.signedInUserIds.includes(target.id)
          ? prev.signedInUserIds
          : [...prev.signedInUserIds, target.id],
        activeStaffGrantId: null,
      }));

      return { ok: true, kind: "user" as const, user: target, staffGrant: null };
    },
    [state.profiles, state.staffAccessGrants]
  );

  const createStaffAccessGrant = useCallback(
    (input: {
      employeeName: string;
      designation: string;
      accessCode: string;
      password: string;
      permissions: StaffPermission[];
    }) => {
      if (
        !activeStaffGrant ||
        (!activeStaffGrant.isMainAdmin &&
          !activeStaffGrant.permissions.includes("manage_staff_codes"))
      ) {
        return {
          ok: false,
          error: "Only the Main Big Admin can create employee access codes.",
        };
      }

      const cleanCode = input.accessCode.trim().toUpperCase();
      const cleanPass = input.password.trim();
      if (
        !input.employeeName.trim() ||
        !input.designation.trim() ||
        cleanCode.length < 4 ||
        cleanPass.length < 4
      ) {
        return {
          ok: false,
          error:
            "Provide employee name, designation, access code (4+ chars), and password (4+ chars).",
        };
      }

      if (
        state.staffAccessGrants.some(
          (g) => g.accessCode.trim().toUpperCase() === cleanCode
        )
      ) {
        return {
          ok: false,
          error: "An employee already uses this access code. Choose another.",
        };
      }

      const timestamp = nowIso();
      const actorLabel = `${activeStaffGrant.employeeName} (${activeStaffGrant.designation})`;
      const grant: StaffAccessGrant = {
        id: uid("staff"),
        employeeName: input.employeeName.trim(),
        designation: input.designation.trim(),
        accessCode: cleanCode,
        password: cleanPass,
        assignedCitizenId: "none",
        permissions: Array.from(new Set(input.permissions)),
        isMainAdmin: false,
        isActive: true,
        createdBy: actorLabel,
        createdAt: timestamp,
      };

      setState((prev) => ({
        ...prev,
        staffAccessGrants: [...prev.staffAccessGrants, grant],
        adminAuditLogs: [
          {
            id: uid("log"),
            action: `${actorLabel} created employee login ${grant.accessCode} for ${grant.employeeName} (${grant.designation}) with [${grant.permissions.join(", ") || "no"}].`,
            actorLabel,
            timestamp,
          },
          ...prev.adminAuditLogs,
        ],
      }));

      void fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grant, actorLabel }),
      }).catch(() => {});

      return { ok: true, grant };
    },
    [activeStaffGrant, state.staffAccessGrants]
  );

  const updateStaffAccessGrant = useCallback(
    (
      grantId: string,
      patch: {
        permissions?: StaffPermission[];
        accessCode?: string;
        password?: string;
        isActive?: boolean;
      }
    ) => {
      if (
        !activeStaffGrant ||
        (!activeStaffGrant.isMainAdmin &&
          !activeStaffGrant.permissions.includes("manage_staff_codes"))
      ) {
        return {
          ok: false,
          error: "Only the Main Big Admin can modify employee access.",
        };
      }

      const target = state.staffAccessGrants.find((g) => g.id === grantId);
      if (!target) {
        return { ok: false, error: "Employee record not found." };
      }
      if (target.isMainAdmin && patch.isActive === false) {
        return {
          ok: false,
          error: "Main Big Admin root access cannot be deactivated.",
        };
      }

      const nextCode = patch.accessCode?.trim().toUpperCase();
      if (
        nextCode &&
        state.staffAccessGrants.some(
          (g) =>
            g.id !== grantId &&
            g.accessCode.trim().toUpperCase() === nextCode
        )
      ) {
        return {
          ok: false,
          error: "That access code is already assigned to another employee.",
        };
      }

      const nextPassword = patch.password?.trim();
      const nextPermissions = target.isMainAdmin
        ? target.permissions
        : patch.permissions ?? target.permissions;

      const timestamp = nowIso();
      const actorLabel = `${activeStaffGrant.employeeName} (${activeStaffGrant.designation})`;

      setState((prev) => ({
        ...prev,
        staffAccessGrants: prev.staffAccessGrants.map((g) =>
          g.id === grantId
            ? {
                ...g,
                permissions: nextPermissions,
                accessCode: nextCode ?? g.accessCode,
                password: nextPassword ?? g.password,
                isActive:
                  typeof patch.isActive === "boolean"
                    ? patch.isActive
                    : g.isActive,
              }
            : g
        ),
        activeStaffGrantId:
          patch.isActive === false && prev.activeStaffGrantId === grantId
            ? null
            : prev.activeStaffGrantId,
        activeSessionKind:
          patch.isActive === false && prev.activeStaffGrantId === grantId
            ? "logged_out"
            : prev.activeSessionKind,
        adminAuditLogs: [
          {
            id: uid("log"),
            action: `${actorLabel} updated permissions/credentials for ${target.employeeName} (${target.designation}).`,
            actorLabel,
            timestamp,
          },
          ...prev.adminAuditLogs,
        ],
      }));

      void fetch("/api/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grantId,
          permissions: nextPermissions,
          accessCode: nextCode,
          password: nextPassword,
          isActive: patch.isActive,
          actorLabel,
        }),
      }).catch(() => {});

      return { ok: true };
    },
    [activeStaffGrant, state.staffAccessGrants]
  );

  const deleteForumPostByStaff = useCallback(
    (postId: string) => {
      if (
        !activeStaffGrant ||
        (!activeStaffGrant.isMainAdmin &&
          !activeStaffGrant.permissions.includes("forum_moderation"))
      ) {
        return;
      }
      const timestamp = nowIso();
      const actorLabel = `${activeStaffGrant.employeeName} (${activeStaffGrant.designation})`;
      setState((prev) => {
        const post = prev.forumPosts.find((p) => p.id === postId);
        if (!post) return prev;
        return {
          ...prev,
          forumPosts: prev.forumPosts.filter((p) => p.id !== postId),
          forumComments: prev.forumComments.filter((c) => c.postId !== postId),
          adminAuditLogs: [
            {
              id: uid("log"),
              action: `${actorLabel} removed Legal Forum thread "${post.title}".`,
              actorLabel,
              timestamp,
            },
            ...prev.adminAuditLogs,
          ],
        };
      });
    },
    [activeStaffGrant]
  );

  const resetAllData = useCallback(() => {
    const fresh = createInitialNyayaState();
    setState(fresh);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  }, []);

  const createLegalRequest = useCallback(
    (input: {
      title: string;
      category: string;
      jurisdictionCity: string;
      courtForum: string;
      anonymisedSummary: string;
      privateFacts: string;
      urgency: RequestUrgency;
    }) => {
      const newReq: LegalRequest = {
        id: uid("req"),
        citizenId: state.activeUserId,
        title: input.title.trim(),
        category: input.category,
        jurisdictionCity: input.jurisdictionCity.trim(),
        courtForum: input.courtForum.trim() || "To be determined with counsel",
        anonymisedSummary: input.anonymisedSummary.trim(),
        privateFacts: input.privateFacts.trim(),
        urgency: input.urgency,
        status: "open",
        createdAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        requests: [newReq, ...prev.requests],
      }));
      return newReq;
    },
    [state.activeUserId]
  );

  const recordLawyerSwipe = useCallback(
    (requestId: string, decision: "interested" | "passed", coverNote?: string) => {
      const timestamp = nowIso();
      setState((prev) => {
        const req = prev.requests.find((r) => r.id === requestId);
        if (!req || req.status !== "open") return prev;

        const existingIndex = prev.interests.findIndex(
          (i) => i.requestId === requestId && i.lawyerId === prev.activeUserId
        );

        const nextInterests = [...prev.interests];
        const entry = {
          id: existingIndex >= 0 ? nextInterests[existingIndex].id : uid("int"),
          requestId,
          lawyerId: prev.activeUserId,
          decision,
          coverNote:
            coverNote?.trim() ||
            "Reviewed anonymised matter brief and available to represent upon client acceptance.",
          citizenDecision: "pending" as const,
          createdAt: timestamp,
        };

        if (existingIndex >= 0) {
          nextInterests[existingIndex] = entry;
        } else {
          nextInterests.unshift(entry);
        }

        const lawyer = prev.profiles.find((p) => p.id === prev.activeUserId);
        const nextNotifications =
          decision === "interested"
            ? [
                {
                  id: uid("notif"),
                  userId: req.citizenId,
                  caseId: null,
                  notificationType: "lawyer_interest",
                  title: `${lawyer?.fullName ?? "An advocate"} expressed interest in your request`,
                  content: `Review their profile before accepting to open a CaseLink workspace for "${req.title}".`,
                  readAt: null,
                  createdAt: timestamp,
                },
                ...prev.notifications,
              ]
            : prev.notifications;

        return {
          ...prev,
          interests: nextInterests,
          notifications: nextNotifications,
        };
      });
    },
    []
  );

  const acceptLawyerInterest = useCallback(
    (
      requestId: string,
      lawyerId: string,
      consentGranted: boolean
    ): { caseId: string | null; error?: string } => {
      if (!consentGranted) {
        return {
          caseId: null,
          error: "Explicit client consent is required before opening a CaseLink workspace.",
        };
      }

      const req = state.requests.find((r) => r.id === requestId);
      if (!req) {
        return { caseId: null, error: "Legal assistance request was not found." };
      }

      // Prevent duplicate workspaces for the same accepted connection
      const existingWorkspace = state.cases.find(
        (c) =>
          c.requestId === requestId &&
          c.citizenId === req.citizenId &&
          c.lawyerId === lawyerId &&
          c.connectionStatus !== "closed"
      );
      if (existingWorkspace) {
        return { caseId: existingWorkspace.id };
      }

      const timestamp = nowIso();
      const newCaseId = uid("case");
      const refNum = `NY/${new Date().getFullYear()}/${Math.floor(100 + Math.random() * 899)}`;
      const lawyerProfile = state.profiles.find((p) => p.id === lawyerId);

      const newCase: CaseWorkspace = {
        id: newCaseId,
        requestId: req.id,
        citizenId: req.citizenId,
        lawyerId,
        caseReference: refNum,
        title: req.title,
        category: req.category,
        courtName: req.courtForum,
        caseStatus: "Onboarding",
        connectionStatus: "onboarding",
        onboardingAcknowledgedByCitizen: true,
        onboardingAcknowledgedByLawyer: false,
        nextHearingDate: null,
        nextHearingConfirmation: null,
        nextHearingSource: null,
        closedAt: null,
        closedBy: null,
        closedReason: null,
        createdAt: timestamp,
      };

      const tlCreated: CaseTimelineEvent = {
        id: uid("tl"),
        caseId: newCaseId,
        eventType: "case_created",
        eventDescription: `CaseLink workspace (${refNum}) created upon citizen acceptance of ${lawyerProfile?.fullName ?? "advocate"} with explicit informed consent.`,
        actorId: req.citizenId,
        metadata: { requestId: req.id, caseReference: refNum },
        createdAt: timestamp,
      };

      const tlAssigned: CaseTimelineEvent = {
        id: uid("tl"),
        caseId: newCaseId,
        eventType: "lawyer_assigned",
        eventDescription: `${lawyerProfile?.fullName ?? "Advocate"} authorised as counsel. Connection is in onboarding status pending counsel acknowledgement.`,
        actorId: req.citizenId,
        metadata: { lawyerId },
        createdAt: timestamp,
      };

      setState((prev) => ({
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId ? { ...r, status: "matched" } : r
        ),
        interests: prev.interests.map((i) => {
          if (i.requestId !== requestId) return i;
          if (i.lawyerId === lawyerId) return { ...i, citizenDecision: "accepted" };
          return { ...i, citizenDecision: "declined" };
        }),
        cases: [newCase, ...prev.cases],
        participants: [
          {
            id: uid("part"),
            caseId: newCaseId,
            userId: req.citizenId,
            role: "citizen",
            accessLevel: "full",
            consentStatus: "granted",
            createdAt: timestamp,
          },
          {
            id: uid("part"),
            caseId: newCaseId,
            userId: lawyerId,
            role: "lawyer",
            accessLevel: "full",
            consentStatus: "granted",
            createdAt: timestamp,
          },
          ...prev.participants,
        ],
        timeline: [tlAssigned, tlCreated, ...prev.timeline],
        notifications: [
          {
            id: uid("notif"),
            userId: lawyerId,
            caseId: newCaseId,
            notificationType: "match_accepted",
            title: "Client accepted your CaseLink connection",
            content: `A private CaseLink workspace (${refNum}) is now open for "${req.title}". Please complete onboarding acknowledgement.`,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      return { caseId: newCaseId };
    },
    [state.requests, state.cases, state.profiles]
  );

  const declineLawyerInterest = useCallback((interestId: string) => {
    setState((prev) => ({
      ...prev,
      interests: prev.interests.map((i) =>
        i.id === interestId ? { ...i, citizenDecision: "declined" } : i
      ),
    }));
  }, []);

  const acknowledgeOnboarding = useCallback((caseId: string) => {
    const timestamp = nowIso();
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target || target.connectionStatus === "closed") return prev;

      const isCitizen = prev.activeUserId === target.citizenId;
      const isLawyer = prev.activeUserId === target.lawyerId;
      if (!isCitizen && !isLawyer) return prev;

      const nextCit = target.onboardingAcknowledgedByCitizen || isCitizen;
      const nextLaw = target.onboardingAcknowledgedByLawyer || isLawyer;
      const bothDone = nextCit && nextLaw;

      const updatedCase: CaseWorkspace = {
        ...target,
        onboardingAcknowledgedByCitizen: nextCit,
        onboardingAcknowledgedByLawyer: nextLaw,
        connectionStatus: bothDone ? "active" : "onboarding",
        caseStatus:
          bothDone && target.caseStatus === "Onboarding"
            ? "Active"
            : target.caseStatus,
      };

      const actor = prev.profiles.find((p) => p.id === prev.activeUserId);
      const timelineEntries: CaseTimelineEvent[] = [
        {
          id: uid("tl"),
          caseId,
          eventType: "onboarding_completed",
          eventDescription: bothDone
            ? `Professional engagement established — ${actor?.fullName ?? "participant"} completed onboarding acknowledgement.`
            : `${actor?.fullName ?? "Participant"} acknowledged CaseLink onboarding terms.`,
          actorId: prev.activeUserId,
          metadata: { bothDone },
          createdAt: timestamp,
        },
      ];

      return {
        ...prev,
        cases: prev.cases.map((c) => (c.id === caseId ? updatedCase : c)),
        timeline: [...timelineEntries, ...prev.timeline],
      };
    });
  }, []);

  const closeConnection = useCallback((caseId: string, reason: string) => {
    const timestamp = nowIso();
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target) return prev;
      const actor = prev.profiles.find((p) => p.id === prev.activeUserId);
      const otherUserId =
        prev.activeUserId === target.citizenId ? target.lawyerId : target.citizenId;

      return {
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                connectionStatus: "closed",
                caseStatus: "Closed",
                closedAt: timestamp,
                closedBy: prev.activeUserId,
                closedReason: reason.trim() || "Connection ended by participant.",
              }
            : c
        ),
        participants: prev.participants.map((p) =>
          p.caseId === caseId ? { ...p, accessLevel: "read_only" } : p
        ),
        requests: prev.requests.map((r) =>
          r.id === target.requestId ? { ...r, status: "closed" } : r
        ),
        timeline: [
          {
            id: uid("tl"),
            caseId,
            eventType: "connection_closed",
            eventDescription: `CaseLink connection closed by ${actor?.fullName ?? "participant"}. Records retained in read-only archive. Reason: ${reason.trim() || "Mutual closure"}.`,
            actorId: prev.activeUserId,
            metadata: { retentionPolicy: "read_only_archive" },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
        notifications: [
          {
            id: uid("notif"),
            userId: otherUserId,
            caseId,
            notificationType: "connection_closed",
            title: `CaseLink connection closed (${target.caseReference})`,
            content: `${actor?.fullName ?? "A participant"} deactivated this connection. Historical records remain archived in read-only mode.`,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      };
    });
  }, []);

  const updateCaseStatus = useCallback(
    (caseId: string, newStatus: CaseStatus, reason?: string) => {
      const timestamp = nowIso();
      setState((prev) => {
        const target = prev.cases.find((c) => c.id === caseId);
        if (!target || target.lawyerId !== prev.activeUserId || target.connectionStatus === "closed") {
          return prev;
        }
        const prevStatus = target.caseStatus;
        return {
          ...prev,
          cases: prev.cases.map((c) =>
            c.id === caseId ? { ...c, caseStatus: newStatus } : c
          ),
          timeline: [
            {
              id: uid("tl"),
              caseId,
              eventType: "case_status_changed",
              eventDescription: `Case status changed from "${prevStatus}" to "${newStatus}"${reason ? ` — ${reason}` : ""}.`,
              actorId: prev.activeUserId,
              metadata: { previousStatus: prevStatus, newStatus },
              createdAt: timestamp,
            },
            ...prev.timeline,
          ],
          notifications: [
            {
              id: uid("notif"),
              userId: target.citizenId,
              caseId,
              notificationType: "status_changed",
              title: `Case status updated to ${newStatus}`,
              content: `Adv. status update on ${target.caseReference}: ${prevStatus} → ${newStatus}.`,
              readAt: null,
              createdAt: timestamp,
            },
            ...prev.notifications,
          ],
        };
      });
    },
    []
  );

  const recordHearing = useCallback(
    (caseId: string, input: RecordHearingInput): CaseHearing | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (
        !target ||
        target.lawyerId !== state.activeUserId ||
        target.connectionStatus === "closed"
      ) {
        return null;
      }

      const timestamp = nowIso();
      const hearingId = uid("hr");
      const effectiveNextDate =
        input.hearingStatus === "scheduled"
          ? input.hearingDate
          : input.nextHearingDate?.trim() || null;

      const hearing: CaseHearing = {
        id: hearingId,
        caseId,
        courtName: input.courtName.trim(),
        caseReference: input.caseReference.trim() || target.caseReference,
        hearingDate: input.hearingDate,
        previousHearingDate: target.nextHearingDate,
        hearingStatus: input.hearingStatus,
        adjournmentReason:
          input.hearingStatus === "adjourned"
            ? input.adjournmentReason?.trim() || "Matter adjourned by the tribunal/court"
            : null,
        nextHearingDate: effectiveNextDate,
        outcome: input.outcome?.trim() || null,
        nextActionRequired: input.nextActionRequired?.trim() || null,
        dateConfirmation: input.dateConfirmation,
        dateSource: input.dateSource,
        supportingAttachmentId: input.supportingAttachmentId ?? null,
        createdBy: state.activeUserId,
        createdAt: timestamp,
      };

      const timelineEvents: CaseTimelineEvent[] = [];
      let tlType: TimelineEventType = "hearing_scheduled";
      let tlDesc = `Hearing scheduled for ${input.hearingDate} at ${input.courtName} (${input.dateConfirmation}, ${input.dateSource === "court_order_supported" ? "supported by court document" : "entered by counsel"}).`;

      if (input.hearingStatus === "adjourned") {
        tlType = "hearing_adjourned";
        tlDesc = `Hearing on ${input.hearingDate} at ${input.courtName} marked adjourned. Reason: ${hearing.adjournmentReason}.${effectiveNextDate ? ` New listing recorded for ${effectiveNextDate} (${input.dateConfirmation}).` : " Awaiting new confirmed date."}`;
      } else if (input.hearingStatus === "completed") {
        tlType = "hearing_completed";
        tlDesc = `Hearing completed on ${input.hearingDate} at ${input.courtName}. Outcome: ${hearing.outcome ?? "Recorded by counsel"}.${effectiveNextDate ? ` Next date: ${effectiveNextDate}.` : ""}`;
      }

      timelineEvents.push({
        id: uid("tl"),
        caseId,
        eventType: tlType,
        eventDescription: tlDesc,
        actorId: state.activeUserId,
        metadata: {
          hearingId,
          hearingStatus: input.hearingStatus,
          dateConfirmation: input.dateConfirmation,
          dateSource: input.dateSource,
        },
        createdAt: timestamp,
      });

      if (
        (input.hearingStatus === "adjourned" || input.hearingStatus === "completed") &&
        effectiveNextDate
      ) {
        timelineEvents.unshift({
          id: uid("tl"),
          caseId,
          eventType: "new_hearing_date_recorded",
          eventDescription: `New hearing date recorded: ${effectiveNextDate} (${input.dateConfirmation}, ${input.dateSource === "court_order_supported" ? "court document supported" : "lawyer entered"}).`,
          actorId: state.activeUserId,
          metadata: { nextHearingDate: effectiveNextDate, hearingId },
          createdAt: timestamp,
        });
      }

      const notifTitle =
        input.hearingStatus === "adjourned"
          ? `Hearing adjourned (${target.caseReference})`
          : input.hearingStatus === "completed"
          ? `Hearing outcome recorded (${target.caseReference})`
          : `New hearing date set: ${input.hearingDate}`;

      const notifContent =
        input.hearingStatus === "adjourned"
          ? `The hearing scheduled for ${input.hearingDate} was adjourned (${hearing.adjournmentReason}).${effectiveNextDate ? ` New ${input.dateConfirmation} date: ${effectiveNextDate}.` : " New date pending confirmation."}`
          : `${input.courtName}: ${input.outcome || `Listed for ${effectiveNextDate ?? input.hearingDate} (${input.dateConfirmation})`}.`;

      setState((prev) => ({
        ...prev,
        cases: prev.cases.map((c) =>
          c.id === caseId
            ? {
                ...c,
                courtName: input.courtName.trim() || c.courtName,
                caseReference: input.caseReference.trim() || c.caseReference,
                caseStatus:
                  input.hearingStatus === "adjourned"
                    ? effectiveNextDate
                      ? "Awaiting Hearing"
                      : "Adjourned"
                    : input.hearingStatus === "scheduled"
                    ? "Awaiting Hearing"
                    : c.caseStatus,
                nextHearingDate: effectiveNextDate ?? c.nextHearingDate,
                nextHearingConfirmation: effectiveNextDate
                  ? input.dateConfirmation
                  : c.nextHearingConfirmation,
                nextHearingSource: effectiveNextDate
                  ? input.dateSource
                  : c.nextHearingSource,
              }
            : c
        ),
        hearings: [hearing, ...prev.hearings],
        timeline: [...timelineEvents, ...prev.timeline],
        notifications: [
          {
            id: uid("notif"),
            userId: target.citizenId,
            caseId,
            notificationType:
              input.hearingStatus === "adjourned" ? "hearing_adjourned" : "hearing_updated",
            title: notifTitle,
            content: notifContent,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      if (dockerDbReady) {
        void fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "record_hearing",
            payload: {
              courtName: hearing.courtName,
              hearingDate: hearing.hearingDate,
              hearingStatus: hearing.hearingStatus,
              adjournmentReason: hearing.adjournmentReason,
              nextHearingDate: hearing.nextHearingDate,
              outcome: hearing.outcome,
              nextActionRequired: hearing.nextActionRequired,
              dateConfirmation: hearing.dateConfirmation,
              dateSource: hearing.dateSource,
            },
          }),
        }).catch(() => {});
      }

      return hearing;
    },
    [state.cases, state.activeUserId, dockerDbReady]
  );

  const addLawyerNote = useCallback((caseId: string, content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    setState((prev) => {
      const target = prev.cases.find((c) => c.id === caseId);
      if (!target || target.lawyerId !== prev.activeUserId) return prev;
      return {
        ...prev,
        notes: [
          {
            id: uid("note"),
            caseId,
            authorId: prev.activeUserId,
            content: trimmed,
            createdAt: nowIso(),
          },
          ...prev.notes,
        ],
      };
    });
  }, []);

  const addReminder = useCallback(
    (caseId: string, title: string, dueDate: string): CaseReminder | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (!target || target.lawyerId !== state.activeUserId) return null;
      const reminder: CaseReminder = {
        id: uid("rem"),
        caseId,
        lawyerId: state.activeUserId,
        title: title.trim(),
        dueDate,
        completed: false,
        createdAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        reminders: [reminder, ...prev.reminders],
      }));
      return reminder;
    },
    [state.cases, state.activeUserId]
  );

  const toggleReminder = useCallback((reminderId: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === reminderId ? { ...r, completed: !r.completed } : r
      ),
    }));
  }, []);

  const submitClientUpdate = useCallback(
    (
      caseId: string,
      input: {
        title: string;
        content: string;
        priority: UpdatePriority;
        attachmentId?: string | null;
      }
    ): CaseUpdate | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (!target || target.connectionStatus === "closed") return null;
      const timestamp = nowIso();
      const updateId = uid("upd");
      const update: CaseUpdate = {
        id: updateId,
        caseId,
        senderId: state.activeUserId,
        updateType: "client_submission",
        priority: input.priority,
        title: input.title.trim(),
        content: input.content.trim(),
        reviewStatus: "submitted",
        reviewedBy: null,
        reviewedAt: null,
        attachmentId: input.attachmentId ?? null,
        createdAt: timestamp,
      };

      const priorityLabel =
        input.priority.charAt(0).toUpperCase() + input.priority.slice(1);

      setState((prev) => ({
        ...prev,
        updates: [update, ...prev.updates],
        timeline: [
          {
            id: uid("tl"),
            caseId,
            eventType: "information_submitted",
            eventDescription: `Client submitted "${update.title}" (${priorityLabel} priority) via Share an Update.`,
            actorId: prev.activeUserId,
            metadata: { updateId, priority: input.priority },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
        notifications: [
          {
            id: uid("notif"),
            userId: target.lawyerId,
            caseId,
            notificationType:
              input.priority === "important" || input.priority === "urgent"
                ? "client_important_update"
                : "client_submission",
            title: `${priorityLabel} update from client (${target.caseReference})`,
            content: update.title,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      if (dockerDbReady) {
        void fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "post_update",
            payload: {
              title: update.title,
              content: update.content,
              priority: update.priority,
            },
          }),
        }).catch(() => {});
      }

      return update;
    },
    [state.cases, state.activeUserId, dockerDbReady]
  );

  const reviewClientUpdate = useCallback(
    (
      updateId: string,
      action: Extract<
        ReviewStatus,
        | "reviewed"
        | "clarification_requested"
        | "attached_to_timeline"
        | "converted_to_update"
        | "archived"
      >,
      clarificationPrompt?: string
    ) => {
      const timestamp = nowIso();
      setState((prev) => {
        const upd = prev.updates.find((u) => u.id === updateId);
        if (!upd) return prev;
        const target = prev.cases.find((c) => c.id === upd.caseId);
        if (!target || target.lawyerId !== prev.activeUserId) return prev;

        const labelMap: Record<typeof action, string> = {
          reviewed: "marked client submission as reviewed",
          clarification_requested: "requested clarification on client submission",
          attached_to_timeline: "attached client submission to the official case timeline",
          converted_to_update: "converted client submission into a formal case update",
          archived: "archived resolved client submission",
        };

        return {
          ...prev,
          updates: prev.updates.map((u) =>
            u.id === updateId
              ? {
                  ...u,
                  reviewStatus: action,
                  reviewedBy: prev.activeUserId,
                  reviewedAt: timestamp,
                  clarificationPrompt:
                    action === "clarification_requested"
                      ? clarificationPrompt?.trim() || "Please provide further detail."
                      : u.clarificationPrompt,
                }
              : u
          ),
          timeline: [
            {
              id: uid("tl"),
              caseId: upd.caseId,
              eventType: "lawyer_reviewed_information",
              eventDescription: `Counsel ${labelMap[action]}: "${upd.title}".${clarificationPrompt ? ` Note: ${clarificationPrompt}` : ""}`,
              actorId: prev.activeUserId,
              metadata: { updateId, reviewStatus: action },
              createdAt: timestamp,
            },
            ...prev.timeline,
          ],
          notifications: [
            {
              id: uid("notif"),
              userId: target.citizenId,
              caseId: upd.caseId,
              notificationType: "submission_reviewed",
              title:
                action === "clarification_requested"
                  ? "Advocate requested clarification on your update"
                  : `Advocate reviewed your update: ${upd.title}`,
              content:
                action === "clarification_requested"
                  ? clarificationPrompt?.trim() || "Please review counsel's question."
                  : `Status updated to "${action.replace(/_/g, " ")}".`,
              readAt: null,
              createdAt: timestamp,
            },
            ...prev.notifications,
          ],
        };
      });
    },
    []
  );

  const postLawyerUpdate = useCallback(
    (
      caseId: string,
      input: {
        updateType: Extract<
          UpdateType,
          "lawyer_update" | "instruction" | "document_request"
        >;
        priority: UpdatePriority;
        title: string;
        content: string;
      }
    ): CaseUpdate | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (
        !target ||
        target.lawyerId !== state.activeUserId ||
        target.connectionStatus === "closed"
      ) {
        return null;
      }

      const timestamp = nowIso();
      const updateId = uid("upd");
      const update: CaseUpdate = {
        id: updateId,
        caseId,
        senderId: state.activeUserId,
        updateType: input.updateType,
        priority: input.priority,
        title: input.title.trim(),
        content: input.content.trim(),
        reviewStatus: "converted_to_update",
        reviewedBy: state.activeUserId,
        reviewedAt: timestamp,
        createdAt: timestamp,
      };

      const tlType: TimelineEventType =
        input.updateType === "instruction"
          ? "important_instruction_issued"
          : "lawyer_reviewed_information";

      const tlPrefix =
        input.updateType === "instruction"
          ? "Counsel issued instruction"
          : input.updateType === "document_request"
          ? "Counsel requested document"
          : "Counsel posted progress update";

      setState((prev) => ({
        ...prev,
        updates: [update, ...prev.updates],
        timeline: [
          {
            id: uid("tl"),
            caseId,
            eventType: tlType,
            eventDescription: `${tlPrefix}: "${update.title}".`,
            actorId: prev.activeUserId,
            metadata: { updateId, updateType: input.updateType },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
        notifications: [
          {
            id: uid("notif"),
            userId: target.citizenId,
            caseId,
            notificationType: input.updateType,
            title:
              input.updateType === "instruction"
                ? `Important instruction: ${update.title}`
                : input.updateType === "document_request"
                ? `Document requested: ${update.title}`
                : `Case progress update: ${update.title}`,
            content: update.content,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      if (dockerDbReady) {
        void fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "post_update",
            payload: {
              title: update.title,
              content: update.content,
              priority: update.priority,
            },
          }),
        }).catch(() => {});
      }

      return update;
    },
    [state.cases, state.activeUserId, dockerDbReady]
  );

  const sendCaseMessage = useCallback(
    (
      caseId: string,
      input: {
        message: string;
        messageKind: MessageKind;
        attachmentIds?: string[];
      }
    ): CaseMessage | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (!target || target.connectionStatus === "closed") return null;

      const timestamp = nowIso();
      const msg: CaseMessage = {
        id: uid("msg"),
        caseId,
        senderId: state.activeUserId,
        messageKind: input.messageKind,
        message: input.message.trim(),
        attachmentIds: input.attachmentIds ?? [],
        createdAt: timestamp,
        readAt: null,
      };

      const recipientId =
        state.activeUserId === target.citizenId ? target.lawyerId : target.citizenId;
      const sender = state.profiles.find((p) => p.id === state.activeUserId);

      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, msg],
        notifications: [
          {
            id: uid("notif"),
            userId: recipientId,
            caseId,
            notificationType:
              input.messageKind === "official_update"
                ? "official_update_message"
                : "case_message",
            title:
              input.messageKind === "official_update"
                ? `Official case update from ${sender?.fullName ?? "Counsel"}`
                : input.messageKind === "instruction"
                ? `New instruction from ${sender?.fullName ?? "Counsel"}`
                : `New message from ${sender?.fullName ?? "Participant"}`,
            content: msg.message.slice(0, 140),
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      if (dockerDbReady) {
        void fetch(`/api/cases/${encodeURIComponent(caseId)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send_message",
            payload: {
              message: msg.message,
              messageKind: msg.messageKind,
            },
          }),
        }).catch(() => {});
      }

      return msg;
    },
    [state.cases, state.activeUserId, state.profiles, dockerDbReady]
  );

  const markCaseMessagesRead = useCallback((caseId: string) => {
    const timestamp = nowIso();
    setState((prev) => {
      const hasUnread = prev.messages.some(
        (m) => m.caseId === caseId && m.senderId !== prev.activeUserId && !m.readAt
      );
      if (!hasUnread) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) =>
          m.caseId === caseId && m.senderId !== prev.activeUserId && !m.readAt
            ? { ...m, readAt: timestamp }
            : m
        ),
      };
    });
  }, []);

  const uploadAttachment = useCallback(
    (
      caseId: string,
      input: {
        fileName: string;
        category: DocumentCategory;
        mimeType?: string;
        sizeBytes?: number;
        previewText?: string;
        dataUrl?: string;
      }
    ): CaseAttachment | null => {
      const target = state.cases.find((c) => c.id === caseId);
      if (!target || target.connectionStatus === "closed") return null;

      const timestamp = nowIso();
      const attId = uid("att");
      const attachment: CaseAttachment = {
        id: attId,
        caseId,
        uploaderId: state.activeUserId,
        filePath: `cases/${caseId}/${Date.now()}-${input.fileName}`,
        fileName: input.fileName.trim(),
        category: input.category,
        mimeType: input.mimeType ?? "application/pdf",
        sizeBytes: input.sizeBytes ?? 142000,
        previewText:
          input.previewText ??
          `NYAY CaseLink Document Record\nFile: ${input.fileName}\nCategory: ${input.category}\nCase Reference: ${target.caseReference}`,
        dataUrl: input.dataUrl,
        deletedAt: null,
        deletedBy: null,
        createdAt: timestamp,
      };

      const actor = state.profiles.find((p) => p.id === state.activeUserId);
      const recipientId =
        state.activeUserId === target.citizenId ? target.lawyerId : target.citizenId;
      const isCourtOrder = input.category === "Orders and judgments";

      setState((prev) => ({
        ...prev,
        attachments: [attachment, ...prev.attachments],
        timeline: [
          {
            id: uid("tl"),
            caseId,
            eventType: isCourtOrder ? "court_order_uploaded" : "document_uploaded",
            eventDescription: `${actor?.fullName ?? "Participant"} uploaded "${attachment.fileName}" under ${attachment.category}.`,
            actorId: prev.activeUserId,
            metadata: { attachmentId: attId, category: attachment.category },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
        notifications: [
          {
            id: uid("notif"),
            userId: recipientId,
            caseId,
            notificationType: "document_uploaded",
            title: isCourtOrder
              ? `Court order uploaded (${target.caseReference})`
              : `New document uploaded (${target.caseReference})`,
            content: `${actor?.fullName ?? "Participant"} added ${attachment.fileName} (${attachment.category}).`,
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));

      void fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: attId,
          ownerUserId: state.activeUserId,
          caseId,
          fileName: attachment.fileName,
          category: attachment.category,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
          previewText: attachment.previewText,
          dataUrl: attachment.dataUrl,
        }),
      }).catch(() => {});

      return attachment;
    },
    [state.cases, state.activeUserId, state.profiles]
  );

  const renameAttachment = useCallback((attachmentId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const timestamp = nowIso();
    setState((prev) => {
      const att = prev.attachments.find((a) => a.id === attachmentId);
      if (!att) return prev;
      const actor = prev.profiles.find((p) => p.id === prev.activeUserId);
      return {
        ...prev,
        attachments: prev.attachments.map((a) =>
          a.id === attachmentId ? { ...a, fileName: trimmed } : a
        ),
        timeline: [
          {
            id: uid("tl"),
            caseId: att.caseId,
            eventType: "document_renamed",
            eventDescription: `${actor?.fullName ?? "Participant"} renamed "${att.fileName}" to "${trimmed}".`,
            actorId: prev.activeUserId,
            metadata: { attachmentId, oldName: att.fileName, newName: trimmed },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
      };
    });
  }, []);

  const recategoriseAttachment = useCallback(
    (attachmentId: string, category: DocumentCategory) => {
      setState((prev) => ({
        ...prev,
        attachments: prev.attachments.map((a) =>
          a.id === attachmentId ? { ...a, category } : a
        ),
      }));
    },
    []
  );

  const softDeleteAttachment = useCallback(
    (attachmentId: string, reason: string): { ok: boolean; error?: string } => {
      const att = state.attachments.find((a) => a.id === attachmentId);
      if (!att) return { ok: false, error: "Document not found." };

      // Retention safeguard: Orders & judgments or hearing-linked evidence cannot be erased
      const isLinkedToHearing = state.hearings.some(
        (h) => h.supportingAttachmentId === attachmentId
      );
      if (att.category === "Orders and judgments" || isLinkedToHearing) {
        return {
          ok: false,
          error:
            "Retention safeguard: Official court orders and hearing-linked records are preserved for audit integrity and cannot be removed.",
        };
      }

      const timestamp = nowIso();
      const actor = state.profiles.find((p) => p.id === state.activeUserId);
      setState((prev) => ({
        ...prev,
        attachments: prev.attachments.map((a) =>
          a.id === attachmentId
            ? { ...a, deletedAt: timestamp, deletedBy: prev.activeUserId }
            : a
        ),
        timeline: [
          {
            id: uid("tl"),
            caseId: att.caseId,
            eventType: "document_deleted",
            eventDescription: `${actor?.fullName ?? "Participant"} archived/removed "${att.fileName}" from active repository. Reason: ${reason || "Superseded draft"}.`,
            actorId: prev.activeUserId,
            metadata: { attachmentId, retentionAudit: true },
            createdAt: timestamp,
          },
          ...prev.timeline,
        ],
      }));

      return { ok: true };
    },
    [state.attachments, state.hearings, state.profiles, state.activeUserId]
  );

  const appendTimelineCorrection = useCallback(
    (caseId: string, targetEventId: string, correctionNote: string) => {
      const trimmed = correctionNote.trim();
      if (!trimmed) return;
      const timestamp = nowIso();
      setState((prev) => {
        const actor = prev.profiles.find((p) => p.id === prev.activeUserId);
        return {
          ...prev,
          timeline: [
            {
              id: uid("tl"),
              caseId,
              eventType: "correction",
              eventDescription: `Correction entry by ${actor?.fullName ?? "participant"} (referencing event ${targetEventId}): ${trimmed}`,
              actorId: prev.activeUserId,
              metadata: { correctedEventId: targetEventId },
              createdAt: timestamp,
            },
            ...prev.timeline,
          ],
        };
      });
    },
    []
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    const timestamp = nowIso();
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId && !n.readAt ? { ...n, readAt: timestamp } : n
      ),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    const timestamp = nowIso();
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === prev.activeUserId && !n.readAt ? { ...n, readAt: timestamp } : n
      ),
    }));
  }, []);

  const createForumPost = useCallback(
    (input: {
      title: string;
      category: string;
      jurisdictionCity: string;
      body: string;
      isAnonymous: boolean;
      flair?: string;
      isNsfw?: boolean;
    }): ForumPost => {
      const post: ForumPost = {
        id: uid("fp"),
        authorId: state.activeUserId,
        isAnonymous: input.isAnonymous,
        title: input.title.trim(),
        category: input.category,
        jurisdictionCity: input.jurisdictionCity.trim() || "India",
        flair: input.flair?.trim() || undefined,
        isNsfw: Boolean(input.isNsfw),
        body: input.body.trim(),
        helpfulVoterIds: [],
        createdAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        forumPosts: [post, ...prev.forumPosts],
      }));
      return post;
    },
    [state.activeUserId]
  );

  const updateForumPost = useCallback(
    (
      postId: string,
      patch: {
        title?: string;
        category?: string;
        jurisdictionCity?: string;
        body?: string;
        isAnonymous?: boolean;
        flair?: string;
        isNsfw?: boolean;
        isResolved?: boolean;
        isLocked?: boolean;
      }
    ) => {
      const target = state.forumPosts.find((p) => p.id === postId);
      if (!target) return { ok: false, error: "Post not found." };
      if (isAdminSession || target.authorId !== state.activeUserId) {
        return {
          ok: false,
          error: "Only the original poster (OP) can manage this post.",
        };
      }
      const editedAt = nowIso();
      setState((prev) => ({
        ...prev,
        forumPosts: prev.forumPosts.map((p) =>
          p.id === postId
            ? {
                ...p,
                title: patch.title !== undefined ? patch.title.trim() || p.title : p.title,
                category: patch.category ?? p.category,
                jurisdictionCity:
                  patch.jurisdictionCity !== undefined
                    ? patch.jurisdictionCity.trim() || p.jurisdictionCity
                    : p.jurisdictionCity,
                body: patch.body !== undefined ? patch.body.trim() || p.body : p.body,
                isAnonymous:
                  typeof patch.isAnonymous === "boolean"
                    ? patch.isAnonymous
                    : p.isAnonymous,
                flair:
                  patch.flair !== undefined
                    ? patch.flair.trim() || undefined
                    : p.flair,
                isNsfw:
                  typeof patch.isNsfw === "boolean" ? patch.isNsfw : p.isNsfw,
                isResolved:
                  typeof patch.isResolved === "boolean"
                    ? patch.isResolved
                    : p.isResolved,
                isLocked:
                  typeof patch.isLocked === "boolean"
                    ? patch.isLocked
                    : p.isLocked,
                editedAt,
              }
            : p
        ),
        forumComments:
          typeof patch.isAnonymous === "boolean"
            ? prev.forumComments.map((c) =>
                c.postId === postId && c.authorId === target.authorId
                  ? { ...c, isAnonymousOp: patch.isAnonymous! }
                  : c
              )
            : prev.forumComments,
      }));
      return { ok: true };
    },
    [state.forumPosts, state.activeUserId, isAdminSession]
  );

  const deleteForumPost = useCallback(
    (postId: string) => {
      const target = state.forumPosts.find((p) => p.id === postId);
      if (!target) return { ok: false, error: "Post not found." };
      if (isAdminSession || target.authorId !== state.activeUserId) {
        return {
          ok: false,
          error: "Only the original poster (OP) can delete this post.",
        };
      }
      setState((prev) => ({
        ...prev,
        forumPosts: prev.forumPosts.filter((p) => p.id !== postId),
        forumComments: prev.forumComments.filter((c) => c.postId !== postId),
      }));
      return { ok: true };
    },
    [state.forumPosts, state.activeUserId, isAdminSession]
  );

  const toggleForumPostHelpful = useCallback((postId: string) => {
    setState((prev) => ({
      ...prev,
      forumPosts: prev.forumPosts.map((p) => {
        if (p.id !== postId) return p;
        const voted = p.helpfulVoterIds.includes(prev.activeUserId);
        return {
          ...p,
          helpfulVoterIds: voted
            ? p.helpfulVoterIds.filter((id) => id !== prev.activeUserId)
            : [...p.helpfulVoterIds, prev.activeUserId],
        };
      }),
    }));
  }, []);

  const addForumComment = useCallback(
    (
      postId: string,
      body: string,
      parentCommentId: string | null = null
    ): ForumComment | null => {
      const trimmed = body.trim();
      const post = state.forumPosts.find((p) => p.id === postId);
      if (!trimmed || !post) return null;

      const isOp = post.authorId === state.activeUserId;
      const comment: ForumComment = {
        id: uid("fc"),
        postId,
        parentCommentId,
        authorId: state.activeUserId,
        isAnonymousOp: isOp && post.isAnonymous,
        body: trimmed,
        helpfulVoterIds: [],
        createdAt: nowIso(),
      };

      const timestamp = nowIso();
      const commenter = state.profiles.find((p) => p.id === state.activeUserId);
      const notifyUserId =
        post.authorId !== state.activeUserId ? post.authorId : null;

      setState((prev) => ({
        ...prev,
        forumComments: [...prev.forumComments, comment],
        notifications: notifyUserId
          ? [
              {
                id: uid("notif"),
                userId: notifyUserId,
                caseId: null,
                notificationType: "forum_comment",
                title: `${commenter?.fullName ?? "An advocate"} commented on your forum post`,
                content: trimmed.slice(0, 120),
                readAt: null,
                createdAt: timestamp,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));

      return comment;
    },
    [state.forumPosts, state.activeUserId, state.profiles]
  );

  const deleteForumComment = useCallback(
    (commentId: string) => {
      setState((prev) => {
        const target = prev.forumComments.find((c) => c.id === commentId);
        if (!target) return prev;
        const post = prev.forumPosts.find((p) => p.id === target.postId);
        const canRemove =
          target.authorId === prev.activeUserId ||
          post?.authorId === prev.activeUserId;
        if (!canRemove) return prev;
        return {
          ...prev,
          forumComments: prev.forumComments.filter(
            (c) => c.id !== commentId && c.parentCommentId !== commentId
          ),
        };
      });
    },
    []
  );

  const toggleForumCommentHelpful = useCallback((commentId: string) => {
    setState((prev) => ({
      ...prev,
      forumComments: prev.forumComments.map((c) => {
        if (c.id !== commentId) return c;
        const voted = c.helpfulVoterIds.includes(prev.activeUserId);
        return {
          ...c,
          helpfulVoterIds: voted
            ? c.helpfulVoterIds.filter((id) => id !== prev.activeUserId)
            : [...c.helpfulVoterIds, prev.activeUserId],
        };
      }),
    }));
  }, []);

  const sendForumDirectMessage = useCallback(
    (input: {
      recipientId: string;
      message: string;
      postId?: string | null;
      maskAsAnonymous?: boolean;
    }): ForumDirectMessage | null => {
      const trimmed = input.message.trim();
      if (!trimmed || input.recipientId === state.activeUserId) return null;
      const timestamp = nowIso();
      const dm: ForumDirectMessage = {
        id: uid("fdm"),
        postId: input.postId ?? null,
        senderId: state.activeUserId,
        recipientId: input.recipientId,
        senderMaskedAsAnonymous: Boolean(input.maskAsAnonymous),
        message: trimmed,
        readAt: null,
        createdAt: timestamp,
      };
      const sender = state.profiles.find((p) => p.id === state.activeUserId);
      const senderLabel = input.maskAsAnonymous
        ? "Anonymous OP"
        : sender?.fullName ?? "NYAY user";

      setState((prev) => ({
        ...prev,
        forumDms: [...prev.forumDms, dm],
        notifications: [
          {
            id: uid("notif"),
            userId: input.recipientId,
            caseId: null,
            notificationType: "forum_dm",
            title: `Direct message from ${senderLabel}`,
            content: trimmed.slice(0, 120),
            readAt: null,
            createdAt: timestamp,
          },
          ...prev.notifications,
        ],
      }));
      return dm;
    },
    [state.activeUserId, state.profiles]
  );

  const markForumDmRead = useCallback((otherUserId: string) => {
    const timestamp = nowIso();
    setState((prev) => {
      const hasUnread = prev.forumDms.some(
        (d) =>
          d.senderId === otherUserId &&
          d.recipientId === prev.activeUserId &&
          !d.readAt
      );
      if (!hasUnread) return prev;
      return {
        ...prev,
        forumDms: prev.forumDms.map((d) =>
          d.senderId === otherUserId &&
          d.recipientId === prev.activeUserId &&
          !d.readAt
            ? { ...d, readAt: timestamp }
            : d
        ),
      };
    });
  }, []);

  const updateAadhaarProfile = useCallback(
    (input: {
      aadhaarMatchedName: string;
      aadhaarLast4: string;
      city?: string;
      password?: string;
    }) => {
      const cleanName = input.aadhaarMatchedName.trim();
      const cleanLast4 = input.aadhaarLast4.replace(/\D/g, "").slice(-4);
      if (!cleanName || cleanLast4.length !== 4) return;

      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => {
          if (p.id !== prev.activeUserId) return p;
          return {
            ...p,
            fullName:
              p.role === "lawyer"
                ? cleanName.startsWith("Adv.")
                  ? cleanName
                  : `Adv. ${cleanName}`
                : cleanName,
            aadhaarMatchedName: cleanName.replace(/^Adv\.\s*/i, ""),
            aadhaarLast4: cleanLast4,
            aadhaarVerified: true,
            city: input.city?.trim() || p.city,
            password: input.password?.trim() ? input.password.trim() : p.password,
          };
        }),
      }));
    },
    []
  );

  const createAccountWithVerification = useCallback(
    (input: {
      role: UserRole;
      aadhaarMatchedName: string;
      aadhaarLast4: string;
      city: string;
      password: string;
      aadhaarDocument: VerificationDocumentUpload;
      stateBarCouncil?: string;
      barCouncilId?: string;
      enrollmentDate?: string;
      practiceAreas?: string[];
      yearsExperience?: number;
      bio?: string;
      barCertificateDocument?: VerificationDocumentUpload;
    }): { profile: UserProfile; submission: VerificationSubmission } => {
      const cleanName = input.aadhaarMatchedName.replace(/^Adv\.\s*/i, "").trim();
      const cleanLast4 = input.aadhaarLast4.replace(/\D/g, "").slice(-4);
      const userId = uid(input.role === "lawyer" ? "lawyer" : "member");
      const timestamp = nowIso();

      const profile: UserProfile = {
        id: userId,
        fullName: input.role === "lawyer" ? `Adv. ${cleanName}` : cleanName,
        aadhaarMatchedName: cleanName,
        aadhaarLast4: cleanLast4,
        password: input.password.trim(),
        aadhaarVerified: false,
        verificationStatus: "pending",
        role: input.role,
        city: input.city.trim(),
        stateBarCouncil: input.stateBarCouncil?.trim(),
        barCouncilId: input.barCouncilId?.trim(),
        enrollmentDate: input.enrollmentDate,
        enrollmentYear: input.enrollmentDate
          ? Number(input.enrollmentDate.slice(0, 4))
          : undefined,
        practiceAreas: input.practiceAreas,
        yearsExperience: input.yearsExperience,
        bio: input.bio?.trim(),
        verified: false,
      };

      const submission: VerificationSubmission = {
        id: uid("ver"),
        userId,
        role: input.role,
        enteredAadhaarName: cleanName,
        enteredAadhaarLast4: cleanLast4,
        city: input.city.trim(),
        stateBarCouncil: input.stateBarCouncil?.trim(),
        barCouncilId: input.barCouncilId?.trim(),
        enrollmentDate: input.enrollmentDate,
        practiceAreas: input.practiceAreas,
        aadhaarDocument: input.aadhaarDocument,
        barCertificateDocument: input.barCertificateDocument,
        status: "pending",
        submittedAt: timestamp,
      };

      setState((prev) => ({
        ...prev,
        activeSessionKind: "user",
        activeUserId: userId,
        signedInUserIds: [...prev.signedInUserIds, userId],
        activeStaffGrantId: null,
        profiles: [...prev.profiles, profile],
        verificationSubmissions: [submission, ...prev.verificationSubmissions],
        adminAuditLogs: [
          {
            id: uid("log"),
            action: `${
              input.role === "lawyer" ? "Advocate" : "Citizen"
            } account application submitted by ${cleanName} (Aadhaar XXXX ${cleanLast4}) — awaiting verification inspection.`,
            timestamp,
          },
          ...prev.adminAuditLogs,
        ],
      }));

      void fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, submission }),
      }).catch(() => {});

      return { profile, submission };
    },
    []
  );

  const reviewVerificationSubmission = useCallback(
    (
      submissionId: string,
      decision: "approved" | "rejected",
      adminNote?: string
    ) => {
      if (
        !activeStaffGrant ||
        (!activeStaffGrant.isMainAdmin &&
          !activeStaffGrant.permissions.includes("aadhaar_bar_inspection"))
      ) {
        return;
      }
      const actorLabel = `${activeStaffGrant.employeeName} (${activeStaffGrant.designation})`;
      const timestamp = nowIso();
      setState((prev) => {
        const sub = prev.verificationSubmissions.find(
          (s) => s.id === submissionId
        );
        if (!sub) return prev;

        const approved = decision === "approved";
        const noteText =
          adminNote?.trim() ||
          (approved
            ? "Entered details verified against uploaded Aadhaar card" +
              (sub.role === "lawyer" ? " and Bar Council certificate." : ".")
            : "Uploaded documents did not match entered details.");

        const existingProfile = prev.profiles.find((p) => p.id === sub.userId);
        const updatedProfiles = existingProfile
          ? prev.profiles.map((p) =>
              p.id === sub.userId
                ? {
                    ...p,
                    verified: approved,
                    aadhaarVerified: approved,
                    verificationStatus: decision,
                    verificationRejectionReason: approved ? undefined : noteText,
                  }
                : p
            )
          : approved
          ? [
              ...prev.profiles,
              {
                id: sub.userId,
                fullName:
                  sub.role === "lawyer"
                    ? `Adv. ${sub.enteredAadhaarName}`
                    : sub.enteredAadhaarName,
                aadhaarMatchedName: sub.enteredAadhaarName,
                aadhaarLast4: sub.enteredAadhaarLast4,
                aadhaarVerified: true,
                verificationStatus: "approved" as const,
                role: sub.role,
                city: sub.city,
                stateBarCouncil: sub.stateBarCouncil,
                barCouncilId: sub.barCouncilId,
                enrollmentDate: sub.enrollmentDate,
                enrollmentYear: sub.enrollmentDate
                  ? Number(sub.enrollmentDate.slice(0, 4))
                  : undefined,
                practiceAreas: sub.practiceAreas,
                verified: true,
              },
            ]
          : prev.profiles;

        return {
          ...prev,
          profiles: updatedProfiles,
          verificationSubmissions: prev.verificationSubmissions.map((s) =>
            s.id === submissionId
              ? {
                  ...s,
                  status: decision,
                  adminNote: noteText,
                  reviewedAt: timestamp,
                }
              : s
          ),
          notifications: [
            {
              id: uid("notif"),
              userId: sub.userId,
              caseId: null,
              notificationType: "verification_decision",
              title: approved
                ? "Account verified by NYAY Admin"
                : "Account verification requires attention",
              content: noteText,
              readAt: null,
              createdAt: timestamp,
            },
            ...prev.notifications,
          ],
          adminAuditLogs: [
            {
              id: uid("log"),
              action: `${actorLabel} ${decision} ${
                sub.role === "lawyer" ? "Advocate" : "Member"
              } verification for ${sub.enteredAadhaarName} (Aadhaar XXXX ${
                sub.enteredAadhaarLast4
              }${sub.barCouncilId ? ` · Bar ${sub.barCouncilId}` : ""}). Note: ${noteText}`,
              actorLabel,
              timestamp,
            },
            ...prev.adminAuditLogs,
          ],
        };
      });

      void fetch("/api/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, decision, adminNote }),
      }).catch(() => {});
    },
    [activeStaffGrant]
  );

  const value: NyayaContextValue = {
    state,
    hydrated,
    supabaseReady: isSupabaseConfigured,
    dockerDbReady,
    isAuthenticated,
    isAdminSession,
    emailAndPhoneVerified: Boolean(
      activeUser.emailVerified && activeUser.phoneVerified
    ),
    activeUser,
    refreshServerState,
    syncCaseFromServer,
    signedInAccounts,
    activeStaffGrant,
    hasStaffPermission,
    unreadNotificationsCount,
    myNotifications,
    switchActiveUser,
    switchRandomLawyerFromCitizen,
    signOut,
    loginAccount,
    createStaffAccessGrant,
    updateStaffAccessGrant,
    deleteForumPostByStaff,
    resetAllData,
    getProfile,
    canAccessCase,
    isCaseLawyer,
    isCaseCitizen,
    createLegalRequest,
    recordLawyerSwipe,
    acceptLawyerInterest,
    declineLawyerInterest,
    acknowledgeOnboarding,
    closeConnection,
    updateCaseStatus,
    recordHearing,
    addLawyerNote,
    addReminder,
    toggleReminder,
    submitClientUpdate,
    reviewClientUpdate,
    postLawyerUpdate,
    sendCaseMessage,
    markCaseMessagesRead,
    uploadAttachment,
    renameAttachment,
    recategoriseAttachment,
    softDeleteAttachment,
    appendTimelineCorrection,
    markNotificationRead,
    markAllNotificationsRead,
    createForumPost,
    updateForumPost,
    deleteForumPost,
    toggleForumPostHelpful,
    addForumComment,
    deleteForumComment,
    toggleForumCommentHelpful,
    sendForumDirectMessage,
    markForumDmRead,
    updateAadhaarProfile,
    createAccountWithVerification,
    reviewVerificationSubmission,
  };

  return <NyayaContext.Provider value={value}>{children}</NyayaContext.Provider>;
}

export function useNyaya() {
  const ctx = useContext(NyayaContext);
  if (!ctx) {
    throw new Error("useNyaya must be used inside NyayaProvider");
  }
  return ctx;
}
