import type { UserRole } from "@/types/database";

export type RoleModificationBlockReason =
  | "SELF_DEMOTION"
  | "PRIMARY_ADMIN_PROTECTED";

export interface ModifyUserRoleCheckParams {
  actorUserId: string;
  targetUserId: string;
  targetEmail: string;
  nextRole: UserRole;
  primaryAdminEmail: string | null;
}

/**
 * Pure policy check for admin role updates.
 * Prevents an admin from demoting themselves or the primary `ADMIN_EMAIL` account.
 */
export function canModifyUserRole(
  params: ModifyUserRoleCheckParams
): { allowed: true } | { allowed: false; reason: RoleModificationBlockReason } {
  const normalizedTarget = params.targetEmail.trim().toLowerCase();
  const normalizedPrimary = params.primaryAdminEmail?.trim().toLowerCase() ?? "";

  if (
    params.actorUserId === params.targetUserId &&
    params.nextRole !== "admin"
  ) {
    return { allowed: false, reason: "SELF_DEMOTION" };
  }

  if (
    normalizedPrimary &&
    normalizedTarget === normalizedPrimary &&
    params.nextRole !== "admin"
  ) {
    return { allowed: false, reason: "PRIMARY_ADMIN_PROTECTED" };
  }

  return { allowed: true };
}
