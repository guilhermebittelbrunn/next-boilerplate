import { getAuthInstance } from "@repo/auth/server";
import type {
    BillingSubscriberDTO,
    CheckoutPaymentState,
    EntitlementsState,
    PlanInterval,
    SignupOrigin,
    SubscriptionState,
    UserActivitySummaryDTO,
    UserDTO,
    UserSummaryDTO,
    UserWithAuthDTO,
} from "@repo/sdk/src/types";
import { LIVE_SUBSCRIPTION_STATUSES, UserType } from "@repo/sdk/src/types";
import type { UserRecord } from "firebase-admin/auth";
import { FieldPath } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    ACTIVE_WINDOW_DAYS,
    ACTIVITY_WINDOW_MINUTES,
    type ActivityRange,
    buildActivityRecencyRanges,
    INACTIVE_AFTER_DAYS,
} from "../lib/activity-windows";
import {
    decideEntitlementsWrite,
    decideSubscriptionWrite,
} from "../lib/billing-state";
import { decideCheckoutPaymentWrite } from "../lib/checkout-payment-state";
import type { OnboardingTransition } from "../lib/onboarding";
import {
    mergeAuthAndFirestore,
    serializeFirestoreData,
    userMapper,
} from "../mappers/user.mapper";
import {
    BaseRepository,
    type PageRequest,
    type RepositoryPage,
} from "./base.repository";

export type LivePlanCount = {
    priceId: string | null;
    productId: string | null;
    interval: PlanInterval | null;
    intervalCount: number | null;
    count: number;
};

const NO_PRICE_KEY = "";

function stringOrNull(value: unknown): string | null {
    return typeof value === "string" && value.length > 0 ? value : null;
}

class UserRepository extends BaseRepository<UserDTO> {
    constructor() {
        super(db, "user", userMapper);
    }

    async findByReferenceId(referenceId: string): Promise<UserDTO | null> {
        const querySnapshot = await this.db
            .collection(this.table)
            .where("reference_id", "==", referenceId)
            .where("deletedAt", "==", null)
            .get();

        if (querySnapshot.docs.length === 0) {
            return null;
        }

        const [first] = querySnapshot.docs;
        return this.toDTO(first.id, first.data());
    }

    /**
     * A single-field query, so the automatic index serves it. The archived check runs in
     * memory because a uid maps to one profile, rarely two.
     */
    async hasArchivedProfile(referenceId: string): Promise<boolean> {
        const querySnapshot = await this.db
            .collection(this.table)
            .where("reference_id", "==", referenceId)
            .select("deletedAt")
            .get();

        return querySnapshot.docs.some(
            (docSnap) => docSnap.data().deletedAt != null
        );
    }

    /**
     * A single-field query, so the automatic index serves it. The soft-delete filter runs
     * in memory: adding it to the query would demand a composite index, and a customer
     * maps to one profile, rarely two.
     */
    async findByStripeCustomerId(customerId: string): Promise<UserDTO | null> {
        const querySnapshot = await this.db
            .collection(this.table)
            .where("stripeCustomerId", "==", customerId)
            .get();

        const live = querySnapshot.docs.find(
            (docSnap) => docSnap.data().deletedAt == null
        );

        return live ? this.toDTO(live.id, live.data()) : null;
    }

    async linkStripeCustomer(id: string, customerId: string): Promise<void> {
        await this.update({ id, stripeCustomerId: customerId });
    }

