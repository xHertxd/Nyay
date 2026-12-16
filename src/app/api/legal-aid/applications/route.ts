import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export type AidApplicationStatus =
  | "submitted"
  | "under_review"
  | "organisation_contacted"
  | "advocate_assigned"
  | "appointment_scheduled"
  | "assistance_received";

const ALLOWED_STATUSES: AidApplicationStatus[] = [
  "submitted",
  "under_review",
  "organisation_contacted",
  "advocate_assigned",
  "appointment_scheduled",
  "assistance_received",
];

const STATUS_LABELS: Record<AidApplicationStatus, string> = {
  submitted: "Assistance application submitted",
  under_review: "Application under review",
  organisation_contacted: "Organisation contacted",
  advocate_assigned: "Advocate assigned",
  appointment_scheduled: "Appointment scheduled",
  assistance_received: "Assistance received",
};

interface StatusHistoryEntry {
  status: AidApplicationStatus;
  label: string;
  note: string;
  actorName: string;
  timestamp: string;
}

export async function GET() {
  const { pool, session, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  const isAdmin = session?.kind === "admin";
  if (!user && !isAdmin) {
    return NextResponse.json(
      { ok: false, error: "Sign in to view or submit legal aid applications." },
      { status: 401 }
    );
  }

  const appsRes = isAdmin
    ? await pool.query(
        `select * from legal_aid_applications order by created_at desc`
      )
    : await pool.query(
        `select * from legal_aid_applications where user_id = $1 order by created_at desc`,
        [user!.id]
      );

  const notifsRes = user
    ? await pool.query(
        `select id, title, content, read_at, created_at
         from notifications
         where user_id = $1 and notification_type like 'legal_aid_%'
         order by created_at desc
         limit 10`,
        [user.id]
      )
    : { rows: [] };

  return NextResponse.json({
    ok: true,
    isAdmin,
    applications: appsRes.rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      referenceCode: r.reference_code,
      applicantName: r.applicant_name,
      stateUt: r.state_ut,
      district: r.district,
      issueCategory: r.issue_category,
      issueSummary: r.issue_summary,
      householdIncomeRange: r.household_income_range,
      eligibilityCategories: r.eligibility_categories ?? [],
      targetOrganisation: r.target_organisation,
      preferredLanguage: r.preferred_language,
      consentGranted: Boolean(r.consent_granted),
      consentTimestamp: r.consent_timestamp
        ? new Date(r.consent_timestamp).toISOString()
        : null,
      status: r.status as AidApplicationStatus,
      statusLabel:
        STATUS_LABELS[r.status as AidApplicationStatus] ?? r.status,
      assignedAdvocateName: r.assigned_advocate_name ?? "",
      appointmentAt: r.appointment_at
        ? new Date(r.appointment_at).toISOString()
        : null,
      statusHistory: Array.isArray(r.status_history) ? r.status_history : [],
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    })),
    notifications: notifsRes.rows.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      readAt: n.read_at ? new Date(n.read_at).toISOString() : null,
      createdAt: new Date(n.created_at).toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Sign in to submit and track a legal aid application." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      stateUt?: string;
      district?: string;
      issueCategory?: string;
      issueSummary?: string;
      householdIncomeRange?: string;
      eligibilityCategories?: string[];
      targetOrganisation?: string;
      preferredLanguage?: string;
      consentGranted?: boolean;
    };

    if (body.consentGranted !== true) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Explicit consent is required before saving or sharing your legal aid request details.",
        },
        { status: 400 }
      );
    }

    const stateUt = (body.stateUt ?? "").trim();
    const district = (body.district ?? "").trim();
    const issueCategory = (body.issueCategory ?? "").trim() || "General Legal Aid";
    const issueSummary = (body.issueSummary ?? "").trim();
    const targetOrganisation =
      (body.targetOrganisation ?? "").trim() ||
      "District Legal Services Authority (DLSA) / NALSA";
    const preferredLanguage = (body.preferredLanguage ?? "English").trim();
    const incomeRange = (body.householdIncomeRange ?? "prefer_not_to_say").trim();
    const eligibilityCategories = Array.isArray(body.eligibilityCategories)
      ? body.eligibilityCategories.map(String)
      : [];

    if (!stateUt || issueSummary.length < 10) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Please select your State/UT and enter a brief description of your legal issue (at least 10 characters).",
        },
        { status: 400 }
      );
    }

    const id = `aid_${crypto.randomUUID().slice(0, 12)}`;
    const referenceCode = `AID-${new Date().getFullYear()}-${crypto
      .randomUUID()
      .slice(0, 6)
      .toUpperCase()}`;
    const nowIso = new Date().toISOString();

    const initialHistory: StatusHistoryEntry[] = [
      {
        status: "submitted",
        label: STATUS_LABELS.submitted,
        note: `Application recorded with explicit user consent for "${targetOrganisation}". Remember to also complete any required official portal/DLSA Front Office verification where applicable.`,
        actorName: user.fullName,
        timestamp: nowIso,
      },
    ];

    await pool.query(
      `insert into legal_aid_applications
       (id, user_id, reference_code, applicant_name, state_ut, district, issue_category, issue_summary, household_income_range, eligibility_categories, target_organisation, preferred_language, consent_granted, consent_timestamp, status, status_history)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true, now(), 'submitted', $13::jsonb)`,
      [
        id,
        user.id,
        referenceCode,
        user.fullName,
        stateUt,
        district,
        issueCategory,
        issueSummary,
        incomeRange,
        eligibilityCategories,
        targetOrganisation,
        preferredLanguage,
        JSON.stringify(initialHistory),
      ]
    );

    await pool.query(
      `insert into notifications (id, user_id, case_id, notification_type, title, content)
       values ($1, $2, null, 'legal_aid_submitted', $3, $4)`,
      [
        `notif_${crypto.randomUUID().slice(0, 12)}`,
        user.id,
        `Legal Aid Application Submitted (${referenceCode})`,
        `Your request for ${targetOrganisation} (${issueCategory}) is saved in your Legal Aid Tracker.`,
      ]
    );

    return NextResponse.json({
      ok: true,
      id,
      referenceCode,
      status: "submitted",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save legal aid application." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const { pool, session, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  const isAdmin = session?.kind === "admin";
  if (!user && !isAdmin) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: AidApplicationStatus;
      note?: string;
      assignedAdvocateName?: string;
      appointmentAt?: string | null;
      markNotificationsRead?: boolean;
    };

    if (body.markNotificationsRead && user) {
      await pool.query(
        `update notifications
         set read_at = now()
         where user_id = $1 and notification_type like 'legal_aid_%' and read_at is null`,
        [user.id]
      );
      return NextResponse.json({ ok: true });
    }

    const id = (body.id ?? "").trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Application id is required." },
        { status: 400 }
      );
    }

    const existingRes = await pool.query(
      isAdmin
        ? `select * from legal_aid_applications where id = $1`
        : `select * from legal_aid_applications where id = $1 and user_id = $2`,
      isAdmin ? [id] : [id, user!.id]
    );

    if (existingRes.rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Application not found or unauthorised." },
        { status: 404 }
      );
    }
    const existing = existingRes.rows[0];

    const nextStatus: AidApplicationStatus =
      body.status && ALLOWED_STATUSES.includes(body.status)
        ? body.status
        : (existing.status as AidApplicationStatus);

    const nextAdvocate =
      typeof body.assignedAdvocateName === "string"
        ? body.assignedAdvocateName.trim()
        : existing.assigned_advocate_name;

    let nextAppointment: string | null = existing.appointment_at;
    if (body.appointmentAt !== undefined) {
      if (!body.appointmentAt) {
        nextAppointment = null;
      } else {
        const dt = new Date(body.appointmentAt);
        if (!Number.isNaN(dt.getTime())) {
          nextAppointment = dt.toISOString();
        }
      }
    }

    const actorLabel = isAdmin
      ? "NYAY Legal Aid Coordinator"
      : user?.fullName || "Applicant";
    const statusLabel = STATUS_LABELS[nextStatus];
    const entry: StatusHistoryEntry = {
      status: nextStatus,
      label: statusLabel,
      note:
        body.note?.trim() ||
        `Stage updated to "${statusLabel}"${
          nextAdvocate ? ` (Advocate: ${nextAdvocate})` : ""
        }.`,
      actorName: actorLabel,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [
      ...(Array.isArray(existing.status_history) ? existing.status_history : []),
      entry,
    ];

    await pool.query(
      `update legal_aid_applications
       set status = $1,
           assigned_advocate_name = $2,
           appointment_at = $3,
           status_history = $4::jsonb,
           updated_at = now()
       where id = $5`,
      [
        nextStatus,
        nextAdvocate,
        nextAppointment,
        JSON.stringify(nextHistory),
        id,
      ]
    );

    await pool.query(
      `insert into notifications (id, user_id, case_id, notification_type, title, content)
       values ($1, $2, null, 'legal_aid_status_updated', $3, $4)`,
      [
        `notif_${crypto.randomUUID().slice(0, 12)}`,
        existing.user_id,
        `${existing.reference_code}: ${statusLabel}`,
        entry.note,
      ]
    );

    return NextResponse.json({
      ok: true,
      status: nextStatus,
      statusLabel,
      statusHistory: nextHistory,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not update legal aid application." },
      { status: 400 }
    );
  }
}
