import { NextResponse } from "next/server";
import crypto from "node:crypto";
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
  if (!user || user.role !== "lawyer") {
    return NextResponse.json(
      { ok: false, error: "Only advocates can respond to Case Offers." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and phone verification required." },
      { status: 403 }
    );
  }

  let body: {
    action?: "accepted_price" | "declined" | "counteroffer";
    proposedFee?: number;
    note?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const action = body.action;
  if (
    action !== "accepted_price" &&
    action !== "declined" &&
    action !== "counteroffer"
  ) {
    return NextResponse.json(
      { ok: false, error: "Action must be accepted_price, declined, or counteroffer." },
      { status: 400 }
    );
  }

  const offerRes = await pool.query(
    `select id, citizen_id, status, proposed_fee from case_offers where id = $1`,
    [offerId]
  );
  const offer = offerRes.rows[0];
  if (!offer || offer.status !== "open") {
    return NextResponse.json(
      { ok: false, error: "Case offer is no longer open." },
      { status: 404 }
    );
  }

  let finalFee: number | null = null;
  if (action === "accepted_price") {
    finalFee = Number(offer.proposed_fee);
  } else if (action === "counteroffer") {
    if (typeof body.proposedFee !== "number" || body.proposedFee < 0) {
      return NextResponse.json(
        { ok: false, error: "Provide a valid counteroffer fee per hearing." },
        { status: 400 }
      );
    }
    finalFee = Math.round(body.proposedFee);
  }

  const respId = `ofrr-${crypto.randomUUID().slice(0, 8)}`;
  await pool.query(
    `insert into case_offer_responses (
      id, offer_id, lawyer_id, action, proposed_fee, note, status
    ) values ($1,$2,$3,$4,$5,$6,'pending')
    on conflict (offer_id, lawyer_id) do update
      set action = excluded.action,
          proposed_fee = excluded.proposed_fee,
          note = excluded.note,
          status = 'pending',
          created_at = now()`,
    [respId, offerId, user.id, action, finalFee, body.note?.trim() || null]
  );

  return NextResponse.json({ ok: true, action, proposedFee: finalFee });
}
