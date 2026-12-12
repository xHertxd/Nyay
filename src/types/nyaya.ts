export type UserRole = "citizen" | "lawyer";

export type VerificationStatus = "pending" | "approved" | "rejected";

export interface VerificationDocumentUpload {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewText?: string;
  dataUrl?: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  aadhaarMatchedName: string;
  aadhaarLast4: string;
  aadhaarVerified: boolean;
  verificationStatus?: VerificationStatus;
  verificationRejectionReason?: string;
  role: UserRole;
  city: string;
  stateBarCouncil?: string;
  barCouncilId?: string;
  enrollmentYear?: number;
  enrollmentDate?: string;
  practiceAreas?: string[];
  yearsExperience?: number;
  bio?: string;
  verified: boolean;
}

export type RequestUrgency = "standard" | "time_sensitive";
export type RequestStatus = "open" | "matched" | "closed";

export interface LegalRequest {
  id: string;
  citizenId: string;
  title: string;
  category: string;
  jurisdictionCity: string;
  courtForum: string;
  anonymisedSummary: string;
  privateFacts: string; // Redacted from lawyers until CaseLink acceptance
  urgency: RequestUrgency;
  status: RequestStatus;
  createdAt: string;
}

export type InterestDecision = "interested" | "passed";
export type CitizenInterestDecision = "pending" | "accepted" | "declined";

export interface LawyerInterest {
  id: string;
  requestId: string;
  lawyerId: string;
  decision: InterestDecision;
  coverNote: string;
  citizenDecision: CitizenInterestDecision;
  createdAt: string;
}

export type CaseStatus =
  | "Onboarding"
  | "Active"
  | "Awaiting Hearing"
  | "Adjourned"
  | "Evidence & Filings"
  | "Reserved for Order"
  | "Resolved"
  | "Closed";

export type ConnectionStatus = "onboarding" | "active" | "closed";
export type DateConfirmation = "tentative" | "confirmed";
export type DateSource = "lawyer_entered" | "court_order_supported";

export interface CaseWorkspace {
  id: string;
  requestId: string;
  citizenId: string;
  lawyerId: string;
  caseReference: string;
  title: string;
  category: string;
  courtName: string;
  caseStatus: CaseStatus;
  connectionStatus: ConnectionStatus;
  onboardingAcknowledgedByCitizen: boolean;
  onboardingAcknowledgedByLawyer: boolean;
  nextHearingDate: string | null;
  nextHearingConfirmation: DateConfirmation | null;
  nextHearingSource: DateSource | null;
  closedAt: string | null;
  closedBy: string | null;
  closedReason: string | null;
  isDemoSimulated?: boolean;
  createdAt: string;
}

export type AccessLevel = "full" | "read_only" | "revoked";
export type ConsentStatus = "pending" | "granted" | "withdrawn";

export interface CaseParticipant {
  id: string;
  caseId: string;
  userId: string;
  role: UserRole;
  accessLevel: AccessLevel;
  consentStatus: ConsentStatus;
  createdAt: string;
}

export type HearingStatus = "scheduled" | "completed" | "adjourned";

export interface CaseHearing {
  id: string;
  caseId: string;
  courtName: string;
  caseReference: string;
  hearingDate: string;
  previousHearingDate: string | null;
  hearingStatus: HearingStatus;
  adjournmentReason: string | null;
  nextHearingDate: string | null;
  outcome: string | null;
  nextActionRequired: string | null;
  dateConfirmation: DateConfirmation;
  dateSource: DateSource;
  supportingAttachmentId: string | null;
  createdBy: string;
  createdAt: string;
}

export type UpdateType =
  | "client_submission"
  | "lawyer_update"
  | "instruction"
  | "document_request"
  | "clarification_request";

export type UpdatePriority = "routine" | "important" | "urgent";

export type ReviewStatus =
  | "submitted"
  | "reviewed"
  | "clarification_requested"
  | "attached_to_timeline"
  | "converted_to_update"
  | "archived";

export interface CaseUpdate {
  id: string;
  caseId: string;
  senderId: string;
  updateType: UpdateType;
  priority: UpdatePriority;
  title: string;
  content: string;
  reviewStatus: ReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  clarificationPrompt?: string | null;
  attachmentId?: string | null;
  createdAt: string;
}

export type MessageKind =
  | "ordinary"
  | "official_update"
  | "instruction"
  | "document_response";

