import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: offerId } = await context.params;
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "PostgreSQL (`DATABASE_URL`) is not configured." },
      { status: 503 }
    );
  }
  if (!user || user.role !== "citizen") {
    return NextResponse.json(
      { ok: false, error: "Only the citizen who submitted the offer can select an advocate." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and phone verification required." },
      { status: 403 }
    );
  }

  let body: { lawyerId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }
  if (!body.lawyerId) {
    return NextResponse.json({ ok: false, error: "lawyerId is required." }, { status: 400 });
  }

  const offerRes = await pool.query(
    `select id, citizen_id, status from case_offers where id = $1`,
    [offerId]
  );
  const offer = offerRes.rows[0];
  if (!offer || offer.citizen_id !== user.id) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized or offer not found." },
      { status: 403 }
    );
  }
  if (offer.status !== "open") {
    return NextResponse.json(
      { ok: false, error: "An advocate has already been selected for this offer." },
      { status: 409 }
    );
  }

  const respRes = await pool.query(
    `select id, action, proposed_fee from case_offer_responses where offer_id = $1 and lawyer_id = $2`,
    [offerId, body.lawyerId]
  );
  const resp = respRes.rows[0];
  if (!resp || resp.action === "declined") {
    return NextResponse.json(
      { ok: false, error: "Selected advocate has not submitted an active per-hearing fee proposal." },
      { status: 400 }
    );
  }

  const chatRes = await pool.query(
    `select count(*)::int as cnt from case_offer_messages where offer_id = $1 and lawyer_id = $2`,
    [offerId, body.lawyerId]
  );
  if (Number(chatRes.rows[0]?.cnt ?? 0) === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Please chat with the advocate about your anonymous request before clicking Accept & initiating CaseLink.",
      },
      { status: 400 }
    );
  }

  await pool.query("begin");
  try {
    await pool.query(
      `update case_offers set status = 'selected', selected_lawyer_id = $1 where id = $2`,
      [body.lawyerId, offerId]
    );
    await pool.query(
      `update case_offer_responses
       set status = case when lawyer_id = $1 then 'chosen' else 'rejected' end
       where offer_id = $2`,
      [body.lawyerId, offerId]
    );
    await pool.query("commit");
  } catch (err) {
    await pool.query("rollback");
    throw err;
  }

  return NextResponse.json({ ok: true, selectedLawyerId: body.lawyerId });
}
