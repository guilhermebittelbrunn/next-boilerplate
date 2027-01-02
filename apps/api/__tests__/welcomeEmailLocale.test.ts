import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

type StoredProfile = Record<string, unknown> & { id: string };
type AuthUser = {
    uid: string;
    email: string;
    emailVerified: boolean;
    displayName: string | null;
};

const {
    envMock,
    afterTasks,
    sendEmailMock,
    profiles,
    authUsers,
    getIdTokenSessionMock,
    resolveActorMock,
    applyOobMock,
} = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    afterTasks: [] as Array<() => unknown>,
    sendEmailMock: vi.fn(),
    profiles: new Map<string, StoredProfile>(),
    authUsers: new Map<string, AuthUser>(),
    getIdTokenSessionMock: vi.fn(),
    resolveActorMock: vi.fn(),
    applyOobMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/pwned-passwords", () => ({
    isPwnedPassword: () => Promise.resolve(false),
}));

vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: {},
}));
vi.mock("next/server", () => ({
    after: (task: () => unknown) => {
        afterTasks.push(task);
    },
}));
// An in-memory queue: the job runs the real handler, without Firestore.
vi.mock("@/(shared)/lib/jobs/queue", async () => {
    const { runWelcomeEmail } = await import("@/(shared)/lib/welcome-email");
    return {
        jobQueue: {
            enqueue: (job: { payload: { uid: string } }) =>
                Promise.resolve(job.payload.uid),
            run: async (uid: string) => {
                await runWelcomeEmail({ uid });
            },
        },
    };
});
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({
    isEmailEnabled: () => true,
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));
vi.mock("@repo/email/templates/welcome", () => ({
    welcomeEmail: { id: "welcome" },
}));
vi.mock("@repo/email/templates/reengagement", () => ({
    reengagementEmail: { id: "reengagement" },
}));

const authRecord = (user: AuthUser) => ({
    ...user,
    photoURL: null,
    phoneNumber: null,
    disabled: false,
    metadata: {},
    providerData: [],
    customClaims: null,
    tokensValidAfterTime: null,
});

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        createUser: ({ email }: { email: string }) => {
            const uid = `uid-${authUsers.size + 1}`;
            authUsers.set(uid, {
                uid,
                email,
                emailVerified: false,
                displayName: null,
            });
            return Promise.resolve({ uid });
        },
        getUser: (uid: string) => {
            const user = authUsers.get(uid);
            return user
                ? Promise.resolve(authRecord(user))
                : Promise.reject(new Error("auth/user-not-found"));
        },
        updateUser: (uid: string, patch: Partial<AuthUser>) => {
            const user = authUsers.get(uid);
            if (user) {
                Object.assign(user, patch);
            }
            return Promise.resolve();
        },
        deleteUser: () => Promise.resolve(),
    }),
    getIdTokenSession: (...args: unknown[]) => getIdTokenSessionMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (uid: string) =>
            Promise.resolve(
                [...profiles.values()].find(
                    (profile) => profile.reference_id === uid
                ) ?? null
            ),
        hasArchivedProfile: () => Promise.resolve(false),
        create: (data: Record<string, unknown>) => {
            const created = { id: `profile-${profiles.size + 1}`, ...data };
            profiles.set(created.id, created);
            return Promise.resolve(created);
        },
        markWelcomeSent: (id: string) => {
            const lifecycle = profiles.get(id)?.lifecycleEmails as
                | { welcome?: string }
                | undefined;
            if (lifecycle) {
                lifecycle.welcome = "sent";
            }
            return Promise.resolve();
        },
    },
}));
vi.mock("@/(shared)/repositories/email-unsubscribe-token.repository", () => ({
    emailUnsubscribeTokenRepository: {},
}));
vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: {
        attempt: () => Promise.resolve({ status: "matched" }),
        purgeByUid: () => Promise.resolve(0),
    },
}));
vi.mock("@/(shared)/lib/email-verification-code-delivery", () => ({
    issueAndSendVerificationCode: () => Promise.resolve({ status: "sent" }),
}));
vi.mock("@/(shared)/lib/email-verification-code-actor", () => ({
    resolveVerificationCodeActor: (...args: unknown[]) =>
        resolveActorMock(...args),
}));
vi.mock("@/(shared)/lib/firebase-identity-toolkit", () => ({
    IdentityToolkitError: class IdentityToolkitError extends Error {},
    identityCheckOobCode: () =>
        Promise.resolve({ requestType: "VERIFY_EMAIL" }),
    identityApplyOobCode: (...args: unknown[]) => applyOobMock(...args),
}));
vi.mock("@/(shared)/lib/account-access", () => ({
    revokeAccountAccess: () => Promise.resolve(),
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: () => Promise.resolve(),
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    ensureOrganizationMembershipQuietly: () => Promise.resolve(),
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: () => Promise.resolve(),
}));

vi.mock("@/(shared)/lib/signup-access", () => ({
    signupAccessMode: () => "open",
    signupRefusalFor: () => Promise.resolve(null),
}));

