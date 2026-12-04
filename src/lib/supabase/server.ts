import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "./env";
import type { Database } from "./database.types";

/**
 * Cookie-aware server client. Every query made with this client runs as the
 * signed-in user, so RLS policies — not this module — decide which rows are
 * visible. Never pass a privileged key here.
 */
export async function createClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured. See .env.example.");

  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. Session refresh is performed
          // in proxy.ts or by a Server Action, never during render.
        }
      },
    },
  });
}

/** Returns the verified user or null. Uses getUser(), never getSession(). */
export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
}

/** Returns the verified user's DB-backed profile, or null. */
export async function getCurrentProfile() {
  const user = await getAuthenticatedUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_profile")
    .select("id, role, display_name, active")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data || !data.active) return null;
  return data;
}
