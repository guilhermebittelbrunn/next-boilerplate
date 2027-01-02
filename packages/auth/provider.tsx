"use client";

import {
    getIdToken,
    isNewAccount,
    loginWithCustomToken,
    logout,
    signIn,
    signInWithEmailLinkCode,
    signInWithGoogle,
    subscribeToIdTokenState,
} from "@repo/auth/client";
import { useDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { isSignUpRefused } from "@repo/shared/utils/helpers/signUpRefusal";
import {
    type UseMutationResult,
    useMutation,
    useQueryClient,
} from "@tanstack/react-query";
import type { User, UserCredential } from "firebase/auth";
import { useRouter } from "next/navigation";
import {
    createContext,
    type ReactElement,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import {
    EMAIL_LINK_SIGN_IN_METHOD,
    PASSWORD_SIGN_IN_METHOD,
    rememberLastSignInMethod,
    type SignInMethod,
} from "./last-sign-in-method";
import { GOOGLE_PROVIDER_ID } from "./providers";
import { onPostLoginOrigin, postAuthRedirectTarget } from "./redirect";
import {
    type EmailLinkSignInDTO,
    SECOND_FACTOR_REQUIRED_CODE,
    type SignInDTO,
    type UserDTO,
} from "./types";

type AuthStateContextType = {
    user: UserDTO | null;
    accessToken: string | null;
    loading: boolean;
};

type AuthActionsContextType = {
    signIn: UseMutationResult<UserCredential, Error, SignInDTO>;
    signInWithGoogle: UseMutationResult<UserCredential, Error, void, unknown>;
    /** Reports no error itself: the page shows the refusal where the link was opened. */
    signInWithEmailLink: UseMutationResult<
        UserCredential,
        Error,
        EmailLinkSignInDTO
    >;
    signOut: UseMutationResult<void, Error, void, unknown>;
    /**
     * Writes the session cookie once the API has accepted the second factor, then lands
     * where a sign-in would. Throws when the cookie is still refused.
     */
    completeSecondFactor: () => Promise<void>;
};

type AuthContextType = AuthStateContextType & AuthActionsContextType;

const AuthStateContext = createContext<AuthStateContextType>(
    {} as AuthStateContextType
);
const AuthActionsContext = createContext<AuthActionsContextType>(
    {} as AuthActionsContextType
);

/**
 * `useMutation` spreads a new object on every render even when nothing changed, which would
 * hand every consumer of the actions a new context value. Every field of the result moves with
 * one of these four, and `mutate`/`mutateAsync`/`reset` are already stable.
 */
function useStableMutation<TData, TError, TVariables, TOnMutateResult>(
    mutation: UseMutationResult<TData, TError, TVariables, TOnMutateResult>
): UseMutationResult<TData, TError, TVariables, TOnMutateResult> {
    // biome-ignore lint/correctness/useExhaustiveDependencies: the dependencies are the fields that change the result, not the object rebuilt on every render.
    return useMemo(
        () => mutation,
        [
            mutation.status,
            mutation.submittedAt,
            mutation.failureCount,
            mutation.isPaused,
        ]
    );
}

const UNAUTHORIZED_STATUS = 401;
const NEW_ACCOUNT_TIMEOUT_MS = 15_000;
const SESSION_EXPIRED_CODE = "AUTH_SESSION_EXPIRED";
const SESSION_REVOKED_CODE = "AUTH_SESSION_REVOKED";
const NO_SESSION_CODE = "AUTH_NO_SESSION";

type SessionEndReason = "expired" | "revoked";

type RefreshOutcome =
    | "refreshed"
    | "skipped"
    | "no-session"
    | SessionEndReason
    | "error";

function sessionEndReasonFor(code: string | null): SessionEndReason | null {
    if (code === SESSION_EXPIRED_CODE) {
        return "expired";
    }
    return code === SESSION_REVOKED_CODE ? "revoked" : null;
}

async function readErrorCode(response: Response): Promise<string | null> {
    try {
        const body = (await response.json()) as { error?: { code?: string } };
        return body.error?.code ?? null;
    } catch {
        return null;
    }
}

/**
 * Where to send the person back to after they sign in again. The expiry is often noticed
 * while already on the sign-in screen, where the proxy has put the real destination in
 * `?redirect=`: reading the pathname there would answer "sign-in" and drop it.
 */
function expiredSessionOrigin(signInPath: string): string | null {
    if (typeof window === "undefined") {
        return null;
    }
    const { pathname, search } = window.location;
    const carried = new URLSearchParams(search).get("redirect");
    const destination = carried
        ? postAuthRedirectTarget(carried, pathname)
        : pathname;
    return destination === signInPath ? null : destination;
}

/** Carries the API's `error.code` so the caller can tell a dead session from a hiccup. */
class SessionCookieRejectedError extends Error {
    readonly code: string | null;

    constructor(code: string | null, status: number) {
        super(`Session cookie rejected (${status})`);
        this.name = "SessionCookieRejectedError";
        this.code = code;
    }
}

function isSecondFactorRefusal(error: unknown): boolean {
    return (
        error instanceof SessionCookieRejectedError &&
        error.code === SECOND_FACTOR_REQUIRED_CODE
    );
}

type EstablishedSession =
    | { status: "established"; token: string }
    | { status: "second-factor" }
    | { status: "second-factor-elsewhere" }
    | { status: "failed" };

function rejectedSessionEndReason(error: unknown): SessionEndReason | null {
    return error instanceof SessionCookieRejectedError
        ? sessionEndReasonFor(error.code)
        : null;
}

async function postSessionCookie(idToken: string): Promise<void> {
    const base = typeof window !== "undefined" ? window.location.origin : "";
    const res = await fetch(`${base}/api/auth/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        credentials: "include",
    });
    if (!res.ok) {
        throw new SessionCookieRejectedError(
            await readErrorCode(res),
            res.status
        );
    }
}

export type AuthProviderProps = {
    children: ReactNode;
    /** How the front-end shows the outcome to the person. Injected so this package needs no UI. */
    alerts: {
        errorAlert: (message: string) => void;
        successAlert: (message: string) => void;
    };
    /** Return the path to redirect to after sign in/up (e.g. `/${locale}`). Defaults to "/". */
    getRedirectPath?: () => string;
    /**
     * When the URL has no safe `redirect` query, resolves the default post-login path
     * (e.g. admin home vs common home). Return `null` to use `getRedirectPath` fallback.
     */
    resolveDefaultPostLoginPath?: (args: {
        idToken: string;
        locale: string;
    }) => Promise<string | null>;
    /**
     * How to reach the destination once the session cookie is written. `full-page` loads
     * it as a new document, for apps whose layouts seed signed-in state on the server and
     * keep it across client-side navigation. Defaults to `client` (`router.push`).
     */
    postLoginNavigation?: "client" | "full-page";
    /**
     * Origin of the front-end that owns the signed-in area, when it is not this one (e.g.
     * the landing hands over to the panel). In `full-page` mode a relative destination,
     * including a sanitized `redirect`, is loaded on this origin instead of the current one.
     */
    postLoginOrigin?: string;
    /**
     * Where a sign-in that still owes the account's second factor goes to answer it (e.g.
     * `/${locale}/sign-in/second-factor`). Without it the sign-in is undone and the person
     * is told to use the front-end that has the challenge.
     */
    secondFactorPath?: (locale: string) => string;
    /**
     * Runs when a sign-in creates the Firebase account, before anyone is navigated.
     * The sign-in waits for the answer: a refused sign-up signs the visitor out and fails
     * the sign-in, and so does no answer in time, since it may still be a refusal. Any
     * other failure is ignored.
     */
    onNewAccount?: (args: {
        idToken: string;
        locale: string;
    }) => Promise<unknown>;
};

export function AuthProvider({
    children,
    alerts,
    getRedirectPath,
    resolveDefaultPostLoginPath,
    postLoginNavigation = "client",
    postLoginOrigin,
    secondFactorPath,
    onNewAccount,
}: AuthProviderProps): ReactElement {
    const { errorAlert, successAlert } = alerts;
    const router = useRouter();
    const queryClient = useQueryClient();
    const [user, setUser] = useState<UserDTO | null>(null);
    const [loading, setLoading] = useState(true);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    // Bootstrap-from-cookie is attempted at most once per mount (avoid loops).
    const bootstrapAttemptedRef = useRef(false);
    // Concurrent ID-token callbacks would otherwise each alert and each push to sign-in.
    const sessionEndHandledRef = useRef(false);
    // Each ID-token event supersedes the earlier ones: work an older event is still awaiting
    // (the shared-session probe, the cookie refresh) must not undo what a newer event set.
    const idTokenEventRef = useRef(0);
    const sessionWriteRef = useRef<{
        idToken: string;
        written: Promise<void>;
    } | null>(null);
    const { dictionary, locale } = useDictionary();

    const redirectPath = () => getRedirectPath?.() ?? `/${locale}`;

    const resolvePostLoginPath = async (idToken: string) => {
        const fallback = redirectPath();
        if (typeof window === "undefined") {
            return fallback;
        }
        const raw = new URLSearchParams(window.location.search).get("redirect");
        if (raw) {
            return postAuthRedirectTarget(raw, fallback);
        }
        const resolved = await resolveDefaultPostLoginPath?.({
            idToken,
            locale,
        });
        return resolved ?? fallback;
    };

    const syncSessionCookie = useCallback(async (idToken: string | null) => {
        if (idToken) {
            const current = sessionWriteRef.current;
            if (current?.idToken === idToken) {
                return current.written;
            }
            // Right after a sign-in, the ID-token observer and the sign-in mutation both ask
            // for the cookie with the same token: one request answers both with one result.
            const written = postSessionCookie(idToken).catch(
                (error: unknown) => {
                    if (sessionWriteRef.current?.written === written) {
                        sessionWriteRef.current = null;
                    }
                    throw error;
                }
            );
            sessionWriteRef.current = { idToken, written };
            return written;
        }
        sessionWriteRef.current = null;
        const base =
            typeof window !== "undefined" ? window.location.origin : "";
        await fetch(`${base}/api/auth/session`, {
            method: "DELETE",
            credentials: "include",
        });
    }, []);

    /**
     * Cross-app SSO: when this origin has no Firebase client session but a shared
     * session cookie exists, the server mints a custom token from it and we sign in
     * with it — so the client SDK gets a user and can emit ID tokens for the API.
     * Returns true when a session was adopted (onIdTokenChanged then re-fires).
     */
    const bootstrapFromSessionCookie =
        useCallback(async (): Promise<boolean> => {
            const base =
                typeof window !== "undefined" ? window.location.origin : "";
            try {
                const res = await fetch(`${base}/api/auth/custom-token`, {
                    method: "POST",
                    credentials: "include",
                });
                if (!res.ok) {
                    return false;
                }
                const data = (await res.json()) as { token?: string };
                if (!data.token) {
                    return false;
                }
                await loginWithCustomToken(data.token);
                return true;
            } catch {
                return false;
            }
        }, []);

    /**
     * Asks the server to slide the session cookie forward. The server throttles, so
     * calling it on every ID-token refresh costs a cheap `{ refreshed: false }` most
     * of the time. Only a session that is over for good — past its absolute lifetime, or
     * ended from another device — is actionable by the client.
     */
    const refreshSessionCookie = useCallback(
        async (idToken: string): Promise<RefreshOutcome> => {
            const base =
                typeof window !== "undefined" ? window.location.origin : "";
            try {
                const res = await fetch(`${base}/api/auth/session/refresh`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ idToken }),
                    credentials: "include",
                });
                if (res.ok) {
                    const data = (await res.json()) as { refreshed?: boolean };
                    return data.refreshed ? "refreshed" : "skipped";
                }
                if (res.status !== UNAUTHORIZED_STATUS) {
                    return "error";
                }
                const code = await readErrorCode(res);
                const ended = sessionEndReasonFor(code);
                if (ended) {
                    return ended;
                }
                return code === NO_SESSION_CODE ? "no-session" : "error";
            } catch {
                return "error";
            }
        },
        []
    );

    /** The server already cleared the shared cookie, so signing out locally is enough. */
    const handleSessionEnded = useCallback(
        async (reason: SessionEndReason) => {
            if (sessionEndHandledRef.current) {
                return;
            }
            sessionEndHandledRef.current = true;
            await logout();
            setAccessToken(null);
            errorAlert(dictionary.packages.auth.provider.session[reason]);
            const signInPath = `/${locale}/sign-in`;
            const destination = expiredSessionOrigin(signInPath);
            router.push(
                destination
                    ? `${signInPath}?redirect=${encodeURIComponent(destination)}`
                    : signInPath
            );
        },
        [dictionary, errorAlert, locale, router]
    );

    /**
     * `useDictionary()` returns a fresh reference on every render, and `alerts` may too, so
     * `handleSessionEnded` changes identity on every render too. Reading it through a
     * ref keeps it out of the ID-token subscription's dependencies — otherwise the
     * subscription would be torn down and re-created on each render, re-running the
     * whole sign-in side effect every time.
     */
    const sessionEndedRef = useRef(handleSessionEnded);
    useEffect(() => {
        sessionEndedRef.current = handleSessionEnded;
    }, [handleSessionEnded]);

    const applySignedInUser = useCallback(
        async (firebaseUser: User, isSuperseded: () => boolean) => {
            bootstrapAttemptedRef.current = true;
            try {
                const token = await firebaseUser.getIdToken();
                if (isSuperseded()) {
                    return;
                }
                setAccessToken(token);
                const outcome = await refreshSessionCookie(token);
                if (isSuperseded()) {
                    return;
                }
                if (outcome === "no-session") {
                    await syncSessionCookie(token);
                } else if (outcome === "expired" || outcome === "revoked") {
                    await sessionEndedRef.current(outcome);
                } else {
                    sessionEndHandledRef.current = false;
                }
            } catch (error) {
                if (!isSuperseded()) {
                    setAccessToken(null);
                }
                // The cookie is gone and the server forbids minting a new one: without
                // signing the Firebase user out here, every screen still sees a
                // signed-in user and keeps bouncing off the proxy.
                const ended = rejectedSessionEndReason(error);
                if (ended) {
                    await sessionEndedRef.current(ended);
                }
            }
        },
        [syncSessionCookie, refreshSessionCookie]
    );

    /** Returns true when a shared session is being adopted (a re-fire is pending). */
    const adoptSharedSession = useCallback(
        async (isSuperseded: () => boolean): Promise<boolean> => {
            if (bootstrapAttemptedRef.current) {
                setAccessToken(null);
                return false;
            }
            bootstrapAttemptedRef.current = true;
            const adopted = await bootstrapFromSessionCookie();
            if (!(adopted || isSuperseded())) {
                setAccessToken(null);
            }
            // Never clear the shared cookie here — only on explicit sign-out.
            return adopted;
        },
        [bootstrapFromSessionCookie]
    );

    useEffect(() => {
        const unsubscribe = subscribeToIdTokenState((u) => {
            idTokenEventRef.current += 1;
            const event = idTokenEventRef.current;
            const isSuperseded = () => idTokenEventRef.current !== event;
            setUser(u);
            const run = async () => {
                if (u) {
                    await applySignedInUser(u, isSuperseded);
                    setLoading(false);
                    return;
                }
                sessionWriteRef.current = null;
                const adopting = await adoptSharedSession(isSuperseded);
                if (!(adopting || isSuperseded())) {
                    setLoading(false);
                }
            };
            run().catch(() => setLoading(false));
        });
        return () => unsubscribe();
    }, [applySignedInUser, adoptSharedSession]);

    /**
     * Session cookie must exist before navigating to locale home / admin — otherwise
     * the proxy sees no `access-token` and redirects back to sign-in.
     *
     * A sign-in that owes the second factor keeps its Firebase user when this front-end
     * has the challenge: the challenge calls the API with that user's ID token.
     */
    const establishSession = async (
        credential: UserCredential
    ): Promise<EstablishedSession> => {
        try {
            const token = await credential.user.getIdToken();
            setAccessToken(token);
            await syncSessionCookie(token);
            return { status: "established", token };
        } catch (error) {
            const secondFactor = isSecondFactorRefusal(error);
            if (secondFactor && secondFactorPath) {
                return { status: "second-factor" };
            }
            setAccessToken(null);
            // A Firebase user left signed in without the cookie makes the auth screens
            // navigate, get bounced back to sign-in by the proxy, and navigate again.
            await logout().catch(() => null);
            return {
                status: secondFactor ? "second-factor-elsewhere" : "failed",
            };
        }
    };

    const goToSecondFactor = (challengePath: string) => {
        const carried =
            typeof window === "undefined"
                ? null
                : new URLSearchParams(window.location.search).get("redirect");
        router.replace(
            carried
                ? `${challengePath}?redirect=${encodeURIComponent(carried)}`
                : challengePath
        );
    };

    const completeSignIn = async (token: string) => {
        successAlert(dictionary.packages.auth.provider.onSuccess);
        const destination =
            await resolvePostLoginPath(token).catch(redirectPath);
        if (postLoginNavigation === "full-page") {
            window.location.replace(
                onPostLoginOrigin(destination, postLoginOrigin)
            );
            return;
        }
        router.push(destination);
    };

    const onAuthSuccess = async (credential: UserCredential) => {
        const session = await establishSession(credential);
        if (session.status === "established") {
            await completeSignIn(session.token);
            return;
        }
        if (session.status === "second-factor" && secondFactorPath) {
            goToSecondFactor(secondFactorPath(locale));
            return;
        }
        errorAlert(
            session.status === "second-factor-elsewhere"
                ? dictionary.packages.auth.provider.session
                      .secondFactorElsewhere
                : dictionary.packages.auth.provider.session.notEstablished
        );
    };

    const reportNewAccount = async (credential: UserCredential) => {
        // The prop goes first: without it nothing about the credential is inspected.
        if (!(onNewAccount && isNewAccount(credential))) {
            return;
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<false>((resolve) => {
            timer = setTimeout(resolve, NEW_ACCOUNT_TIMEOUT_MS, false);
        });
        let failure: unknown;
        const report = async () => {
            const idToken = await credential.user.getIdToken();
            await onNewAccount({ idToken, locale });
        };
        const answered = await Promise.race([
            report().then(
                () => true,
                (error: unknown) => {
                    failure = error;
                    return true;
                }
            ),
            timeout,
        ]);
        clearTimeout(timer);
        if (answered && !isSignUpRefused(failure)) {
            return;
        }
        const cookieWrite = sessionWriteRef.current?.written;
        setAccessToken(null);
        await logout().catch(() => null);
        await syncSessionCookie(null).catch(() => null);
        // The ID-token observer may still be writing the cookie for this account, and that
        // write would bring it back. Not awaited: it waits on the same API that may be stuck.
        // A newer sign-in owns the cookie by then, so its write is left alone.
        cookieWrite
            ?.then(() =>
                sessionWriteRef.current ? undefined : syncSessionCookie(null)
            )
            .catch(() => null);
        throw answered
            ? failure
            : new Error(
                  dictionary.packages.auth.provider.session.notEstablished
              );
    };

    // Recorded once the first factor is accepted: a second-factor challenge the person
    // abandons, or a session the API refuses, still proves which button knows them.
    const onSignedInWith =
        (method: SignInMethod) => async (credential: UserCredential) => {
            rememberLastSignInMethod(method);
            await reportNewAccount(credential);
            return onAuthSuccess(credential);
        };

    const completeSecondFactor = async () => {
        const token = await getIdToken();
        if (!token) {
            throw new SessionCookieRejectedError(null, UNAUTHORIZED_STATUS);
        }
        setAccessToken(token);
        await syncSessionCookie(token);
        await completeSignIn(token);
    };

    const completeSecondFactorRef = useRef(completeSecondFactor);
    useEffect(() => {
        completeSecondFactorRef.current = completeSecondFactor;
    });
    const stableCompleteSecondFactor = useCallback(
        () => completeSecondFactorRef.current(),
        []
    );

    const signInMutation = useMutation({
        mutationFn: signIn,
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSuccess: onSignedInWith(PASSWORD_SIGN_IN_METHOD),
    });

    const signInWithGoogleMutation = useMutation({
        mutationFn: signInWithGoogle,
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSuccess: onSignedInWith(GOOGLE_PROVIDER_ID),
    });

    const signInWithEmailLinkMutation = useMutation({
        mutationFn: signInWithEmailLinkCode,
        onSuccess: onSignedInWith(EMAIL_LINK_SIGN_IN_METHOD),
    });

    const signOutMutation = useMutation({
        mutationFn: logout,
        onError: (error) =>
            errorAlert(handleClientError(new FormattedError(error, locale))),
        onSuccess: async () => {
            await syncSessionCookie(null);
            // Drop every cached query: the next user signing in on this browser must not
            // see the previous one's data while a refetch is in flight.
            queryClient.clear();
            router.push(redirectPath());
        },
    });

    const stableSignIn = useStableMutation(signInMutation);
    const stableSignInWithGoogle = useStableMutation(signInWithGoogleMutation);
    const stableSignInWithEmailLink = useStableMutation(
        signInWithEmailLinkMutation
    );
    const stableSignOut = useStableMutation(signOutMutation);

    const stateValue = useMemo<AuthStateContextType>(
        () => ({ user, loading, accessToken }),
        [user, loading, accessToken]
    );
    const actionsValue = useMemo<AuthActionsContextType>(
        () => ({
            signIn: stableSignIn,
            signInWithGoogle: stableSignInWithGoogle,
            signInWithEmailLink: stableSignInWithEmailLink,
            signOut: stableSignOut,
            completeSecondFactor: stableCompleteSecondFactor,
        }),
        [
            stableSignIn,
            stableSignInWithGoogle,
            stableSignInWithEmailLink,
            stableSignOut,
            stableCompleteSecondFactor,
        ]
    );

    return (
        <AuthStateContext.Provider value={stateValue}>
            <AuthActionsContext.Provider value={actionsValue}>
                {children}
            </AuthActionsContext.Provider>
        </AuthStateContext.Provider>
    );
}

/**
 * Sign-in, sign-out and second-factor actions without the session state: a component that
 * only calls them does not re-render when the token is renewed or the user changes.
 */
export function useAuthActions(): AuthActionsContextType {
    return useContext(AuthActionsContext);
}

export default function useAuth(): AuthContextType {
    const state = useContext(AuthStateContext);
    const actions = useContext(AuthActionsContext);

    return useMemo(() => ({ ...state, ...actions }), [state, actions]);
}
