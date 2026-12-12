import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";

export async function GET() {
  const { pool, user } = await getAuthenticatedDbUser();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      cases: [],
      message: "Database not configured (`DATABASE_URL`).",
    });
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

  const res = await pool.query(
    `select cw.*,
            cu.full_name as citizen_name, cu.unique_code as citizen_code,
            lu.full_name as lawyer_name, lu.unique_code as lawyer_code, lu.bar_council_id
     from case_workspaces cw
     join case_participants cp on cp.case_id = cw.id
     join registered_users cu on cu.id = cw.citizen_id
     join registered_users lu on lu.id = cw.lawyer_id
     where cp.user_id = $1
       and cp.consent_status = 'granted'
       and cp.access_level <> 'revoked'
     order by cw.created_at desc`,
    [user.id]
  );

  return NextResponse.json({
    connected: true,
    cases: res.rows.map((r) => ({
      id: r.id,
      caseReference: r.case_reference,
      title: r.title,
      category: r.category,
      caseDescription: r.case_description,
      courtName: r.court_name,
      agreedFee: r.agreed_fee,
      caseStatus: r.case_status,
      connectionStatus: r.connection_status,
      nextHearingDate: r.next_hearing_date,
      citizenId: r.citizen_id,
      citizenName: r.citizen_name,
      citizenCode: r.citizen_code,
      lawyerId: r.lawyer_id,
      lawyerName: r.lawyer_name,
      lawyerCode: r.lawyer_code,
      barCouncilId: r.bar_council_id,
      createdAt: new Date(r.created_at).toISOString(),
    })),
  });
}
