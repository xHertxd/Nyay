import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: caseId } = await context.params;
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json({ ok: false, error: "Database not configured." }, { status: 503 });
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and phone OTP verification required." },
      { status: 403 }
    );
  }

  // Strictly enforce case_participants authorization
  const partRes = await pool.query(
    `select role, access_level from case_participants
     where case_id = $1 and user_id = $2 and consent_status = 'granted' and access_level <> 'revoked'`,
    [caseId, user.id]
  );
  if (partRes.rowCount === 0) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: you are not an authorized participant of this case." },
      { status: 403 }
    );
  }

  const caseRes = await pool.query(
    `select cw.*,
            cu.full_name as citizen_name, cu.unique_code as citizen_code,
            lu.full_name as lawyer_name, lu.unique_code as lawyer_code, lu.bar_council_id
     from case_workspaces cw
     join registered_users cu on cu.id = cw.citizen_id
     join registered_users lu on lu.id = cw.lawyer_id
     where cw.id = $1`,
    [caseId]
  );
  const cw = caseRes.rows[0];
  if (!cw) {
    return NextResponse.json({ ok: false, error: "Case not found." }, { status: 404 });
  }

  const [hearingsRes, updatesRes, messagesRes, docsRes, timelineRes] = await Promise.all([
    pool.query(`select * from case_hearings where case_id = $1 order by created_at desc`, [caseId]),
    pool.query(`select * from case_updates where case_id = $1 order by created_at desc`, [caseId]),
    pool.query(`select * from case_messages where case_id = $1 order by created_at asc`, [caseId]),
    pool.query(`select id, file_name, category, mime_type, size_bytes, uploader_id, created_at from uploaded_files uf join case_workspaces w on uf.case_id = w.id where uf.case_id = $1 and uf.deleted_at is null`, [caseId]).catch(() => ({ rows: [] })),
    pool.query(`select * from case_timeline where case_id = $1 order by created_at desc`, [caseId]),
  ]);

  return NextResponse.json({
    ok: true,
    caseWorkspace: cw,
    hearings: hearingsRes.rows,
    updates: updatesRes.rows,
    messages: messagesRes.rows,
    documents: docsRes.rows,
    timeline: timelineRes.rows,
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: caseId } = await context.params;
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json({ ok: false, error: "Database not configured." }, { status: 503 });
  }
  if (!user || !user.emailVerified || !user.phoneVerified) {
    return NextResponse.json({ ok: false, error: "Verified authentication required." }, { status: 403 });
  }

  const partRes = await pool.query(
    `select role, access_level from case_participants
     where case_id = $1 and user_id = $2 and consent_status = 'granted' and access_level <> 'revoked'`,
    [caseId, user.id]
  );
  const participant = partRes.rows[0];
  if (!participant) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 403 });
  }

  const cwRes = await pool.query(`select * from case_workspaces where id = $1`, [caseId]);
  const cw = cwRes.rows[0];
  if (!cw) {
    return NextResponse.json({ ok: false, error: "Case not found." }, { status: 404 });
  }

  const body = (await request.json()) as {
    action: "record_hearing" | "post_update" | "send_message";
    payload: Record<string, unknown>;
  };
  const counterpartyId = cw.citizen_id === user.id ? cw.lawyer_id : cw.citizen_id;

  if (body.action === "record_hearing") {
    if (participant.role !== "lawyer") {
      return NextResponse.json(
        { ok: false, error: "Only the assigned advocate can record hearings." },
        { status: 403 }
      );
    }
    const p = body.payload;
    const hearingId = `hr-${crypto.randomUUID().slice(0, 8)}`;
    const nextDate = (p.nextHearingDate as string) || null;
    const status = (p.hearingStatus as string) || "scheduled";

    await pool.query("begin");
    try {
      await pool.query(
        `insert into case_hearings (
          id, case_id, court_name, case_reference, hearing_date, previous_hearing_date,
          hearing_status, adjournment_reason, next_hearing_date, outcome, next_action_required,
          date_confirmation, date_source, created_by
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          hearingId,
          caseId,
          (p.courtName as string) || cw.court_name,
          cw.case_reference,
          (p.hearingDate as string) || new Date().toISOString().slice(0, 10),
          cw.next_hearing_date,
          status,
          (p.adjournmentReason as string) || null,
          nextDate,
          (p.outcome as string) || null,
          (p.nextActionRequired as string) || null,
          (p.dateConfirmation as string) || "tentative",
          (p.dateSource as string) || "lawyer_entered",
          user.id,
        ]
      );

      if (nextDate) {
        await pool.query(
          `update case_workspaces set next_hearing_date = $1, case_status = $2 where id = $3`,
          [nextDate, status === "adjourned" ? "Adjourned" : "Awaiting Hearing", caseId]
        );
      }

      await pool.query(
        `insert into case_timeline (id, case_id, event_type, event_description, actor_id)
         values ($1,$2,$3,$4,$5)`,
        [
          `tl-${crypto.randomUUID().slice(0, 8)}`,
          caseId,
          status === "adjourned" ? "hearing_adjourned" : "hearing_recorded",
          `Advocate recorded ${status} hearing${nextDate ? ` · Next date: ${nextDate}` : ""}.`,
          user.id,
        ]
      );

      await pool.query(
        `insert into notifications (id, user_id, case_id, notification_type, title, content)
         values ($1,$2,$3,'hearing_update','Hearing date / status updated',$4)`,
        [
          `notif-${crypto.randomUUID().slice(0, 8)}`,
          counterpartyId,
          caseId,
          `${cw.case_reference}: Hearing marked ${status}${nextDate ? ` (Next: ${nextDate})` : ""}.`,
        ]
      );
      await pool.query("commit");
    } catch (err) {
      await pool.query("rollback");
      throw err;
    }

    return NextResponse.json({ ok: true, hearingId });
  }

  if (body.action === "post_update") {
    const p = body.payload;
    const updId = `upd-${crypto.randomUUID().slice(0, 8)}`;
    await pool.query(
      `insert into case_updates (id, case_id, sender_id, update_type, priority, title, content)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [
        updId,
        caseId,
        user.id,
        participant.role === "lawyer" ? "lawyer_update" : "client_submission",
        (p.priority as string) || "routine",
        (p.title as string) || "Case update",
        (p.content as string) || "",
      ]
    );
    await pool.query(
      `insert into case_timeline (id, case_id, event_type, event_description, actor_id)
       values ($1,$2,'case_update',$3,$4)`,
      [
        `tl-${crypto.randomUUID().slice(0, 8)}`,
        caseId,
        `${participant.role === "lawyer" ? "Advocate" : "Client"} posted update: ${String(p.title ?? "")}`,
        user.id,
      ]
    );
    await pool.query(
      `insert into notifications (id, user_id, case_id, notification_type, title, content)
       values ($1,$2,$3,'case_update',$4,$5)`,
      [
        `notif-${crypto.randomUUID().slice(0, 8)}`,
        counterpartyId,
        caseId,
        String(p.title ?? "New case update"),
        String(p.content ?? "").slice(0, 140),
      ]
    );
    return NextResponse.json({ ok: true, updateId: updId });
  }

  if (body.action === "send_message") {
    const p = body.payload;
    const msgId = `msg-${crypto.randomUUID().slice(0, 8)}`;
    await pool.query(
      `insert into case_messages (id, case_id, sender_id, message_kind, message)
       values ($1,$2,$3,$4,$5)`,
      [
        msgId,
        caseId,
        user.id,
        (p.messageKind as string) || "ordinary",
        String(p.message ?? ""),
      ]
    );
    await pool.query(
      `insert into notifications (id, user_id, case_id, notification_type, title, content)
       values ($1,$2,$3,'case_message','New CaseLink message',$4)`,
      [
        `notif-${crypto.randomUUID().slice(0, 8)}`,
        counterpartyId,
        caseId,
        String(p.message ?? "").slice(0, 140),
      ]
    );
    return NextResponse.json({ ok: true, messageId: msgId });
  }

  return NextResponse.json({ ok: false, error: "Unsupported action." }, { status: 400 });
}
