import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function GET() {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      offers: [],
      message: "Database not configured (`DATABASE_URL`).",
    });
  }
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Verify both email and phone OTP before accessing Case Offers." },
      { status: 403 }
    );
  }

  if (user.role === "citizen") {
    const offersRes = await pool.query(
      `select o.*,
              coalesce((
                select json_agg(json_build_object(
                  'id', r.id,
                  'offerId', r.offer_id,
                  'lawyerId', r.lawyer_id,
                  'lawyerName', lu.full_name,
                  'lawyerUniqueCode', lu.unique_code,
                  'lawyerFeeMin', lu.fee_min,
                  'lawyerFeeMax', lu.fee_max,
                  'action', r.action,
                  'proposedFee', r.proposed_fee,
                  'note', r.note,
                  'status', r.status,
                  'createdAt', r.created_at,
                  'messageCount', (
                    select count(*)::int from case_offer_messages m
                    where m.offer_id = o.id and m.lawyer_id = r.lawyer_id
                  )
                ) order by r.created_at desc)
                from case_offer_responses r
                join registered_users lu on lu.id = r.lawyer_id
                where r.offer_id = o.id
              ), '[]'::json) as responses
       from case_offers o
       where o.citizen_id = $1
       order by o.created_at desc`,
      [user.id]
    );

    const offers = offersRes.rows.map((r) => ({
      id: r.id,
      citizenId: r.citizen_id,
      caseType: r.case_type,
      specialty: r.specialty,
      title: r.title,
      anonymisedDescription: r.anonymised_description,
      confidentialFacts: r.confidential_facts,
      jurisdictionCity: r.jurisdiction_city,
      proposedFee: r.proposed_fee,
      status: r.status,
      selectedLawyerId: r.selected_lawyer_id,
      createdAt: new Date(r.created_at).toISOString(),
      responses: r.responses ?? [],
    }));

    return NextResponse.json({ connected: true, offers });
  }

  // Advocate view: ONLY anonymised details of open offers or offers where this advocate was selected.
  // Confidential facts and private documents are NEVER exposed prior to CaseLink / authorization!
  const lawyerRes = await pool.query(
    `select lawyer_category, civil_specialties, criminal_specialties
     from registered_users where id = $1`,
    [user.id]
  );
  const lp = lawyerRes.rows[0];

  const offersRes = await pool.query(
    `select o.id, o.case_type, o.specialty, o.title, o.anonymised_description,
            o.jurisdiction_city, o.proposed_fee, o.status, o.selected_lawyer_id,
            o.created_at,
            case
              when o.selected_lawyer_id = $1 then cu.unique_code
              else null
            end as citizen_unique_code,
            (
              select json_build_object(
                'id', mr.id,
                'action', mr.action,
                'proposedFee', mr.proposed_fee,
                'note', mr.note,
                'status', mr.status,
                'createdAt', mr.created_at,
                'messageCount', (
                  select count(*)::int from case_offer_messages m
                  where m.offer_id = o.id and m.lawyer_id = $1
                )
              )
              from case_offer_responses mr
              where mr.offer_id = o.id and mr.lawyer_id = $1
              limit 1
            ) as my_response
     from case_offers o
     join registered_users cu on cu.id = o.citizen_id
     where o.status = 'open' or o.selected_lawyer_id = $1
     order by o.created_at desc`,
    [user.id]
  );

  const offers = offersRes.rows
    .filter((o) => {
      if (o.selected_lawyer_id === user.id) return true;
      if (!lp?.lawyer_category || lp.lawyer_category === "both") return true;
      return lp.lawyer_category === o.case_type;
    })
    .map((r) => ({
      id: r.id,
      caseType: r.case_type,
      specialty: r.specialty,
      title: r.title,
      anonymisedDescription: r.anonymised_description,
      confidentialFacts: null, // Redacted from unlinked advocates
      jurisdictionCity: r.jurisdiction_city,
      proposedFee: r.proposed_fee,
      status: r.status,
      selectedLawyerId: r.selected_lawyer_id,
      citizenUniqueCode: r.citizen_unique_code,
      createdAt: new Date(r.created_at).toISOString(),
      myResponse: r.my_response ?? null,
    }));

  return NextResponse.json({ connected: true, offers });
}

export async function POST(request: Request) {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json(
      { ok: false, error: "PostgreSQL (`DATABASE_URL`) is not configured." },
      { status: 503 }
    );
  }
  if (!user || user.role !== "citizen") {
    return NextResponse.json(
      { ok: false, error: "Only verified Citizens can submit Case Offers." },
      { status: 403 }
    );
  }
  if (!user.emailVerified || !user.phoneVerified) {
    return NextResponse.json(
      { ok: false, error: "Email and mobile OTP verification are mandatory." },
      { status: 403 }
    );
  }

  let body: {
    caseType?: "civil" | "criminal";
    specialty?: string;
    title?: string;
    anonymisedDescription?: string;
    confidentialFacts?: string;
    jurisdictionCity?: string;
    proposedFee?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const caseType = body.caseType === "criminal" ? "criminal" : body.caseType === "civil" ? "civil" : null;
  const specialty = (body.specialty ?? "").trim();
  const title = (body.title ?? "").trim();
  const anonymisedDescription = (body.anonymisedDescription ?? "").trim();
  const jurisdictionCity = (body.jurisdictionCity ?? "").trim();
  const proposedFee =
    typeof body.proposedFee === "number" && body.proposedFee >= 0
      ? Math.round(body.proposedFee)
      : null;

  if (!caseType || !specialty || !title || !anonymisedDescription || !jurisdictionCity || proposedFee === null) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Case type, specialty, title, anonymised description, jurisdiction, and proposed fee per hearing are required.",
      },
      { status: 400 }
    );
  }

  const offerId = `ofr-${crypto.randomUUID().slice(0, 8)}`;
  await pool.query(
    `insert into case_offers (
      id, citizen_id, case_type, specialty, title,
      anonymised_description, confidential_facts, jurisdiction_city, proposed_fee
    ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [
      offerId,
      user.id,
      caseType,
      specialty,
      title,
      anonymisedDescription,
      body.confidentialFacts?.trim() || null,
      jurisdictionCity,
      proposedFee,
    ]
  );

  return NextResponse.json({ ok: true, offerId });
}
