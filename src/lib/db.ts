import type { Pool } from "pg";

let cachedPool: Pool | null = null;

export async function getDbPool(): Promise<Pool | null> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  try {
    if (!cachedPool) {
      const { Pool: PgPool } = await import("pg");
      const isLocalHost =
        connectionString.includes("localhost") ||
        connectionString.includes("127.0.0.1") ||
        connectionString.includes("@db:");
      const normalizedUrl = isLocalHost
        ? connectionString
        : connectionString.replace(/[?&]sslmode=[^&]+/i, (m) =>
            m.startsWith("?") ? "?" : ""
          ).replace(/\?$/, "");
      cachedPool = new PgPool({
        connectionString: normalizedUrl,
        ssl: isLocalHost ? undefined : { rejectUnauthorized: false },
        max: 5,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 8000,
      });
    }
    return cachedPool;
  } catch {
    return null;
  }
}

export async function persistUploadFileToVolume(input: {
  fileId: string;
  fileName: string;
  dataUrl?: string;
  previewText?: string;
}): Promise<string | null> {
  const uploadDir = process.env.UPLOAD_DIR;
  if (!uploadDir) return null;

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    await fs.mkdir(uploadDir, { recursive: true });
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const targetPath = path.join(uploadDir, `${input.fileId}_${safeName}`);

    if (input.dataUrl && input.dataUrl.includes(",")) {
      const base64 = input.dataUrl.split(",")[1] ?? "";
      await fs.writeFile(targetPath, Buffer.from(base64, "base64"));
    } else {
      await fs.writeFile(
        targetPath,
        input.previewText || `Uploaded file: ${input.fileName}`,
        "utf8"
      );
    }
    return targetPath;
  } catch {
    return null;
  }
}
