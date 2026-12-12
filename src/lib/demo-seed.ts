import type { NyayaState } from "@/types/nyaya";

/**
 * Clean initial platform state.
 * Contains zero fabricated citizen or advocate profiles, zero fake cases, and zero simulated data.
 * All client & advocate records are created strictly through verified registration.
 */
export function createInitialNyayaState(): NyayaState {
  return {
    activeSessionKind: "logged_out",
    activeUserId: "__logged_out__",
    signedInUserIds: [],
    activeStaffGrantId: null,
    staffAccessGrants: [
      {
        id: "staff-main-admin",
        employeeName: "Hemang Luthra",
        designation: "Main Big Admin",
        accessCode: "NYAY-MAIN-2026",
        password: "NyayRoot@2026",
        assignedCitizenId: "none",
        permissions: [
          "aadhaar_bar_inspection",
          "user_directory",
          "audit_logs",
          "forum_moderation",
          "case_oversight",
          "manage_staff_codes",
        ],
        isMainAdmin: true,
        isActive: true,
        createdBy: "System Root",
        createdAt: new Date().toISOString(),
      },
    ],
    profiles: [],
    requests: [],
    interests: [],
    cases: [],
    participants: [],
    hearings: [],
    updates: [],
    messages: [],
    attachments: [],
    timeline: [],
    notifications: [],
    notes: [],
    reminders: [],
    forumPosts: [],
    forumComments: [],
    forumDms: [],
    verificationSubmissions: [],
    adminAuditLogs: [],
  };
}
