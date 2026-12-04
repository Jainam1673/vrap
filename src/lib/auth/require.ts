import { getCurrentProfile } from "@/lib/supabase/server";
import { assertCan, type Permission } from "@/lib/domain/authz";
import type { Role } from "@/lib/domain/authz";
import { redirect } from "next/navigation";

export type Session = { userId: string; role: Role; displayName: string };

/**
 * Server-side authorization guard. UI hiding is never used as authorization:
 * every protected mutation calls this before touching data.
 */
export async function requireSession(permission?: Permission): Promise<Session> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (permission) assertCan(profile.role, permission);
  return {
    userId: profile.id,
    role: profile.role,
    displayName: profile.display_name,
  };
}

export async function requirePermission(permission: Permission): Promise<void> {
  await requireSession(permission);
}

export function isVendorRepresentative(role: Role): boolean {
  return role === "vendor_representative";
}
