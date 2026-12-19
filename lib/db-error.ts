/**
 * Resolves the Postgres connection string across standard and Vercel Supabase integration env names.
 */
export function getDatabaseConnectionString(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
  ];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (trimmed) return trimmed;
  }
  return undefined;
}

/**
 * Maps server-side database or auth errors to safe, actionable diagnostics
 * without leaking credentials or raw connection strings to the client.
 */
export function describeServerError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const lower = raw.toLowerCase();

  if (!getDatabaseConnectionString()) {
    return "DATABASE_URL is not configured on the server.";
  }
  if (
    lower.includes("self-signed certificate") ||
    lower.includes("certificate") ||
    code === "SELF_SIGNED_CERT_IN_CHAIN"
  ) {
    return "Database TLS certificate verification failed. Check DATABASE_URL SSL parameters (for Supabase pooler, ensure uselibpqcompat=true or the Supabase root CA is configured).";
  }
  if (
    lower.includes("tenant or user not found") ||
    lower.includes("can't reach database") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout") ||
    lower.includes("enotfound") ||
    lower.includes("connection terminated") ||
    lower.includes("timeout") ||
    code === "P1001" ||
    code === "P1002"
  ) {
    return "Could not connect to PostgreSQL. If you are using Supabase free tier, check that your project is active (not paused) and that DATABASE_URL is correct.";
  }
  if (
    lower.includes("does not exist") ||
    code === "P2021" ||
    code === "P2022"
  ) {
    return "Database schema is out of date. Run `npx prisma migrate deploy` against your database.";
  }
  return "A server error occurred while loading your data. Check your server logs and environment variables.";
}