export interface CaseMessage {
  id: string;
  caseId: string;
  senderId: string;
  messageKind: MessageKind;
  message: string;
  attachmentIds: string[];
  createdAt: string;
  readAt: string | null;
}

export const DOCUMENT_CATEGORIES = [
  "Court documents",
  "Orders and judgments",
  "Evidence",
  "Invoices and receipts",
  "Correspondence",
  "Client submissions",
  "Lawyer uploads",
  "Other documents",
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface CaseAttachment {
  id: string;
  caseId: string;
  uploaderId: string;
  filePath: string;
  fileName: string;
  category: DocumentCategory;
  mimeType: string;
  sizeBytes: number;
  previewText?: string;
  dataUrl?: string;
  deletedAt: string | null;
  deletedBy: string | null;
  createdAt: string;
}

export type TimelineEventType =
  | "case_created"
  | "lawyer_assigned"
  | "onboarding_completed"
  | "document_uploaded"
  | "document_renamed"
  | "document_deleted"
  | "information_submitted"
  | "lawyer_reviewed_information"
  | "hearing_scheduled"
  | "hearing_completed"
  | "hearing_adjourned"
  | "new_hearing_date_recorded"
  | "court_order_uploaded"
  | "case_status_changed"
  | "important_instruction_issued"
  | "connection_closed"
  | "correction";

export interface CaseTimelineEvent {
  id: string;
  caseId: string;
  eventType: TimelineEventType;
  eventDescription: string;
  actorId: string;
  metadata: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface CaseNotification {
  id: string;
  userId: string;
  caseId: string | null;
  notificationType: string;
  title: string;
  content: string;
  readAt: string | null;
  createdAt: string;
}

export interface CaseNote {
  id: string;
  caseId: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface CaseReminder {
  id: string;
  caseId: string;
  lawyerId: string;
  title: string;
  dueDate: string;
  completed: boolean;
  createdAt: string;
}

export interface ForumPost {
  id: string;
  authorId: string;
  isAnonymous: boolean;
  title: string;
  category: string;
  jurisdictionCity: string;
  body: string;
  helpfulVoterIds: string[];
  createdAt: string;
}

export interface ForumComment {
  id: string;
  postId: string;
  parentCommentId: string | null;
  authorId: string;
  isAnonymousOp: boolean;
  body: string;
  helpfulVoterIds: string[];
  createdAt: string;
}

export interface ForumDirectMessage {
  id: string;
  postId: string | null;
  senderId: string;
  recipientId: string;
  senderMaskedAsAnonymous: boolean;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface VerificationSubmission {
  id: string;
  userId: string;
  role: UserRole;
  enteredAadhaarName: string;
  enteredAadhaarLast4: string;
  city: string;
  stateBarCouncil?: string;
  barCouncilId?: string;
  enrollmentDate?: string;
  practiceAreas?: string[];
  aadhaarDocument: VerificationDocumentUpload;
  barCertificateDocument?: VerificationDocumentUpload;
  status: VerificationStatus;
  adminNote?: string;
  reviewedAt?: string;
  submittedAt: string;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  actorLabel?: string;
  timestamp: string;
}

export type StaffPermission =
  | "aadhaar_bar_inspection"
  | "user_directory"
  | "audit_logs"
  | "forum_moderation"
  | "case_oversight"
  | "manage_staff_codes";

export interface StaffAccessGrant {
  id: string;
  employeeName: string;
  designation: string;
  accessCode: string;
  assignedCitizenId: string; // Citizen profile ID or "any"
  permissions: StaffPermission[];
  isMainAdmin: boolean;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
}

export interface NyayaState {
  activeUserId: string;
  activeStaffGrantId: string | null;
  staffAccessGrants: StaffAccessGrant[];
  profiles: UserProfile[];
  requests: LegalRequest[];
  interests: LawyerInterest[];
  cases: CaseWorkspace[];
  participants: CaseParticipant[];
  hearings: CaseHearing[];
  updates: CaseUpdate[];
  messages: CaseMessage[];
  attachments: CaseAttachment[];
  timeline: CaseTimelineEvent[];
  notifications: CaseNotification[];
  notes: CaseNote[];
  reminders: CaseReminder[];
  forumPosts: ForumPost[];
  forumComments: ForumComment[];
  forumDms: ForumDirectMessage[];
  verificationSubmissions: VerificationSubmission[];
  adminAuditLogs: AdminAuditEntry[];
  demoStepIndex: number;
  demoCaseId: string | null;
}
