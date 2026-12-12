import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function GET(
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
  if (!user || !user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Verified email and mobile session required." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const requestedLawyerId = searchParams.get("lawyerId")?.trim() || "";

  const offerRes = await pool.query(
    `select id, citizen_id, status, selected_lawyer_id from case_offers where id = $1`,
    [offerId]
  );
  const offer = offerRes.rows[0];
  if (!offer) {
    return NextResponse.json({ ok: false, error: "Offer not found." }, { status: 404 });
  }

  let threadLawyerId = user.id;
  if (user.role === "citizen") {
    if (offer.citizen_id !== user.id) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 403 });
    }
    if (!requestedLawyerId) {
      return NextResponse.json(
        { ok: false, error: "lawyerId query parameter is required." },
        { status: 400 }
      );
    }
    threadLawyerId = requestedLawyerId;
  } else if (user.role !== "lawyer") {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 403 });
  }

  const msgsRes = await pool.query(
    `select m.id, m.offer_id, m.lawyer_id, m.sender_role, m.message, m.created_at,
            lu.full_name as lawyer_name, lu.unique_code as lawyer_code
     from case_offer_messages m
     join registered_users lu on lu.id = m.lawyer_id
     where m.offer_id = $1 and m.lawyer_id = $2
     order by m.created_at asc`,
    [offerId, threadLawyerId]
  );

  const messages = msgsRes.rows.map((r) => ({
    id: r.id,
    offerId: r.offer_id,
    lawyerId: r.lawyer_id,
    senderRole: r.sender_role,
    senderLabel:
      r.sender_role === "citizen"
        ? "Citizen (Anonymous Request)"
        : `${r.lawyer_name}${r.lawyer_code ? ` (${r.lawyer_code})` : ""}`,
    message: r.message,
    createdAt: new Date(r.created_at).toISOString(),
  }));

  return NextResponse.json({ ok: true, messages });
}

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
  if (!user || !user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Verified email and mobile session required." },
      { status: 401 }
    );
  }

  let body: { lawyerId?: string; message?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const text = (body.message ?? "").trim();
  if (!text) {
    return NextResponse.json({ ok: false, error: "Message cannot be empty." }, { status: 400 });
  }

  const offerRes = await pool.query(
    `select id, citizen_id, status, selected_lawyer_id from case_offers where id = $1`,
    [offerId]
  );
  const offer = offerRes.rows[0];
  if (!offer || (offer.status !== "open" && offer.status !== "selected")) {
    return NextResponse.json(
      { ok: false, error: "Case offer is closed or unavailable." },
      { status: 404 }
    );
  }

  let threadLawyerId = user.id;
  if (user.role === "citizen") {
    if (offer.citizen_id !== user.id) {
      return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 403 });
    }
    if (!body.lawyerId?.trim()) {
      return NextResponse.json(
        { ok: false, error: "Target advocate lawyerId is required." },
        { status: 400 }
      );
    }
    threadLawyerId = body.lawyerId.trim();
  } else if (user.role !== "lawyer") {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 403 });
  }

  // Advocate must have submitted a fee proposal (not declined) before chatting
  const respRes = await pool.query(
    `select id, action from case_offer_responses
     where offer_id = $1 and lawyer_id = $2 and action <> 'declined'`,
    [offerId, threadLawyerId]
  );
  if ((respRes.rowCount ?? 0) === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "The advocate must first enter an explicit per-hearing fee on this anonymous request before opening consultation chat.",
      },
      { status: 400 }
    );
  }

  const msgId = `om-${crypto.randomUUID().slice(0, 8)}`;
  await pool.query(
    `insert into case_offer_messages (id, offer_id, lawyer_id, sender_id, sender_role, message)
     values ($1, $2, $3, $4, $5, $6)`,
    [msgId, offerId, threadLawyerId, user.id, user.role, text]
  );

  return NextResponse.json({ ok: true, id: msgId });
}
