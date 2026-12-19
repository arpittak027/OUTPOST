import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

function isConfiguredUrl(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.hostname !== "dummy.supabase.co"
    );
  } catch {
    return false;
  }
}

// Browser client, used only for Realtime channels — all data access still goes through Prisma.
// Returns null when Supabase Realtime env vars are unconfigured so local/offline docs still work.
export const supabase: SupabaseClient | null =
  isConfiguredUrl(supabaseUrl) && supabaseKey && supabaseKey !== "sb_publishable_dummy"
    ? createClient(supabaseUrl, supabaseKey)
    : null;
