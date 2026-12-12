import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";
import { summarizeCaseRecord } from "@/lib/server/ai";

export async function POST(request: Request) {
  let body: {
    caseId?: string;
    fallbackCaseData?: {
      caseTitle: string;
      caseReference: string;
      category: string;
      caseStatus: string;
      courtName: string;
      agreedFee?: number | null;
      nextHearingDate?: string | null;
      hearings?: {
        hearingDate: string;
        hearingStatus: string;
        outcome?: string | null;
        adjournmentReason?: string | null;
        nextHearingDate?: string | null;
        nextActionRequired?: string | null;
      }[];
      updates?: {
        title: string;
        content: string;
        priority: string;
        reviewStatus: string;
        updateType: string;
        createdAt: string;
      }[];
      messages?: {
        message: string;
        messageKind: string;
        createdAt: string;
      }[];
    };
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.caseId?.trim()) {
    return NextResponse.json({ ok: false, error: "caseId is required." }, { status: 400 });
  }

  const { pool, user } = await getAuthenticatedDbUser();

  if (pool) {
    if (!user || !user.emailVerified || !user.phoneVerified) {
      return NextResponse.json(
        { ok: false, error: "Verified email and mobile session required to summarize CaseLink records." },
        { status: 403 }
      );
    }

    // Check participant authorization in PostgreSQL
    const partRes = await pool.query(
      `select role from case_participants
       where case_id = $1 and user_id = $2 and consent_status = 'granted' and access_level <> 'revoked'`,
      [body.caseId, user.id]
    );
    if ((partRes.rowCount ?? 0) > 0) {
      const [cwRes, hearingsRes, updatesRes, msgsRes] = await Promise.all([
        pool.query(`select * from case_workspaces where id = $1`, [body.caseId]),
        pool.query(
          `select hearing_date, hearing_status, outcome, adjournment_reason, next_hearing_date, next_action_required
           from case_hearings where case_id = $1 order by created_at desc`,
          [body.caseId]
        ),
        pool.query(
          `select title, content, priority, review_status, update_type, created_at
           from case_updates where case_id = $1 order by created_at desc`,
          [body.caseId]
        ),
        pool.query(
          `select message, message_kind, created_at
           from case_messages where case_id = $1 order by created_at asc`,
          [body.caseId]
        ),
      ]);

      const cw = cwRes.rows[0];
      if (!cw) {
        return NextResponse.json({ ok: false, error: "Case not found." }, { status: 404 });
      }

      const summary = await summarizeCaseRecord({
        caseTitle: cw.title,
        caseReference: cw.case_reference,
        category: cw.category,
        caseStatus: cw.case_status,
        courtName: cw.court_name,
        agreedFee: cw.agreed_fee,
        nextHearingDate: cw.next_hearing_date,
        hearings: hearingsRes.rows.map((h) => ({
          hearingDate: h.hearing_date,
          hearingStatus: h.hearing_status,
          outcome: h.outcome,
          adjournmentReason: h.adjournment_reason,
          nextHearingDate: h.next_hearing_date,
          nextActionRequired: h.next_action_required,
        })),
        updates: updatesRes.rows.map((u) => ({
          title: u.title,
          content: u.content,
          priority: u.priority,
          reviewStatus: u.review_status,
          updateType: u.update_type,
          createdAt: new Date(u.created_at).toISOString(),
        })),
        messages: msgsRes.rows.map((m) => ({
          message: m.message,
          messageKind: m.message_kind,
          createdAt: new Date(m.created_at).toISOString(),
        })),
      });

      return NextResponse.json({ ok: true, summary });
    }

    // If case isn't in DB (e.g. client-only local workspace), allow authenticated participant fallback ONLY if fallbackCaseData was supplied by authenticated session
    if (!body.fallbackCaseData) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: you are not an authorized participant of this case." },
        { status: 403 }
      );
    }
  }

  if (!body.fallbackCaseData) {
    return NextResponse.json(
      { ok: false, error: "Case data required when PostgreSQL record is absent." },
      { status: 400 }
    );
  }

  const f = body.fallbackCaseData;
  const summary = await summarizeCaseRecord({
    caseTitle: f.caseTitle,
    caseReference: f.caseReference,
    category: f.category,
    caseStatus: f.caseStatus,
    courtName: f.courtName,
    agreedFee: f.agreedFee,
    nextHearingDate: f.nextHearingDate,
    hearings: f.hearings ?? [],
    updates: f.updates ?? [],
    messages: f.messages ?? [],
  });

  return NextResponse.json({ ok: true, summary });
}
