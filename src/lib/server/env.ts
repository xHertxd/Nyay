export async function getRuntimeEnv(name: string): Promise<string | undefined> {
  if (process.env[name]) return process.env[name];
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = await getCloudflareContext({ async: true });
    const val = (ctx?.env as unknown as Record<string, unknown> | undefined)?.[name];
    if (typeof val === "string" && val.length > 0) {
      process.env[name] = val;
      return val;
    }
  } catch {
    // Running outside OpenNext Cloudflare runtime (e.g. next dev / Node)
  }
  return undefined;
}
