import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import {
  getActiveSessionFromCookies,
  getAuthenticatedDbUser,
} from "@/lib/server/auth";
import { ensureDatabaseSchema } from "@/lib/server/schema";

export async function GET() {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({
      connected: false,
      authenticated: false,
      user: null,
      adminGrant: null,
    });
  }

  try {
    await ensureDatabaseSchema(pool);
    const session = await getActiveSessionFromCookies();
    if (!session) {
      return NextResponse.json({
        connected: true,
        authenticated: false,
        user: null,
        adminGrant: null,
      });
    }

    if (session.kind === "admin") {
      const staffRes = await pool.query(
        `select id, employee_name, designation, access_code, permissions, is_main_admin, is_active
         from staff_access_grants where id = $1`,
        [session.id]
      );
      const staff = staffRes.rows[0];
      if (!staff || !staff.is_active) {
        return NextResponse.json({
          connected: true,
          authenticated: false,
          user: null,
          adminGrant: null,
        });
      }
      return NextResponse.json({
        connected: true,
        authenticated: true,
        kind: "admin",
        user: null,
        adminGrant: {
          id: staff.id,
          employeeName: staff.employee_name,
          designation: staff.designation,
          accessCode: staff.access_code,
          permissions: staff.permissions ?? [],
          isMainAdmin: Boolean(staff.is_main_admin),
        },
      });
    }

    const { user } = await getAuthenticatedDbUser(pool);
    return NextResponse.json({
      connected: true,
      authenticated: Boolean(user),
      kind: user ? "user" : null,
      user,
      adminGrant: null,
    });
  } catch {
    return NextResponse.json({
      connected: false,
      authenticated: false,
      user: null,
      adminGrant: null,
    });
  }
}
