import { describe, expect, it } from "vitest";
import { canModifyUserRole } from "@/lib/admin-policy";

describe("canModifyUserRole", () => {
  it("blocks an admin from demoting themselves", () => {
    const res = canModifyUserRole({
      actorUserId: "u-1",
      targetUserId: "u-1",
      targetEmail: "co-admin@example.com",
      nextRole: "user",
      primaryAdminEmail: "owner@example.com",
    });
    expect(res).toEqual({ allowed: false, reason: "SELF_DEMOTION" });
  });

  it("blocks demoting the primary ADMIN_EMAIL account (case-insensitive)", () => {
    const res = canModifyUserRole({
      actorUserId: "u-2",
      targetUserId: "u-1",
      targetEmail: "Owner@Example.com",
      nextRole: "user",
      primaryAdminEmail: "owner@example.com",
    });
    expect(res).toEqual({ allowed: false, reason: "PRIMARY_ADMIN_PROTECTED" });
  });

  it("allows promoting a regular user to admin", () => {
    const res = canModifyUserRole({
      actorUserId: "u-1",
      targetUserId: "u-2",
      targetEmail: "member@example.com",
      nextRole: "admin",
      primaryAdminEmail: "owner@example.com",
    });
    expect(res).toEqual({ allowed: true });
  });

  it("allows demoting a non-primary co-admin", () => {
    const res = canModifyUserRole({
      actorUserId: "u-1",
      targetUserId: "u-2",
      targetEmail: "co-admin@example.com",
      nextRole: "user",
      primaryAdminEmail: "owner@example.com",
    });
    expect(res).toEqual({ allowed: true });
  });

  it("allows keeping own role as admin", () => {
    const res = canModifyUserRole({
      actorUserId: "u-1",
      targetUserId: "u-1",
      targetEmail: "owner@example.com",
      nextRole: "admin",
      primaryAdminEmail: "owner@example.com",
    });
    expect(res).toEqual({ allowed: true });
  });
});
