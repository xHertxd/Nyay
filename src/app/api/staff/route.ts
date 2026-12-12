import { NextResponse } from "next/server";
import { getDbPool } from "@/lib/db";
import { getActiveSessionFromCookies } from "@/lib/server/auth";
import type { StaffAccessGrant, StaffPermission } from "@/types/nyaya";

async function requireMainAdmin(pool: NonNullable<Awaited<ReturnType<typeof getDbPool>>>) {
  const session = await getActiveSessionFromCookies();
  if (!session || session.kind !== "admin") return false;
  const res = await pool.query(
    `select is_main_admin, permissions, is_active from staff_access_grants where id = $1`,
    [session.id]
  );
  const row = res.rows[0];
  if (!row || !row.is_active) return false;
  return Boolean(row.is_main_admin) || (row.permissions ?? []).includes("manage_staff_codes");
}

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false, reason: "no_database_url" }, { status: 503 });
  }
  if (!(await requireMainAdmin(pool))) {
    return NextResponse.json({ ok: false, error: "Main Admin authority required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      grant: StaffAccessGrant;
      actorLabel?: string;
    };
    const { grant, actorLabel } = body;

    await pool.query("begin");
    try {
      await pool.query(
        `insert into staff_access_grants (
          id, employee_name, designation, access_code, password, assigned_citizen_id,
          permissions, is_main_admin, is_active, created_by, created_at
        ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        on conflict (id) do nothing`,
        [
          grant.id,
          grant.employeeName,
          grant.designation,
          grant.accessCode,
          grant.password,
          grant.assignedCitizenId,
          grant.permissions,
          grant.isMainAdmin,
          grant.isActive,
          grant.createdBy,
          grant.createdAt,
        ]
      );

      await pool.query(
        `insert into admin_audit_logs (id, action) values ($1, $2)`,
        [
          `log-${Date.now()}`,
          `${actorLabel || "Main Big Admin"} issued staff access code for ${
            grant.employeeName
          } (${grant.designation}) with permissions: ${grant.permissions.join(", ")}.`,
        ]
      );

      await pool.query("commit");
    } catch (err) {
      await pool.query("rollback");
      throw err;
    }

    return NextResponse.json({ persisted: true });
  } catch {
    return NextResponse.json({ persisted: false }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false, reason: "no_database_url" }, { status: 503 });
  }
  if (!(await requireMainAdmin(pool))) {
    return NextResponse.json({ ok: false, error: "Main Admin authority required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      grantId: string;
      permissions?: StaffPermission[];
      accessCode?: string;
      password?: string;
      isActive?: boolean;
      assignedCitizenId?: string;
      actorLabel?: string;
    };

    const existingRes = await pool.query(
      `select id, employee_name, designation, is_main_admin from staff_access_grants where id = $1`,
      [body.grantId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      return NextResponse.json({ persisted: false }, { status: 404 });
    }

    await pool.query("begin");
    try {
      await pool.query(
        `update staff_access_grants
         set permissions = coalesce($1, permissions),
             access_code = coalesce($2, access_code),
             password = coalesce($3, password),
             is_active = coalesce($4, is_active),
             assigned_citizen_id = coalesce($5, assigned_citizen_id)
         where id = $6`,
        [
          body.permissions ?? null,
          body.accessCode ?? null,
          body.password ?? null,
          typeof body.isActive === "boolean" ? body.isActive : null,
          body.assignedCitizenId ?? null,
          body.grantId,
        ]
      );

      await pool.query(
        `insert into admin_audit_logs (id, action) values ($1, $2)`,
        [
          `log-${Date.now()}`,
          `${body.actorLabel || "Main Big Admin"} updated access settings for ${
            existing.employee_name
          } (${existing.designation}).`,
        ]
      );

      await pool.query("commit");
    } catch (err) {
      await pool.query("rollback");
      throw err;
    }

    return NextResponse.json({ persisted: true });
  } catch {
    return NextResponse.json({ persisted: false }, { status: 500 });
  }
}
