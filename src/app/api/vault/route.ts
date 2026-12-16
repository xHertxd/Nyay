import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedDbUser } from "@/lib/server/auth";
import { persistUploadFileToVolume } from "@/lib/db";

const ALLOWED_CATEGORIES = new Set([
  "photo",
  "video",
  "receipt",
  "email",
  "agreement",
  "audio",
  "other",
]);

const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB limit for safe DB + Cloudflare Workers payload

interface VaultHistoryEntry {
  timestamp: string;
  actorId: string;
  actorName: string;
  action: string;
  note: string;
}

export async function GET(request: Request) {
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
  const singleId = (searchParams.get("id") ?? "").trim();

  if (singleId) {
    const singleRes = await pool.query(
      `select ev.*, cw.case_reference
       from evidence_vault_items ev
       left join case_workspaces cw on cw.id = ev.case_id
       left join case_participants cp
         on cp.case_id = ev.case_id
        and cp.user_id = $2
        and cp.consent_status = 'granted'
        and cp.access_level <> 'revoked'
       where ev.id = $1
         and (ev.user_id = $2 or cp.user_id = $2)`,
      [singleId, user.id]
    );
    if (singleRes.rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Evidence record not found or access denied." },
        { status: 404 }
      );
    }
    const r = singleRes.rows[0];
    return NextResponse.json({
      ok: true,
      item: {
        id: r.id,
        title: r.title,
        category: r.category,
        description: r.description,
        capturedAt: new Date(r.captured_at).toISOString(),
        fileName: r.file_name,
        mimeType: r.mime_type,
        sizeBytes: Number(r.size_bytes ?? 0),
        fileHash: r.file_hash,
        dataUrl: r.data_url,
        caseId: r.case_id,
        caseReference: r.case_reference,
        history: Array.isArray(r.history) ? r.history : [],
        createdAt: new Date(r.created_at).toISOString(),
      },
    });
  }

  const [itemsRes, casesRes] = await Promise.all([
    pool.query(
      `select distinct ev.id, ev.user_id, ev.case_id, ev.title, ev.category, ev.description,
              ev.captured_at, ev.file_name, ev.mime_type, ev.size_bytes, ev.file_hash,
              ev.history, ev.created_at,
              cw.case_reference, cw.title as case_title,
              u.full_name as owner_name
       from evidence_vault_items ev
       join registered_users u on u.id = ev.user_id
       left join case_workspaces cw on cw.id = ev.case_id
       left join case_participants cp
         on cp.case_id = ev.case_id
        and cp.user_id = $1
        and cp.consent_status = 'granted'
        and cp.access_level <> 'revoked'
       where ev.user_id = $1 or cp.user_id = $1
       order by ev.created_at desc`,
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

  return NextResponse.json({
    ok: true,
    items: itemsRes.rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      ownerName: r.owner_name,
      isOwner: r.user_id === user.id,
      caseId: r.case_id,
      caseReference: r.case_reference,
      caseTitle: r.case_title,
      title: r.title,
      category: r.category,
      description: r.description,
      capturedAt: new Date(r.captured_at).toISOString(),
      fileName: r.file_name,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes ?? 0),
      fileHash: r.file_hash,
      history: Array.isArray(r.history) ? r.history : [],
      createdAt: new Date(r.created_at).toISOString(),
    })),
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
    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let category = "other";
    let description = "";
    let capturedAtRaw = "";
    let caseId: string | null = null;
    let fileName = "";
    let mimeType = "application/octet-stream";
    let buffer: Buffer;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      title = String(formData.get("title") ?? "").trim();
      category = String(formData.get("category") ?? "other").trim();
      description = String(formData.get("description") ?? "").trim();
      capturedAtRaw = String(formData.get("capturedAt") ?? "").trim();
      const rawCaseId = String(formData.get("caseId") ?? "").trim();
      caseId = rawCaseId || null;

      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { ok: false, error: "Please attach the original evidence file." },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            error: "File exceeds 4 MB Evidence Vault preservation limit.",
          },
          { status: 413 }
        );
      }
      fileName = file.name || "evidence_file";
      mimeType = file.type || "application/octet-stream";
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = (await request.json()) as {
        title?: string;
        category?: string;
        description?: string;
        capturedAt?: string;
        caseId?: string | null;
        fileName?: string;
        mimeType?: string;
        base64Content?: string;
      };
      title = (body.title ?? "").trim();
      category = (body.category ?? "other").trim();
      description = (body.description ?? "").trim();
      capturedAtRaw = (body.capturedAt ?? "").trim();
      caseId = body.caseId ? body.caseId.trim() : null;
      fileName = (body.fileName ?? "evidence_record.txt").trim();
      mimeType = (body.mimeType ?? "text/plain").trim();

      const rawB64 = (body.base64Content ?? "").trim();
      if (!rawB64) {
        return NextResponse.json(
          { ok: false, error: "Original file payload is required." },
          { status: 400 }
        );
      }
      const cleanB64 = rawB64.includes(",") ? rawB64.split(",")[1] ?? "" : rawB64;
      buffer = Buffer.from(cleanB64, "base64");
      if (buffer.byteLength > MAX_FILE_BYTES) {
        return NextResponse.json(
          {
            ok: false,
            error: "File exceeds 4 MB Evidence Vault preservation limit.",
          },
          { status: 413 }
        );
      }
    }

    if (title.length < 3) {
      return NextResponse.json(
        { ok: false, error: "Enter an evidence title (at least 3 characters)." },
        { status: 400 }
      );
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      return NextResponse.json(
        { ok: false, error: "Invalid evidence category." },
        { status: 400 }
      );
    }
    const capturedDate = capturedAtRaw ? new Date(capturedAtRaw) : new Date();
    if (Number.isNaN(capturedDate.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Invalid event/capture timestamp." },
        { status: 400 }
      );
    }

    let counterpartyId: string | null = null;
    if (caseId) {
      const caseCheck = await pool.query(
        `select cw.id, cw.citizen_id, cw.lawyer_id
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
      counterpartyId = row.citizen_id === user.id ? row.lawyer_id : row.citizen_id;
    }

    const id = `ev_${crypto.randomUUID().slice(0, 12)}`;
    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
    const dataUrl = `data:${mimeType};base64,${buffer.toString("base64")}`;
    const storagePath =
      (await persistUploadFileToVolume({
        fileId: id,
        fileName: fileName.replace(/[^\w.\-]/g, "_"),
        dataUrl,
      })) ?? "";

    const initialHistory: VaultHistoryEntry[] = [
      {
        timestamp: new Date().toISOString(),
        actorId: user.id,
        actorName: user.fullName,
        action: "uploaded",
        note: `Original file "${fileName}" (${buffer.byteLength} bytes) preserved cleanly with SHA-256 ${fileHash.slice(0, 12)}...`,
      },
    ];

    await pool.query(
      `insert into evidence_vault_items
       (id, user_id, case_id, title, category, description, captured_at, file_name, mime_type, size_bytes, file_hash, storage_path, data_url, history)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb)`,
      [
        id,
        user.id,
        caseId,
        title,
        category,
        description,
        capturedDate.toISOString(),
        fileName,
        mimeType,
        buffer.byteLength,
        fileHash,
        storagePath,
        dataUrl,
        JSON.stringify(initialHistory),
      ]
    );

    if (counterpartyId && caseId) {
      await pool.query(
        `insert into notifications (id, user_id, case_id, notification_type, title, content)
         values ($1, $2, $3, 'evidence_uploaded', $4, $5)`,
        [
          `notif_${crypto.randomUUID().slice(0, 12)}`,
          counterpartyId,
          caseId,
          `Evidence preserved: ${title}`,
          `${user.fullName} added a ${category} item ("${fileName}") to the linked Evidence Vault.`,
        ]
      );
    }

    return NextResponse.json({
      ok: true,
      id,
      fileHash,
      history: initialHistory,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not store evidence item." },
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
      description?: string;
      category?: string;
      caseId?: string | null;
      note?: string;
    };

    const id = (body.id ?? "").trim();
    if (!id) {
      return NextResponse.json(
        { ok: false, error: "Evidence item id is required." },
        { status: 400 }
      );
    }

    const existingRes = await pool.query(
      `select * from evidence_vault_items where id = $1 and user_id = $2`,
      [id, user.id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Evidence item not found or only owner may update metadata." },
        { status: 404 }
      );
    }
    const existing = existingRes.rows[0];

    let nextCaseId: string | null = existing.case_id;
    if (body.caseId !== undefined) {
      nextCaseId = body.caseId ? body.caseId.trim() : null;
      if (nextCaseId) {
        const caseCheck = await pool.query(
          `select cw.id from case_workspaces cw
           join case_participants cp on cp.case_id = cw.id
           where cw.id = $1 and cp.user_id = $2 and cp.consent_status = 'granted' and cp.access_level <> 'revoked'`,
          [nextCaseId, user.id]
        );
        if (caseCheck.rows.length === 0) {
          return NextResponse.json(
            { ok: false, error: "Authorised CaseLink workspace not found." },
            { status: 403 }
          );
        }
      }
    }

    const nextCategory =
      body.category && ALLOWED_CATEGORIES.has(body.category)
        ? body.category
        : existing.category;
    const nextDescription =
      typeof body.description === "string"
        ? body.description.trim()
        : existing.description;

    const historyEntry: VaultHistoryEntry = {
      timestamp: new Date().toISOString(),
      actorId: user.id,
      actorName: user.fullName,
      action: "metadata_updated",
      note:
        body.note?.trim() ||
        `Updated metadata (category: ${nextCategory}${
          nextCaseId !== existing.case_id
            ? nextCaseId
              ? ", linked to CaseLink"
              : ", unlinked from CaseLink"
            : ""
        }). Original binary file remains untouched.`,
    };

    const updatedHistory = [
      ...(Array.isArray(existing.history) ? existing.history : []),
      historyEntry,
    ];

    await pool.query(
      `update evidence_vault_items
       set category = $1,
           description = $2,
           case_id = $3,
           history = $4::jsonb
       where id = $5 and user_id = $6`,
      [
        nextCategory,
        nextDescription,
        nextCaseId,
        JSON.stringify(updatedHistory),
        id,
        user.id,
      ]
    );

    return NextResponse.json({ ok: true, history: updatedHistory });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Failed to update evidence metadata." },
      { status: 400 }
    );
  }
}
