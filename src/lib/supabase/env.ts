type SupabaseConfig = { url: string; key: string };

/**
 * Returns the public Supabase configuration, or null when the project has not
 * been configured. There is deliberately no service-role/secret key here:
 * ordinary application traffic must use the authenticated user's context so
 * that Row Level Security is the authorization boundary.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  // Backwards-compatible name used by older Supabase projects. This key is
  // still public and is never an authorization mechanism by itself.
  const fallbackKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const key = publishableKey ?? fallbackKey;
  if (!url || !key) return null;
  return { url, key };
}
