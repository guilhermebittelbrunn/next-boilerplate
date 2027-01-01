import { describe, expect, it } from "vitest";
import { organizationRoleOf } from "@/(shared)/mappers/organization-member.mapper";

describe("organizationRoleOf", () => {
    it.each([
        ["owner", "owner"],
        ["admin", "admin"],
        ["member", "member"],
        ["superuser", "member"],
        ["ADMIN", "member"],
        [undefined, "member"],
    ])("reads %j as %s", (stored, role) => {
        expect(organizationRoleOf(stored)).toBe(role);
    });
});