    /**
     * Read and write inside one transaction, so two writers racing on the same profile
     * cannot both pass the ordering check against the same stored snapshot. `previous` is
     * the value read inside that transaction: only the first of two racing writers sees the
     * profile without the subscription, so notices and audit facts derived from it are not
     * counted twice.
     */
    applySubscriptionState(
        id: string,
        next: SubscriptionState,
        eventType: string
    ): Promise<{
        result: "applied" | "skipped" | "missing";
        previous: unknown;
    }> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) {
                return { result: "missing", previous: null };
            }

            const previous: unknown = snapshot.data()?.subscription ?? null;
            const decision = decideSubscriptionWrite(previous, next, eventType);
            if (decision.kind === "skip") {
                return { result: "skipped", previous };
            }

            transaction.update(ref, {
                subscription: next,
                updatedAt: new Date(),
            });
            return { result: "applied", previous };
        });
    }

    /**
     * Decides and writes inside one transaction: two tabs finishing the same step would
     * otherwise both advance from the snapshot the guard read, and both record completion.
     * `decide` may run more than once when Firestore retries the transaction.
     */
    advanceOnboarding(
        id: string,
        decide: (stored: unknown) => OnboardingTransition
    ): Promise<{ stored: unknown; transition: OnboardingTransition } | null> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) {
                return null;
            }

            const stored = snapshot.data()?.onboarding;
            const transition = decide(stored);
            if (transition.kind === "advanced") {
                transaction.update(ref, {
                    onboarding: transition.state,
                    updatedAt: new Date(),
                });
            }
            return { stored, transition };
        });
    }

    /** Writes only on a profile with no origin yet and created since `createdSince`. */
    fillSignupOrigin(
        id: string,
        signupOrigin: SignupOrigin,
        createdSince: Date
    ): Promise<"filled" | "skipped"> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const data = (await transaction.get(ref)).data();
            const createdAt = data?.createdAt?.toDate?.() ?? data?.createdAt;
            if (
                !data ||
                data.signupOrigin ||
                !(createdAt instanceof Date && createdAt >= createdSince)
            ) {
                return "skipped";
            }

            transaction.update(ref, { signupOrigin, updatedAt: new Date() });
            return "filled";
        });
    }

    /** Same transaction shape as `applySubscriptionState`, for the same race. */
    applyEntitlementsState(
        id: string,
        next: EntitlementsState
    ): Promise<"applied" | "skipped" | "missing"> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) {
                return "missing";
            }

            const decision = decideEntitlementsWrite(
                snapshot.data()?.entitlements,
                next
            );
            if (decision.kind === "skip") {
                return "skipped";
            }

            transaction.update(ref, {
                entitlements: next,
                updatedAt: new Date(),
            });
            return "applied";
        });
    }

    /** Same transaction shape as `applySubscriptionState`, for the same race. */
    applyCheckoutPaymentState(
        id: string,
        next: CheckoutPaymentState
    ): Promise<"applied" | "skipped" | "missing"> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) {
                return "missing";
            }

            const decision = decideCheckoutPaymentWrite(
                snapshot.data()?.checkoutPayment,
                next
            );
            if (decision.kind === "skip") {
                return "skipped";
            }

            transaction.update(ref, {
                checkoutPayment: next,
                updatedAt: new Date(),
            });
            return "applied";
        });
    }

    /**
     * Kept out of `BaseRepository.update` on purpose: that one stamps `updatedAt` alongside
     * whatever it writes, and an access is not an edit of the profile.
     */
    async touchLastAccess(id: string, at: Date): Promise<void> {
        await this.db
            .collection(this.table)
            .doc(id)
            .update({ lastAccessAt: at });
    }

    /**
     * Written with a dotted path and without `updatedAt`: recording a delivery is not an
     * edit of the profile.
     */
    async markWelcomeSent(id: string): Promise<void> {
        await this.db
            .collection(this.table)
            .doc(id)
            .update({ "lifecycleEmails.welcome": "sent" });
    }

    /**
     * One page of live profiles whose last access falls in `[from, to)`, oldest first.
     * Served by the existing `(deletedAt, lastAccessAt)` index.
     */
    async listReengagementCandidates(input: {
        from: Date;
        to: Date;
        startAfterId: string | null;
        startAfterAccess: Date | null;
        limit: number;
    }): Promise<UserDTO[]> {
        let query = this.db
            .collection(this.table)
            .where("deletedAt", "==", null)
            .where("lastAccessAt", ">=", input.from)
            .where("lastAccessAt", "<", input.to)
            .orderBy("lastAccessAt")
            .orderBy(FieldPath.documentId())
            .select(
                "type",
                "reference_id",
                "preferences",
                "lifecycleEmails",
                "lastAccessAt"
            );

        if (input.startAfterId && input.startAfterAccess) {
            query = query.startAfter(
                input.startAfterAccess,
                input.startAfterId
            );
        }

        const snapshot = await query.limit(input.limit).get();
        return snapshot.docs.map((docSnap) =>
            this.toDTO(docSnap.id, docSnap.data())
        );
    }

    /**
     * Re-reads the profile and repeats the eligibility rule before stamping the send, so two
     * overlapping runs of the job do not email the same person twice. Answers the previous
     * stamp, which `releaseReengagementEmail` puts back when the send fails, or `false`
     * when the profile is no longer due. `isDue` may run more than once when Firestore
     * retries the transaction.
     */
    claimReengagementEmail(
        id: string,
        now: Date,
        isDue: (profile: UserDTO) => boolean
    ): Promise<{ previous: unknown } | false> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            if (!snapshot.exists) {
                return false;
            }
            const profile = this.toDTO(snapshot.id, snapshot.data() ?? {});
            if (profile.deletedAt || !isDue(profile)) {
                return false;
            }
            const previous =
                snapshot.data()?.lifecycleEmails?.reengagementSentAt ?? null;
            transaction.update(ref, {
                "lifecycleEmails.reengagementSentAt": now,
            });
            return { previous };
        });
    }

    async releaseReengagementEmail(
        id: string,
        previous: unknown
    ): Promise<void> {
        await this.db
            .collection(this.table)
            .doc(id)
            .update({ "lifecycleEmails.reengagementSentAt": previous ?? null });
    }

    /** Dotted path: the rest of the preferences map stays as stored. */
    async setReengagementEmails(id: string, enabled: boolean): Promise<void> {
        await this.db.collection(this.table).doc(id).update({
            "preferences.reengagementEmails": enabled,
            updatedAt: new Date(),
        });
    }

    /**
     * Erases the profile document. The soft delete the admin listing performs keeps the
     * phone, the avatar reference, the preferences and the last access inside it, which
     * is exactly what a request for erasure asks to be gone.
     */
    purgeProfile(id: string): Promise<void> {
        return this.purge(id);
    }

    /**
     * Profiles whose Auth account is gone are dropped after the page is read, so a page may
     * come back short, or even empty, and still carry a cursor.
     */
    async listPage(
        filter: { type?: UserType },
        page: PageRequest
    ): Promise<RepositoryPage<UserWithAuthDTO>> {
        let query = this.db
            .collection(this.table)
            .where("deletedAt", "==", null);
        if (filter.type) {
            query = query.where("type", "==", filter.type);
        }
        const { items, nextCursorId } = await this.paginate(query, page);
        return { items: await this.withAuthUsers(items), nextCursorId };
    }

    /** Read only: an address without an account or a live profile answers `null`. */
    async findByEmail(
        email: string,
        type?: UserType
    ): Promise<UserWithAuthDTO | null> {
        let authUser: UserRecord;
        try {
            authUser = await getAuthInstance().getUserByEmail(email);
        } catch (error) {
            if ((error as { code?: string }).code === "auth/user-not-found") {
                return null;
            }
            throw error;
        }

        const profile = await this.findByReferenceId(authUser.uid);
        if (!profile || (type && profile.type !== type)) {
            return null;
        }

        return mergeAuthAndFirestore(
            authUser,
            serializeFirestoreData(profile)
        ) as UserWithAuthDTO;
    }

    async listActiveAdminIds(): Promise<string[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("deletedAt", "==", null)
            .where("type", "==", UserType.ADMIN)
            .select()
            .get();

        return snapshot.docs.map((docSnap) => docSnap.id);
    }

    /**
     * Counts the profiles without joining Firebase Auth. The join is what `listPage()` uses
     * to drop profiles whose Auth account is gone, and reproducing it here would mean reading
     * every profile — the cost the aggregation exists to avoid. The total can therefore be
     * higher than the number of rows the admin listing shows.
     */
    async summary(): Promise<UserSummaryDTO> {
        const scoped = () =>
            this.db.collection(this.table).where("deletedAt", "==", null);

        const [total, admin, common] = await Promise.all([
            this.countQuery(scoped()),
            this.countQuery(scoped().where("type", "==", UserType.ADMIN)),
            this.countQuery(scoped().where("type", "==", UserType.COMMON)),
        ]);

        return { total, byType: { admin, common } };
    }

    /** Soft-deleted profiles count: filtering them would need a composite index. */
    countCreatedBetween(start: Date, end: Date): Promise<number> {
        return this.countQuery(
            this.db
                .collection(this.table)
                .where("createdAt", ">=", start)
                .where("createdAt", "<", end)
        );
    }

    /** Raw stored values, newest first. Soft-deleted profiles count, as in the funnel. */
    async listSignupOriginsSince(
        start: Date,
        limit: number
    ): Promise<unknown[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("createdAt", ">=", start)
            .orderBy("createdAt", "desc")
            .limit(limit)
            .select("signupOrigin")
            .get();

        return snapshot.docs.map((docSnap) => docSnap.data().signupOrigin);
    }

    /**
     * A profile that was never stamped has no `lastAccessAt` field, and Firestore leaves a
     * document out of every index that covers a field it does not carry. The `never` bucket
     * is therefore the remainder of the total, not a query of its own.
     */
    async activitySummary(now = new Date()): Promise<UserActivitySummaryDTO> {
        const scoped = () =>
            this.db.collection(this.table).where("deletedAt", "==", null);

        const ranges = buildActivityRecencyRanges(now);
        const inRange = ({ from, to }: ActivityRange) => {
            const lowerBounded = scoped().where("lastAccessAt", ">=", from);
            return to
                ? lowerBounded.where("lastAccessAt", "<", to)
                : lowerBounded;
        };

        const [total, last7Days, from8To30Days, from31To90Days, over90Days] =
            await Promise.all([
                this.countQuery(scoped()),
                this.countQuery(inRange(ranges.last7Days)),
                this.countQuery(inRange(ranges.from8To30Days)),
                this.countQuery(inRange(ranges.from31To90Days)),
                this.countQuery(inRange(ranges.over90Days)),
            ]);

        const stamped = last7Days + from8To30Days + from31To90Days + over90Days;

        return {
            active: last7Days,
            inactive: from31To90Days + over90Days,
            byRecency: {
                last7Days,
                from8To30Days,
                from31To90Days,
                over90Days,
                // The five counts are not transactional: a profile created between the
                // total and the buckets would otherwise drive this below zero.
                never: Math.max(0, total - stamped),
            },
            thresholds: {
                activeDays: ACTIVE_WINDOW_DAYS,
                inactiveDays: INACTIVE_AFTER_DAYS,
                precisionMinutes: ACTIVITY_WINDOW_MINUTES,
            },
        };
    }

    /**
     * Reads one document per live subscription, and only the fields the count needs. The
     * soft-delete filter runs in memory: putting it in the query would demand a composite
     * index next to the `in` on the subscription status.
     */
    async countLiveSubscriptionsByPrice(): Promise<LivePlanCount[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("subscription.status", "in", [...LIVE_SUBSCRIPTION_STATUSES])
            .select(
                "subscription.priceId",
                "subscription.productId",
                "subscription.interval",
                "subscription.intervalCount",
                "deletedAt"
            )
            .get();

        const byPrice = new Map<string, LivePlanCount>();

        for (const docSnap of snapshot.docs) {
            const raw = docSnap.data() as {
                deletedAt?: unknown;
                subscription?: Record<string, unknown>;
            };
            if (raw.deletedAt != null) {
                continue;
            }

            const subscription = raw.subscription ?? {};
            const priceId = stringOrNull(subscription.priceId);
            const key = priceId ?? NO_PRICE_KEY;
            const current = byPrice.get(key);

            if (current) {
                current.count += 1;
                continue;
            }

            byPrice.set(key, {
                priceId,
                productId: stringOrNull(subscription.productId),
                interval: stringOrNull(
                    subscription.interval
                ) as PlanInterval | null,
                intervalCount:
                    typeof subscription.intervalCount === "number"
                        ? subscription.intervalCount
                        : null,
                count: 1,
            });
        }

        return [...byPrice.values()];
    }

    /**
     * Resolves the people behind a handful of provider customers in one query and one Auth
     * lookup. A customer whose profile was deleted, or whose Auth account is gone, is left
     * out of the map. A transient Admin SDK failure surfaces.
     */
    async identifyByStripeCustomerIds(
        customerIds: string[]
    ): Promise<Map<string, BillingSubscriberDTO>> {
        const subscribers = new Map<string, BillingSubscriberDTO>();
        const unique = [...new Set(customerIds)];
        if (unique.length === 0) {
            return subscribers;
        }

        const snapshot = await this.db
            .collection(this.table)
            .where("stripeCustomerId", "in", unique)
            .select("stripeCustomerId", "reference_id", "deletedAt")
            .get();

        const profileByCustomer = new Map<
            string,
            { profileId: string; uid: string }
        >();
        for (const docSnap of snapshot.docs) {
            const raw = docSnap.data();
            const customerId = stringOrNull(raw.stripeCustomerId);
            const uid = stringOrNull(raw.reference_id);
            if (
                raw.deletedAt != null ||
                !customerId ||
                !uid ||
                profileByCustomer.has(customerId)
            ) {
                continue;
            }
            profileByCustomer.set(customerId, { profileId: docSnap.id, uid });
        }

        if (profileByCustomer.size === 0) {
            return subscribers;
        }

        const { users } = await getAuthInstance().getUsers(
            [...profileByCustomer.values()].map(({ uid }) => ({ uid }))
        );
        const authByUid = new Map(users.map((user) => [user.uid, user]));

        for (const [customerId, { profileId, uid }] of profileByCustomer) {
            const authUser = authByUid.get(uid);
            if (authUser) {
                subscribers.set(customerId, {
                    profileId,
                    displayName: authUser.displayName ?? null,
                    email: authUser.email ?? null,
                });
            }
        }

        return subscribers;
    }

    /**
     * A profile whose Firebase Auth account was deleted outside the app is dropped instead
     * of rejecting the page. Any other Admin SDK failure surfaces: silently hiding records
     * from a management screen is worse than failing.
     */
    private async withAuthUsers(
        profiles: UserDTO[]
    ): Promise<UserWithAuthDTO[]> {
        const uids = [
            ...new Set(
                profiles
                    .map((profile) => stringOrNull(profile.reference_id))
                    .filter((uid): uid is string => uid !== null)
            ),
        ];
        if (uids.length === 0) {
            return [];
        }

        const { users } = await getAuthInstance().getUsers(
            uids.map((uid) => ({ uid }))
        );
        const authByUid = new Map(users.map((user) => [user.uid, user]));

        // `getUsers` does not keep the order it was asked in.
        return profiles.flatMap((profile) => {
            const authUser = authByUid.get(profile.reference_id);
            return authUser
                ? [
                      mergeAuthAndFirestore(
                          authUser,
                          serializeFirestoreData(profile)
                      ) as UserWithAuthDTO,
                  ]
                : [];
        });
    }
}

export const userRepository = new UserRepository();
