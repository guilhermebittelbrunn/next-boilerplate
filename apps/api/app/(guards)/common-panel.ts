import { type UserDTO, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { UserRecord } from "firebase-admin/auth";
import type { NextRequest } from "next/server";
import { recordUserActivity } from "@/(shared)/lib/activity-recorder";
import { recordImpersonationSession } from "@/(shared)/lib/audit-recorder";
import {
    type ResolvedAuthRequestContext,
    resolveAuthRequestContext,
} from "@/(shared)/lib/auth-request-context";
import { requiresEmailCodeVerification } from "@/(shared)/lib/email-verification-code";
import { assertReadOnlyWhileImpersonating } from "@/(shared)/lib/impersonation-read-only";
import { resolveApiActor } from "@/(shared)/lib/resolve-api-actor";
import { userRepository } from "@/(shared)/repositories/user.repository";

export type CommonPanelAuthContext = {
    user: UserRecord;
    authRequest: ResolvedAuthRequestContext;
    /** Perfil Firestore do sujeito em contexto (titular, personificado ou o próprio admin nas rotas de conta). */
    subjectProfile: UserDTO;
};

type RouteContext = Record<string, unknown> | undefined;

type CommonPanelHandler<TRouteContext extends RouteContext> = (
    req: NextRequest,
    ctx: CommonPanelAuthContext &
        (TRouteContext extends undefined
            ? Record<string, never>
            : TRouteContext)
) => Promise<Response>;

type SubjectCheck = (args: {
    subject: UserDTO;
    actorUid: string;
    isImpersonating: boolean;
}) => boolean;

const acceptsCommonSubject: SubjectCheck = ({ subject }) =>
    subject.type === UserType.COMMON;

const acceptsCommonSubjectOrOwnAdmin: SubjectCheck = ({
    subject,
    actorUid,
    isImpersonating,
}) =>
    subject.type === UserType.COMMON ||
    (subject.type === UserType.ADMIN &&
        !isImpersonating &&
        subject.reference_id === actorUid);

const commonPanelForbidden = () =>
    Response.json(
        { error: { code: "COMMON_PANEL_FORBIDDEN" } },
        { status: HTTP_STATUS.FORBIDDEN }
    );

type GuardOptions = { requireConfirmedEmail: boolean };

const DEFAULT_GUARD_OPTIONS: GuardOptions = { requireConfirmedEmail: true };

type SubjectResolution =
    | { ok: true; subjectProfile: UserDTO }
    | { ok: false; response: Response };

async function resolveSubject(
    acceptsSubject: SubjectCheck,
    userRecord: UserRecord,
    authRequest: ResolvedAuthRequestContext,
    { requireConfirmedEmail }: GuardOptions
): Promise<SubjectResolution> {
    const subjectProfile = await userRepository.findByReferenceId(
        authRequest.requestUserId
    );

    if (
        !(
            subjectProfile &&
            acceptsSubject({
                subject: subjectProfile,
                actorUid: userRecord.uid,
                isImpersonating: authRequest.isImpersonating,
            })
        )
    ) {
        return { ok: false, response: commonPanelForbidden() };
    }

    // Without impersonation the subject is the actor, so the fresh Firebase record and the
    // profile describe the same account. An admin impersonating operates read-only and is
    // never held back by the subject's unconfirmed address.
    if (
        requireConfirmedEmail &&
        !authRequest.isImpersonating &&
        requiresEmailCodeVerification({
            email: userRecord.email,
            emailVerified: userRecord.emailVerified,
            type: subjectProfile.type,
        })
    ) {
        return {
            ok: false,
            response: Response.json(
                { error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" } },
                { status: HTTP_STATUS.FORBIDDEN }
            ),
        };
    }

    return { ok: true, subjectProfile };
}

function guardSubject<TRouteContext extends RouteContext>(
    acceptsSubject: SubjectCheck,
    handler: CommonPanelHandler<TRouteContext>,
    options: GuardOptions = DEFAULT_GUARD_OPTIONS
) {
    return async (req: NextRequest, routeContext?: TRouteContext) => {
        const userRecord = await resolveApiActor(req);

        if (!userRecord) {
            return Response.json(
                { error: { code: "AUTH_INVALID_TOKEN" } },
                { status: 401 }
            );
        }

        const actorProfile = await userRepository.findByReferenceId(
            userRecord.uid
        );

        if (!actorProfile) {
            return Response.json(
                { error: { code: "COMMON_PANEL_FORBIDDEN" } },
                { status: 403 }
            );
        }

        const resolved = await resolveAuthRequestContext(
            req,
            userRecord,
            actorProfile
        );
        if (!resolved.ok) {
            return resolved.response;
        }

        const readOnlyRefusal = assertReadOnlyWhileImpersonating(
            req,
            resolved.data
        );
        if (readOnlyRefusal) {
            return readOnlyRefusal;
        }

        const subject = await resolveSubject(
            acceptsSubject,
            userRecord,
            resolved.data,
            options
        );
        if (!subject.ok) {
            return subject.response;
        }
        const { subjectProfile } = subject;

        // The actor, never the subject: an admin opening someone's screen is the one using
        // the product, and stamping the subject would mark a dormant account as active
        // exactly when the operator is looking for dormant accounts.
        await recordUserActivity(actorProfile);

        // Recorded on the server, from the headers the impersonation needs anyway, so the
        // admin has no way of operating on someone's account without leaving the window.
        if (resolved.data.isImpersonating) {
            await recordImpersonationSession({
                actorUserId: actorProfile.id,
                actorUid: userRecord.uid,
                actorLabel: userRecord.email ?? userRecord.displayName ?? null,
                subjectUserId: subjectProfile.id,
                subjectUid: resolved.data.requestUserId,
                requestId: requestIdFrom(req),
            });
        }

        const enrichedContext = {
            ...(routeContext ?? {}),
            user: userRecord,
            authRequest: resolved.data,
            subjectProfile,
        } as CommonPanelAuthContext &
            (TRouteContext extends undefined
                ? Record<string, never>
                : TRouteContext);

        return handler(req, enrichedContext);
    };
}

export function requireCommonPanelApi<
    TRouteContext extends RouteContext = undefined,
>(handler: CommonPanelHandler<TRouteContext>) {
    return guardSubject(acceptsCommonSubject, handler);
}

/**
 * For the routes that act on the caller's own account or notifications: a common subject as in
 * the common panel, or an admin acting on themself without impersonation. Never another admin, and
 * writes under impersonation are already refused before the subject is resolved.
 */
export function requireOwnAccountApi<
    TRouteContext extends RouteContext = undefined,
>(handler: CommonPanelHandler<TRouteContext>) {
    return guardSubject(acceptsCommonSubjectOrOwnAdmin, handler);
}

/**
 * Export and erasure are the data subject's rights, so an account that never confirmed its
 * address (a mistyped one never receives the code) still reaches them. Everything else the
 * common panel guard enforces still applies.
 */
export function requireAccountDataRightsApi<
    TRouteContext extends RouteContext = undefined,
>(handler: CommonPanelHandler<TRouteContext>) {
    return guardSubject(acceptsCommonSubject, handler, {
        requireConfirmedEmail: false,
    });
}