vi.mock("@/(shared)/lib/refused-signup", () => ({
    discardRefusedSignup: vi.fn(),
    endRefusedSession: vi.fn(),
}));

const { POST: signUp } = await import("@/app/(routes)/auth/sign-up/route");
const { POST: confirmByCode } = await import(
    "@/app/(routes)/auth/email-verification/code/confirm/route"
);
const { POST: confirmByLink } = await import(
    "@/app/(routes)/auth/email-verification/confirm/route"
);
const { POST: signInWithProvider } = await import(
    "@/app/(routes)/auth/sign-in/provider/route"
);

const MILLISECONDS_IN_A_SECOND = 1000;

const post = (path: string, body: unknown) =>
    new Request(`http://localhost:3002${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    });

async function runAfterTasks(): Promise<void> {
    const tasks = afterTasks.splice(0);
    await Promise.all(tasks.map((task) => task()));
}

async function signUpIn(
    locale: string
): Promise<{ uid: string; status: number }> {
    const response = await signUp(
        post("/auth/sign-up", {
            email: `qa-welcome-${locale}@example.com`,
            password: "a-long-enough-password-1",
            locale,
        })
    );
    const uid = [...authUsers.keys()].at(-1) as string;
    return { uid, status: response.status };
}

const welcomeCalls = () =>
    sendEmailMock.mock.calls
        .map(([input]) => input as { template: { id: string }; locale: string })
        .filter((input) => input.template.id === "welcome");

beforeEach(() => {
    vi.clearAllMocks();
    profiles.clear();
    authUsers.clear();
    afterTasks.splice(0);
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    envMock.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    sendEmailMock.mockResolvedValue({ sent: true, id: "mail-1" });
});

describe("welcome email language, from the screen the account was created on", () => {
    it("sign-up in English, confirmed by code: the welcome goes out in English", async () => {
        const { uid, status } = await signUpIn("en");
        expect(status).toBe(HTTP_STATUS.CREATED);
        const profile = [...profiles.values()][0];
        resolveActorMock.mockResolvedValue({
            ok: true,
            actor: {
                required: true,
                email: authUsers.get(uid)?.email,
                user: { uid },
                profile,
            },
        });

        const response = await confirmByCode(
            post("/auth/email-verification/code/confirm", {
                code: "123456",
            }) as never
        );
        await runAfterTasks();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(welcomeCalls()).toEqual([
            expect.objectContaining({
                locale: "en",
                data: expect.objectContaining({
                    url: "https://app.example.com/en",
                }),
            }),
        ]);
        expect(profile.preferences).toBeUndefined();
    });

    it("sign-up in Spanish, confirmed by link: the welcome goes out in Spanish", async () => {
        const { uid, status } = await signUpIn("es");
        expect(status).toBe(HTTP_STATUS.CREATED);
        applyOobMock.mockImplementation(() => {
            const user = authUsers.get(uid);
            if (user) {
                user.emailVerified = true;
            }
            return Promise.resolve({ localId: uid, email: user?.email });
        });

        const response = await confirmByLink(
            post("/auth/email-verification/confirm", { oobCode: "oob-1" })
        );
        await runAfterTasks();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(welcomeCalls()).toEqual([
            expect.objectContaining({ locale: "es" }),
        ]);
    });

    it("first Google sign-in from the English screen: welcome in English, once", async () => {
        const uid = "uid-google";
        authUsers.set(uid, {
            uid,
            email: "qa-welcome-google@example.com",
            emailVerified: true,
            displayName: "Jane",
        });
        getIdTokenSessionMock.mockResolvedValue({
            user: { uid },
            decoded: {
                uid,
                auth_time: Math.floor(Date.now() / MILLISECONDS_IN_A_SECOND),
                firebase: { sign_in_provider: "google.com" },
            },
        });
        const body = { idToken: "firebase-id-token", locale: "en" };

        const first = await signInWithProvider(
            post("/auth/sign-in/provider", body)
        );
        await runAfterTasks();
        const second = await signInWithProvider(
            post("/auth/sign-in/provider", { ...body, locale: "es" })
        );
        await runAfterTasks();

        expect(first.status).toBe(HTTP_STATUS.OK);
        expect(second.status).toBe(HTTP_STATUS.OK);
        expect(welcomeCalls()).toEqual([
            expect.objectContaining({ locale: "en" }),
        ]);
    });

    it("a sign-up without a language falls back to the default", async () => {
        const response = await signUp(
            post("/auth/sign-up", {
                email: "qa-welcome-default@example.com",
                password: "a-long-enough-password-1",
            })
        );
        expect(response.status).toBe(HTTP_STATUS.CREATED);
        const uid = [...authUsers.keys()].at(-1) as string;
        applyOobMock.mockImplementation(() => {
            const user = authUsers.get(uid);
            if (user) {
                user.emailVerified = true;
            }
            return Promise.resolve({ localId: uid, email: user?.email });
        });

        await confirmByLink(
            post("/auth/email-verification/confirm", { oobCode: "oob-2" })
        );
        await runAfterTasks();

        expect(welcomeCalls()).toEqual([
            expect.objectContaining({ locale: "pt-br" }),
        ]);
    });
});
