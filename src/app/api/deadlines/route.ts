import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

const ALLOWED_TYPES = new Set([
  "hearing",
  "filing",
  "document_submission",
  "lawyer_task",
  "follow_up",
]);

const ALLOWED_CERTAINTY = new Set(["confirmed", "estimate"]);
const ALLOWED_STATUS = new Set(["upcoming", "completed", "overdue"]);

export async function GET() {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const [deadlinesRes, casesRes] = await Promise.all([
    pool.query(
      `select distinct d.*,
              cw.case_reference, cw.title as case_title,
              cw.citizen_id, cw.lawyer_id,
              u.full_name as owner_name
       from legal_deadlines d
       join registered_users u on u.id = d.user_id
       left join case_workspaces cw on cw.id = d.case_id
       left join case_participants cp
         on cp.case_id = d.case_id
        and cp.user_id = $1
        and cp.consent_status = 'granted'
        and cp.access_level <> 'revoked'
       where d.user_id = $1
          or (d.remind_both_parties = true and cp.user_id = $1)
       order by d.due_date asc`,
      [user.id]
    ),
    pool.query(
      `select cw.id, cw.case_reference, cw.title
       from case_workspaces cw
       join case_participants cp on cp.case_id = cw.id
       where cp.user_id = $1
         and cp.consent_status = 'granted'
         and cp.access_level <> 'revoked'
       order by cw.created_at desc`,
      [user.id]
    ),
  ]);

  const now = Date.now();
  const deadlines = deadlinesRes.rows.map((r) => {
    const dueMs = new Date(r.due_date).getTime();
    const daysRemaining = Math.ceil((dueMs - now) / (1000 * 60 * 60 * 24));
    const effectiveStatus =
      r.status === "upcoming" && dueMs < now ? "overdue" : r.status;
    const reminderDue =
      effectiveStatus !== "completed" &&
      daysRemaining <= Number(r.remind_days_before ?? 3);

    return {
      id: r.id,
      userId: r.user_id,
      ownerName: r.owner_name,
      caseId: r.case_id,
      caseReference: r.case_reference,
      caseTitle: r.case_title,
      title: r.title,
      deadlineType: r.deadline_type,
      dueDate: new Date(r.due_date).toISOString(),
      certainty: r.certainty as "confirmed" | "estimate",
      status: effectiveStatus as "upcoming" | "completed" | "overdue",
      remindDaysBefore: Number(r.remind_days_before ?? 3),
      remindBothParties: Boolean(r.remind_both_parties),
      reminderDue,
      daysRemaining,
      notes: r.notes ?? "",
      isOwner: r.user_id === user.id,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    };
  });

  return NextResponse.json({
    ok: true,
    deadlines,
    cases: casesRes.rows.map((c) => ({
      id: c.id,
      caseReference: c.case_reference,
      title: c.title,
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
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      deadlineType?: string;
      dueDate?: string;
      certainty?: string;
      remindDaysBefore?: number;
      remindBothParties?: boolean;
      caseId?: string | null;
      notes?: string;
    };

    const title = (body.title ?? "").trim();
    const deadlineType = (body.deadlineType ?? "follow_up").trim();
    const certainty = (body.certainty ?? "estimate").trim();
    const dueDateRaw = (body.dueDate ?? "").trim();
    const notes = (body.notes ?? "").trim();
    const caseId = body.caseId ? body.caseId.trim() : null;
    const remindDaysBefore = Math.min(
      60,
      Math.max(1, Number(body.remindDaysBefore ?? 3) || 3)
    );
    const remindBothParties = Boolean(body.remindBothParties && caseId);

    if (title.length < 3) {
      return NextResponse.json(
        { ok: false, error: "Enter a clear deadline title (at least 3 characters)." },
        { status: 400 }
      );
    }
    if (!ALLOWED_TYPES.has(deadlineType)) {
      return NextResponse.json(
        { ok: false, error: "Invalid deadline type." },
        { status: 400 }
      );
    }
    if (!ALLOWED_CERTAINTY.has(certainty)) {
      return NextResponse.json(
        { ok: false, error: "Certainty must be 'confirmed' or 'estimate'." },
        { status: 400 }
      );
    }
    const parsedDate = new Date(dueDateRaw);
    if (!dueDateRaw || Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid due date." },
        { status: 400 }
      );
    }

    let counterpartyId: string | null = null;
    let caseRef: string | null = null;
    if (caseId) {
      const caseCheck = await pool.query(
        `select cw.id, cw.citizen_id, cw.lawyer_id, cw.case_reference
         from case_workspaces cw
         join case_participants cp on cp.case_id = cw.id
         where cw.id = $1
           and cp.user_id = $2
           and cp.consent_status = 'granted'
           and cp.access_level <> 'revoked'`,
        [caseId, user.id]
      );
      if (caseCheck.rows.length === 0) {
        return NextResponse.json(
          { ok: false, error: "Authorised CaseLink workspace not found." },
          { status: 403 }
        );
      }
      const row = caseCheck.rows[0];
      caseRef = row.case_reference;
      counterpartyId = row.citizen_id === user.id ? row.lawyer_id : row.citizen_id;
    }

    const id = `dl_${crypto.randomUUID().slice(0, 12)}`;
    const insertRes = await pool.query(
      `insert into legal_deadlines
       (id, user_id, case_id, title, deadline_type, due_date, certainty, status, remind_days_before, remind_both_parties, notes)
       values ($1, $2, $3, $4, $5, $6, $7, 'upcoming', $8, $9, $10)
       returning *`,
      [
        id,
        user.id,
        caseId,
        title,
        deadlineType,
        parsedDate.toISOString(),
        certainty,
        remindDaysBefore,
        remindBothParties,
        notes,
      ]
    );

    if (remindBothParties && counterpartyId && caseId) {
      const notifId = `notif_${crypto.randomUUID().slice(0, 12)}`;
      await pool.query(
        `insert into notifications (id, user_id, case_id, notification_type, title, content)
         values ($1, $2, $3, 'deadline_reminder', $4, $5)`,
        [
          notifId,
          counterpartyId,
          caseId,
          `Deadline tracked (${certainty.toUpperCase()}): ${title}`,
          `${user.fullName} added a ${certainty} ${deadlineType.replace(/_/g, " ")} date on ${parsedDate.toISOString().slice(0, 10)}${caseRef ? ` for ${caseRef}` : ""}. Reminder window: ${remindDaysBefore} day(s) prior.`,
        ]
      );
    }

    const created = insertRes.rows[0];
    return NextResponse.json({
      ok: true,
      deadline: {
        id: created.id,
        title: created.title,
        deadlineType: created.deadline_type,
        dueDate: new Date(created.due_date).toISOString(),
        certainty: created.certainty,
        status: created.status,
        remindDaysBefore: created.remind_days_before,
        remindBothParties: created.remind_both_parties,
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not save deadline." },
      { status: 400 }
    );
  }
}

export async function PATCH(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      status?: string;
      certainty?: string;
      dueDate?: string;
      notes?: string;
    };

    const id = (body.id ?? "").trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Deadline id is required." },
        { status: 400 }
      );
    }

    const existingRes = await pool.query(
      `select d.*, cw.citizen_id, cw.lawyer_id, cw.case_reference
       from legal_deadlines d
       left join case_workspaces cw on cw.id = d.case_id
       left join case_participants cp
         on cp.case_id = d.case_id
        and cp.user_id = $2
        and cp.consent_status = 'granted'
        and cp.access_level <> 'revoked'
       where d.id = $1
         and (d.user_id = $2 or (d.remind_both_parties = true and cp.user_id = $2))`,
      [id, user.id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Deadline not found or not authorised." },
        { status: 404 }
      );
    }

    const row = existingRes.rows[0];
    const nextStatus =
      body.status && ALLOWED_STATUS.has(body.status) ? body.status : row.status;
    const nextCertainty =
      body.certainty && ALLOWED_CERTAINTY.has(body.certainty)
        ? body.certainty
        : row.certainty;
    const nextDue =
      body.dueDate && !Number.isNaN(new Date(body.dueDate).getTime())
        ? new Date(body.dueDate).toISOString()
        : row.due_date;
    const nextNotes = typeof body.notes === "string" ? body.notes.trim() : row.notes;

    await pool.query(
      `update legal_deadlines
       set status = $1,
           certainty = $2,
           due_date = $3,
           notes = $4,
           updated_at = now()
       where id = $5`,
      [nextStatus, nextCertainty, nextDue, nextNotes, id]
    );

    if (row.remind_both_parties && row.case_id) {
      const counterpartyId =
        row.citizen_id === user.id ? row.lawyer_id : row.citizen_id;
      if (counterpartyId) {
        await pool.query(
          `insert into notifications (id, user_id, case_id, notification_type, title, content)
           values ($1, $2, $3, 'deadline_updated', $4, $5)`,
          [
            `notif_${crypto.randomUUID().slice(0, 12)}`,
            counterpartyId,
            row.case_id,
            `Deadline updated: ${row.title}`,
            `${user.fullName} updated status to "${nextStatus}" (${nextCertainty}) for ${new Date(
              nextDue
            )
              .toISOString()
              .slice(0, 10)}.`,
          ]
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not update deadline." },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "Database not configured (`DATABASE_URL`)." },
      { status: 503 }
    );
  }
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") ?? "").trim();
  if (!id) {
    return NextResponse.json(
      { ok: false, error: "Deadline id is required." },
      { status: 400 }
    );
  }

  const delRes = await pool.query(
    `delete from legal_deadlines where id = $1 and user_id = $2 returning id`,
    [id, user.id]
  );
  if (delRes.rows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Deadline not found or only the creator may delete it." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true });
}
