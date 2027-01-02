import type { AssignableOrganizationRole } from "@repo/sdk/src/types";
import {
    type DocumentSnapshot,
    type Query,
    Timestamp,
} from "firebase-admin/firestore";
import db from "../infra/database";
import { isAlreadyExistsError } from "../infra/firestore-errors";
import {
    decidePlanLimitNotice,
    type PlanLimitNoticeState,
} from "../lib/plan-limit-notice-state";
import type { PlanLimitedResource } from "../lib/plan-limits";
import {
    type OrganizationMemberRecord,
    organizationMemberMapper,
    organizationRoleOf,
} from "../mappers/organization-member.mapper";
import { BaseRepository } from "./base.repository";
import { organizationRepository } from "./organization.repository";

/**
 * A transaction reads through document references, not through the other repositories,
 * so the ownership transfer names the collections it has to check on its own.
 */
const ORGANIZATION_COLLECTION = "organization";
const USER_COLLECTION = "user";

export type OwnerMembershipInput = {
    userId: string;
    /** The home organization to rejoin, or `null` to create one in the same batch. */
    organizationId: string | null;
};

export type RemoveMembershipOutcome = "removed" | "not-member" | "owner";

export type ManagedRemovalInput = {
    organizationId: string;
    actorUserId: string;
    targetUserId: string;
};

export type ManagedRemovalOutcome =
    | "removed"
    | "forbidden"
    | "not-member"
    | "owner"
    | "admin-target";

export type ChangeRoleInput = {
    organizationId: string;
    actorUserId: string;
    targetUserId: string;
    role: AssignableOrganizationRole;
    now: Date;
};

export type ChangeRoleOutcome =
    | { status: "changed"; targetReferenceId: string | null }
    | { status: "unchanged" }
    | { status: "forbidden" }
    | { status: "not-member" }
    | { status: "target-owner" }
    | { status: "target-archived" };

export type TransferOwnershipInput = {
    organizationId: string;
    fromUserId: string;
    toUserId: string;
    now: Date;
};

export type TransferOwnershipOutcome =
    | { status: "transferred"; targetReferenceId: string | null }
    | { status: "forbidden" }
    | { status: "not-member" }
    | { status: "target-archived" };

function isLive(snapshot: DocumentSnapshot): boolean {
    return snapshot.exists && snapshot.get("deletedAt") == null;
}

/** The role held in this organization, or `null` for someone who is not in it. */
function roleIn(membership: DocumentSnapshot, organizationId: string) {
    return isLive(membership) &&
        membership.get("organizationId") === organizationId
        ? organizationRoleOf(membership.get("role"))
        : null;
}

