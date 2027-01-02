import { createHash, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { resolveOrganizationMembership } = await import(
    "@/(shared)/lib/organization-membership"
);
const { organizationMemberRepository } = await import(
    "@/(shared)/repositories/organization-member.repository"
);
const { organizationInvitationRepository } = await import(
    "@/(shared)/repositories/organization-invitation.repository"
);

const RUN_ID = randomUUID();
const DAY_MS = 86_400_000;
const PENDING_MAX = 20;

const usedProfileIds: string[] = [];
const usedOrganizationIds: string[] = [];

const sha256 = (value: string) =>
    createHash("sha256").update(value).digest("hex");

const db = () => getFirestoreAdmin();

async function livePerson(label: string): Promise<string> {
    const profileId = `emu-role-${label}-${RUN_ID}`;
    usedProfileIds.push(profileId);
    await db()
        .collection("user")
        .doc(profileId)
        .set({
            reference_id: `uid-${profileId}`,
            type: "common",
            createdAt: new Date(),
            updatedAt: new Date(),
            deletedAt: null,
        });
    return profileId;
}

async function homeOf(profileId: string): Promise<string> {
    const membership = await resolveOrganizationMembership(profileId);
    usedOrganizationIds.push(membership.organizationId);
    return membership.organizationId;
}

async function invite(
    organizationId: string,
    email: string,
    invitedByUserId: string
) {
    const token = randomUUID();
    const now = new Date();
    const id = sha256(`${organizationId}:${email}`);
    await organizationInvitationRepository.issue({
        id,
        organizationId,
        email,
        inviterEmail: `${invitedByUserId}@example.com`,
        invitedByUserId,
        tokenHash: sha256(token),
        now,
        expiresAt: new Date(now.getTime() + DAY_MS),
        resendNotBefore: new Date(now.getTime() - DAY_MS),
        pendingMax: PENDING_MAX,
    });
    return { id, tokenHash: sha256(token) };
}

async function teamOf(ownerLabel: string, ...memberLabels: string[]) {
    const owner = await livePerson(ownerLabel);
    const organizationId = await homeOf(owner);
    const members: string[] = [];
    for (const label of memberLabels) {
        const member = await livePerson(label);
        await homeOf(member);
        const email = `${member}@example.com`;
        const { tokenHash } = await invite(organizationId, email, owner);
        const accepted =
            await organizationInvitationRepository.acceptByTokenHash({
                tokenHash,
                userId: member,
                email,
                now: new Date(),
            });
        if (accepted.status !== "accepted") {
            throw new Error(`Joining the team answered ${accepted.status}`);
        }
        members.push(member);
    }
    return { owner, organizationId, members };
}

const change = (
    organizationId: string,
    actorUserId: string,
    targetUserId: string,
    role: "admin" | "member"
) =>
    organizationMemberRepository.changeRole({
        organizationId,
        actorUserId,
        targetUserId,
        role,
        now: new Date(),
    });

const transfer = (organizationId: string, from: string, to: string) =>
    organizationMemberRepository.transferOwnership({
        organizationId,
        fromUserId: from,
        toUserId: to,
        now: new Date(),
    });

const remove = (
    organizationId: string,
    actorUserId: string,
    targetUserId: string
) =>
    organizationMemberRepository.removeAsManager({
        organizationId,
        actorUserId,
        targetUserId,
    });

/** The role stored for each person, `undefined` for someone no longer in the team. */
async function rolesIn(organizationId: string) {
    const members = await db()
        .collection("organizationMember")
        .where("organizationId", "==", organizationId)
        .get();
    return Object.fromEntries(
        members.docs.map((docSnap) => [docSnap.id, docSnap.get("role")])
    );
}

afterAll(async () => {
    const deletions: Promise<unknown>[] = [];
    for (const organizationId of usedOrganizationIds) {
        const invitations = await db()
            .collection("organizationInvitation")
            .where("organizationId", "==", organizationId)
            .get();
        deletions.push(
            ...invitations.docs.map((docSnap) => docSnap.ref.delete()),
            db().collection("organization").doc(organizationId).delete()
        );
    }
    for (const profileId of usedProfileIds) {
        deletions.push(
            db().collection("organizationMember").doc(profileId).delete(),
            db().collection("user").doc(profileId).delete()
        );
    }
    await Promise.all(deletions);
});

describe("organization roles against the Firestore emulator", () => {
    it("is read back by the next membership resolution", async () => {
        const { owner, organizationId, members } = await teamOf(
            "read-owner",
            "read-member"
        );
        const [member] = members as [string];

        await change(organizationId, owner, member, "admin");
        expect((await resolveOrganizationMembership(member)).role).toBe(
            "admin"
        );

        await change(organizationId, owner, member, "member");
        expect((await resolveOrganizationMembership(member)).role).toBe(
            "member"
        );
    });

    it("never lets a demoted admin remove after the demotion landed", async () => {
        const { owner, organizationId, members } = await teamOf(
            "demote-owner",
            "demote-admin",
            "demote-target"
        );
        const [admin, target] = members as [string, string];
        await change(organizationId, owner, admin, "admin");

        const [, removed] = await Promise.all([
            change(organizationId, owner, admin, "member"),
            remove(organizationId, admin, target),
        ]);

        const roles = await rolesIn(organizationId);
        expect(roles[admin]).toBe("member");
        expect(["removed", "forbidden"]).toContain(removed);
        expect(roles[target]).toBe(
            removed === "removed" ? undefined : "member"
        );
    });

    it("never lets an admin remove a member who was promoted first", async () => {
        const { owner, organizationId, members } = await teamOf(
            "promote-owner",
            "promote-admin",
            "promote-target"
        );
        const [admin, target] = members as [string, string];
        await change(organizationId, owner, admin, "admin");

        const [promoted, removed] = await Promise.all([
            change(organizationId, owner, target, "admin"),
            remove(organizationId, admin, target),
        ]);

        const roles = await rolesIn(organizationId);
        if (removed === "removed") {
            expect(promoted.status).toBe("not-member");
            expect(roles[target]).toBeUndefined();
        } else {
            expect(removed).toBe("admin-target");
            expect(roles[target]).toBe("admin");
        }
    });

    it("keeps one owner when a promotion races the transfer to the same person", async () => {
        const { owner, organizationId, members } = await teamOf(
            "race-owner",
            "race-target"
        );
        const [target] = members as [string];

        const [promoted, transferred] = await Promise.all([
            change(organizationId, owner, target, "admin"),
            transfer(organizationId, owner, target),
        ]);

        expect(transferred.status).toBe("transferred");
        expect(["changed", "forbidden"]).toContain(promoted.status);
        expect(await rolesIn(organizationId)).toEqual({
            [owner]: "member",
            [target]: "owner",
        });
    });

    it("transfers to an admin, and the previous owner can no longer promote", async () => {
        const { owner, organizationId, members } = await teamOf(
            "hand-owner",
            "hand-admin",
            "hand-other",
            "hand-member"
        );
        const [admin, other, member] = members as [string, string, string];
        await change(organizationId, owner, admin, "admin");
        await change(organizationId, owner, other, "admin");

        await transfer(organizationId, owner, admin);
        const late = await change(organizationId, owner, member, "admin");

        expect(late.status).toBe("forbidden");
        expect(await rolesIn(organizationId)).toEqual({
            [owner]: "member",
            [admin]: "owner",
            [other]: "admin",
            [member]: "member",
        });
    });

    it("clears the sender's address from their invitations only, keeping them", async () => {
        const { owner, organizationId } = await teamOf("mail-owner");
        const sender = `emu-role-sender-${RUN_ID}`;
        const sent = await invite(organizationId, `a-${RUN_ID}@x.com`, sender);
        const other = await invite(organizationId, `b-${RUN_ID}@x.com`, owner);
        const stored = (id: string) =>
            db().collection("organizationInvitation").doc(id).get();

        await organizationInvitationRepository.clearInviterEmail(sender);

        const [cleared, untouched] = await Promise.all([
            stored(sent.id),
            stored(other.id),
        ]);
        expect(cleared.exists).toBe(true);
        expect(cleared.get("inviterEmail")).toBeNull();
        expect(cleared.get("invitedByUserId")).toBe(sender);
        expect(untouched.get("inviterEmail")).toBe(`${owner}@example.com`);
    });
});
