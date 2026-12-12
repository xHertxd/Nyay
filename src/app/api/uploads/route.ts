import { NextResponse } from "next/server";
import { getDbPool, persistUploadFileToVolume } from "@/lib/db";

export async function GET() {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ connected: false, files: [] });
  }

  try {
    const res = await pool.query(`
      select id, owner_user_id, case_id, purpose, file_name, mime_type,
             size_bytes, category, preview_text, data_url, deleted_at, created_at
      from uploaded_files
      where purpose = 'case_attachment' and deleted_at is null
      order by created_at desc
    `);
    return NextResponse.json({
      connected: true,
      files: res.rows,
    });
  } catch {
    return NextResponse.json({ connected: false, files: [] });
  }
}

export async function POST(request: Request) {
  const pool = await getDbPool();
  if (!pool) {
    return NextResponse.json({ persisted: false });
  }

  try {
    const body = (await request.json()) as {
      id: string;
      ownerUserId: string;
      caseId: string;
      fileName: string;
      category: string;
      mimeType: string;
      sizeBytes: number;
      previewText?: string;
      dataUrl?: string;
    };

    const storagePath = await persistUploadFileToVolume({
      fileId: body.id,
      fileName: body.fileName,
      dataUrl: body.dataUrl,
      previewText: body.previewText,
    });

    await pool.query(
      `insert into uploaded_files (
        id, owner_user_id, case_id, purpose, file_name, mime_type, size_bytes,
        storage_path, category, preview_text, data_url
      ) values ($1,$2,$3,'case_attachment',$4,$5,$6,$7,$8,$9,$10)
      on conflict (id) do nothing`,
      [
        body.id,
        body.ownerUserId,
        body.caseId,
        body.fileName,
        body.mimeType,
        body.sizeBytes,
        storagePath,
        body.category,
        body.previewText ?? null,
        body.dataUrl ?? null,
      ]
    );

    return NextResponse.json({ persisted: true, storagePath });
  } catch {
    return NextResponse.json({ persisted: false }, { status: 500 });
  }
}