function stringOrNull(value: unknown): string | null {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function toNoticeState(value: unknown): PlanLimitNoticeState | null {
    const stored = value as Record<string, unknown> | null | undefined;
    if (
        typeof stored?.limit !== "number" ||
        !(stored.notifiedAt instanceof Timestamp)
    ) {
        return null;
    }
    return {
        limit: stored.limit,
        notifiedAt: stored.notifiedAt.toDate(),
        rearmed: stored.rearmed === true,
    };
}

class OrganizationMemberRepository extends BaseRepository<OrganizationMemberRecord> {
    constructor() {
        super(db, "organizationMember", organizationMemberMapper);
    }

    private ofOrganization(organizationId: string): Query {
        return this.db
            .collection(this.table)
            .where("organizationId", "==", organizationId);
    }

    findByUserId(profileId: string): Promise<OrganizationMemberRecord | null> {
        return this.findById(profileId);
    }

    /**
     * `create()` on every document of the batch, never `set()`: two first requests racing
     * would otherwise both land, the second overwriting the membership and leaving an
     * organization nobody belongs to. The loser gets `null` and reads what the winner wrote.
     */
    async createOwnerMembership(
        input: OwnerMembershipInput,
        at: Date = new Date()
    ): Promise<OrganizationMemberRecord | null> {
        const batch = this.db.batch();
        const organizationId =
            input.organizationId ??
            organizationRepository.stageCreation(batch, input.userId, at);

        const document = {
            organizationId,
            userId: input.userId,
            role: "owner",
            joinedAt: at,
            legacyClaimPending: true,
            createdAt: at,
            updatedAt: at,
            deletedAt: null,
        };
        batch.create(
            this.db.collection(this.table).doc(input.userId),
            document
        );

        try {
            await batch.commit();
        } catch (error) {
            if (isAlreadyExistsError(error)) {
                return null;
            }
            throw error;
        }

        return this.toDTO(input.userId, document);
    }

    async clearLegacyClaim(profileId: string): Promise<void> {
        await this.db
            .collection(this.table)
            .doc(profileId)
            .update({ legacyClaimPending: false });
    }

    /** `true` when this call is the one that has to send the notice. */
    claimPlanLimitNotice({
        userId,
        organizationId,
        resource,
        limit,
        crossed,
        now,
    }: {
        userId: string;
        organizationId: string;
        resource: PlanLimitedResource;
        limit: number;
        crossed: boolean;
        now: Date;
    }): Promise<boolean> {
        const ref = this.db.collection(this.table).doc(userId);
        const field = `planLimitNotices.${resource}`;

        return this.db.runTransaction(async (tx) => {
            const current = await tx.get(ref);
            if (current.get("organizationId") !== organizationId) {
                return false;
            }
            const decision = decidePlanLimitNotice(
                toNoticeState(current.get(field)),
                { limit, crossed, now }
            );
            if (decision === "notify") {
                tx.update(ref, { [field]: { limit, notifiedAt: now } });
            } else if (decision === "rearm") {
                tx.update(ref, { [`${field}.rearmed`]: true });
            }
            return decision === "notify";
        });
    }

    /** Single-field query; an organization holds a handful of people, so no page is needed. */
    async listByOrganization(
        organizationId: string
    ): Promise<OrganizationMemberRecord[]> {
        const snapshot = await this.ofOrganization(organizationId).get();
        return snapshot.docs
            .filter((docSnap) => docSnap.data().deletedAt == null)
            .map((docSnap) =>
                this.toDTO(
                    docSnap.id,
                    docSnap.data() as Record<string, unknown>
                )
            );
    }

    async findInOrganization(
        profileId: string,
        organizationId: string
    ): Promise<OrganizationMemberRecord | null> {
        const membership = await this.findById(profileId);
        return membership && membership.organizationId === organizationId
            ? membership
            : null;
    }

    /**
     * Removed for good rather than soft-deleted: the resolver recreates the membership with
     * `create()`, which a document left in place would refuse forever. Read and deleted in
     * one transaction, so a person who moved to another organization since the caller
     * looked is not taken out of that one, and a person who became the owner since then
     * is not removed: the organization would be left with nobody to manage it.
     */
    remove(
        profileId: string,
        organizationId: string
    ): Promise<RemoveMembershipOutcome> {
        const ref = this.db.collection(this.table).doc(profileId);

        return this.db.runTransaction(async (tx) => {
            const current = await tx.get(ref);
            if (current.get("organizationId") !== organizationId) {
                return "not-member";
            }
            if (current.get("role") === "owner") {
                return "owner";
            }
            tx.delete(ref);
            return "removed";
        });
    }

    /**
     * Removal of somebody else. Both roles are read in the transaction that deletes, so a
     * demotion or a promotion landing at the same time is seen before anything is removed.
     * The actor comes first: whoever lost the role learns nothing about the target.
     */
    removeAsManager(
        input: ManagedRemovalInput
    ): Promise<ManagedRemovalOutcome> {
        const members = this.db.collection(this.table);
        const targetRef = members.doc(input.targetUserId);

        return this.db.runTransaction(
            async (tx): Promise<ManagedRemovalOutcome> => {
                const [actor, target] = await Promise.all([
                    tx.get(members.doc(input.actorUserId)),
                    tx.get(targetRef),
                ]);
                const actorRole = roleIn(actor, input.organizationId);
                if (actorRole !== "owner" && actorRole !== "admin") {
                    return "forbidden";
                }
                const targetRole = roleIn(target, input.organizationId);
                if (targetRole === null) {
                    return "not-member";
                }
                if (targetRole === "owner") {
                    return "owner";
                }
                if (targetRole === "admin" && actorRole !== "owner") {
                    return "admin-target";
                }
                tx.delete(targetRef);
                return "removed";
            }
        );
    }

    /**
     * Never writes `owner` nor touches the owner's membership, so it cannot create a second
     * owner or leave none. Refusals come in order of authority, target, then state.
     */
    changeRole(input: ChangeRoleInput): Promise<ChangeRoleOutcome> {
        const members = this.db.collection(this.table);
        const targetRef = members.doc(input.targetUserId);
        const targetProfileRef = this.db
            .collection(USER_COLLECTION)
            .doc(input.targetUserId);

        return this.db.runTransaction(
            async (tx): Promise<ChangeRoleOutcome> => {
                const [actor, target, targetProfile] = await Promise.all([
                    tx.get(members.doc(input.actorUserId)),
                    tx.get(targetRef),
                    tx.get(targetProfileRef),
                ]);
                if (roleIn(actor, input.organizationId) !== "owner") {
                    return { status: "forbidden" };
                }
                const targetRole = roleIn(target, input.organizationId);
                if (targetRole === null) {
                    return { status: "not-member" };
                }
                if (targetRole === "owner") {
                    return { status: "target-owner" };
                }
                if (targetRole === input.role) {
                    return { status: "unchanged" };
                }
                // Taking authority away from a deactivated account is always accepted.
                if (input.role === "admin" && !isLive(targetProfile)) {
                    return { status: "target-archived" };
                }

                tx.update(targetRef, {
                    role: input.role,
                    updatedAt: input.now,
                });
                return {
                    status: "changed",
                    targetReferenceId: stringOrNull(
                        targetProfile.get("reference_id")
                    ),
                };
            }
        );
    }

    /**
     * Swaps the owner of the organization and both roles in one transaction, with every
     * document read before the first write. Two transfers racing from the same owner end
     * with one owner: the second rereads the first one's writes and is no longer allowed.
     * Refusals come in order of authority, then target, so whoever stopped being the owner
     * learns nothing about the person they named.
     */
    transferOwnership(
        input: TransferOwnershipInput
    ): Promise<TransferOwnershipOutcome> {
        const organizationRef = this.db
            .collection(ORGANIZATION_COLLECTION)
            .doc(input.organizationId);
        const fromRef = this.db.collection(this.table).doc(input.fromUserId);
        const toRef = this.db.collection(this.table).doc(input.toUserId);
        const targetProfileRef = this.db
            .collection(USER_COLLECTION)
            .doc(input.toUserId);

        return this.db.runTransaction(
            async (tx): Promise<TransferOwnershipOutcome> => {
                const [organization, from, to, targetProfile] = await tx.getAll(
                    organizationRef,
                    fromRef,
                    toRef,
                    targetProfileRef
                );

                const stillOwner =
                    isLive(organization) &&
                    organization.get("ownerUserId") === input.fromUserId &&
                    isLive(from) &&
                    from.get("organizationId") === input.organizationId &&
                    from.get("role") === "owner";
                if (!stillOwner) {
                    return { status: "forbidden" };
                }

                if (
                    !(
                        isLive(to) &&
                        to.get("organizationId") === input.organizationId
                    )
                ) {
                    return { status: "not-member" };
                }
                if (!isLive(targetProfile)) {
                    return { status: "target-archived" };
                }

                tx.update(organizationRef, {
                    ownerUserId: input.toUserId,
                    updatedAt: input.now,
                });
                tx.update(fromRef, { role: "member", updatedAt: input.now });
                tx.update(toRef, { role: "owner", updatedAt: input.now });

                return {
                    status: "transferred",
                    targetReferenceId: stringOrNull(
                        targetProfile.get("reference_id")
                    ),
                };
            }
        );
    }

    purgeByOrganization(organizationId: string): Promise<number> {
        return this.purgeAll(this.ofOrganization(organizationId));
    }
}

export const organizationMemberRepository = new OrganizationMemberRepository();
