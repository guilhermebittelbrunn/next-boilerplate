"use client";

import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import {
    type Auth,
    type AuthProvider,
    connectAuthEmulator,
    GithubAuthProvider,
    GoogleAuthProvider,
    getAdditionalUserInfo,
    getAuth,
    linkWithPopup,
    OAuthProvider,
    onAuthStateChanged,
    onIdTokenChanged,
    reauthenticateWithPopup,
    reload,
    signInWithCustomToken,
    signInWithEmailAndPassword,
    signInWithEmailLink,
    signInWithPopup,
    signOut,
    type User,
    type UserCredential,
} from "firebase/auth";
import {
    authEmulatorOrigin,
    DEMO_PROJECT_ID,
    DEMO_WEB_API_KEY,
} from "./emulator";
import {
    GITHUB_PROVIDER_ID,
    GOOGLE_PROVIDER_ID,
    MICROSOFT_PROVIDER_ID,
    type SocialProviderId,
} from "./providers";
import type { EmailLinkSignInDTO, SignInDTO } from "./types";

let firebaseApp: FirebaseApp | undefined;
let firebaseAuth: Auth | undefined;

type FirebaseClientConfig = {
    apiKey?: string;
    authDomain?: string;
    projectId?: string;
    storageBucket?: string;
    messagingSenderId?: string;
    appId?: string;
    measurementId?: string;
};

const ENV_NAME_BY_REQUIRED_CONFIG_KEY = {
    apiKey: "NEXT_PUBLIC_FIREBASE_API_KEY",
    authDomain: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    projectId: "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    appId: "NEXT_PUBLIC_FIREBASE_APP_ID",
} as const;

const MOCK_CONFIG = {
    apiKey: "mock",
    authDomain: "mock",
    projectId: "mock",
    appId: "mock",
};

/**
 * The Auth emulator partitions accounts by project id, so the browser has to use the
 * same one the Admin SDK does. Falling back to MOCK_CONFIG here would sign the user in
 * under project "mock", and the profile lookup would then find nothing — a login that
 * appears to succeed and leads to an empty account.
 */
const EMULATOR_CONFIG = {
    apiKey: DEMO_WEB_API_KEY,
    authDomain: "localhost",
    projectId: DEMO_PROJECT_ID,
    appId: DEMO_PROJECT_ID,
};

const readClientConfig = (): FirebaseClientConfig => ({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
});

const listMissingEnvNames = (config: FirebaseClientConfig) =>
    Object.entries(ENV_NAME_BY_REQUIRED_CONFIG_KEY)
        .filter(([key]) => !config[key as keyof FirebaseClientConfig])
        .map(([, envName]) => envName);

const initializeOnce = (config: FirebaseClientConfig) => {
    firebaseApp = getApps()[0] ?? initializeApp(config);
    return firebaseApp;
};

export const AUTH_CLIENT_NOT_CONFIGURED_CODE = "auth/client-not-configured";

/** Carries a Firebase-style `code`, so `FormattedError` answers with the translated copy. */
export class AuthClientNotConfiguredError extends Error {
    readonly code = AUTH_CLIENT_NOT_CONFIGURED_CODE;

    constructor() {
        super(
            "Missing Firebase client configuration. Please set NEXT_PUBLIC_FIREBASE_* environment variables."
        );
        this.name = "AuthClientNotConfiguredError";
    }
}

const resolveClientConfig = (): FirebaseClientConfig | null => {
    const config = readClientConfig();

    if (listMissingEnvNames(config).length === 0) {
        return config;
    }

    // Pointing at the emulator is a complete configuration on its own, so the absent
    // NEXT_PUBLIC_FIREBASE_* values are not an error here.
    if (authEmulatorOrigin()) {
        return EMULATOR_CONFIG;
    }

    if (process.env.NODE_ENV === "development") {
        return MOCK_CONFIG;
    }

    return null;
};

export const isAuthClientConfigured = (): boolean =>
    resolveClientConfig() !== null;

const getFirebaseApp = () => {
    if (firebaseApp) {
        return firebaseApp;
    }

    const config = resolveClientConfig();

    if (!config) {
        throw new AuthClientNotConfiguredError();
    }

    if (config === MOCK_CONFIG) {
        console.warn(
            `⚠️  Firebase client not fully configured. Missing: ${listMissingEnvNames(readClientConfig()).join(", ")}\n` +
                "Please create a .env.local file with these variables."
        );
    }

    return initializeOnce(config);
};

let notConfiguredReported = false;

const reportNotConfiguredOnce = () => {
    if (notConfiguredReported) {
        return;
    }
    notConfiguredReported = true;
    const missing = listMissingEnvNames(readClientConfig());

    // Leaving every variable empty is how a fork opts out of Firebase. Setting only some of
    // them is a broken deploy, so it is reported as an error and not as a notice.
    if (missing.length < Object.keys(ENV_NAME_BY_REQUIRED_CONFIG_KEY).length) {
        console.error(
            `Firebase client configuration is incomplete, sign-in is unavailable. Missing: ${missing.join(", ")}`
        );
        return;
    }

    console.warn(
        `Firebase client not configured, sign-in is unavailable. Missing: ${missing.join(", ")}`
    );
};

// Firebase delivers the first auth state asynchronously; doing the same keeps subscribers
// on a single code path whether or not the client is configured.
const notifySignedOut = (callback: (user: User | null) => void) => {
    let subscribed = true;
    queueMicrotask(() => {
        if (subscribed) {
            callback(null);
        }
    });
    return () => {
        subscribed = false;
    };
};

export const getAuthClient = () => {
    if (firebaseAuth) {
        return firebaseAuth;
    }

    firebaseAuth = getAuth(getFirebaseApp());

    // connectAuthEmulator has to run before any other operation on the Auth object, so
    // it belongs here, at the single place the instance is created, and not at a caller.
    const origin = authEmulatorOrigin();
    if (origin) {
        connectAuthEmulator(firebaseAuth, origin, { disableWarnings: true });
    }

    return firebaseAuth;
};

// export const decodeToken = (token: string) => {
//     const auth = getAuthClient();
//     return auth;
// }

/**
 * Sign in with email and password
 */
export const signIn = ({ email, password }: SignInDTO) => {
    const auth = getAuthClient();
    return signInWithEmailAndPassword(auth, email, password);
};

/**
 * The SDK only accepts a full action URL carrying the sign-in mode and an API key, and
 * reads nothing from it but the code — while the email carries the code alone.
 */
export const signInWithEmailLinkCode = ({
    email,
    oobCode,
}: EmailLinkSignInDTO) => {
    const auth = getAuthClient();
    const actionUrl = new URL(window.location.pathname, window.location.origin);
    actionUrl.searchParams.set("mode", "signIn");
    actionUrl.searchParams.set("oobCode", oobCode);
    actionUrl.searchParams.set("apiKey", auth.app.options.apiKey ?? "");
    return signInWithEmailLink(auth, email, actionUrl.toString());
};

const createFederatedProvider = (
    providerId: SocialProviderId
): AuthProvider => {
    if (providerId === GITHUB_PROVIDER_ID) {
        return new GithubAuthProvider();
    }
    if (providerId === MICROSOFT_PROVIDER_ID) {
        return new OAuthProvider(MICROSOFT_PROVIDER_ID);
    }
    return new GoogleAuthProvider();
};

export const signInWithProvider = (providerId: SocialProviderId) =>
    signInWithPopup(getAuthClient(), createFederatedProvider(providerId));

export const signInWithGoogle = () => signInWithProvider(GOOGLE_PROVIDER_ID);

export const isNewAccount = (credential: UserCredential): boolean =>
    getAdditionalUserInfo(credential)?.isNewUser === true;

const requireCurrentUser = (): User => {
    const user = getAuthClient().currentUser;
    if (!user) {
        throw new Error("No signed-in user");
    }
    return user;
};

/**
 * Links a federated account to the signed-in user. Firebase checks ownership in the popup
 * and refuses an account already linked elsewhere (`auth/credential-already-in-use`).
 */
export const linkProvider = (providerId: SocialProviderId) =>
    linkWithPopup(requireCurrentUser(), createFederatedProvider(providerId));

/**
 * A fresh ID token whose sign-in provider is `providerId`, for operations that need a
 * recent proof of who is at the keyboard. Only the account already linked for that
 * provider passes (`auth/user-mismatch` otherwise).
 */
export const reauthenticateWithProvider = async (
    providerId: SocialProviderId
): Promise<string> => {
    const result = await reauthenticateWithPopup(
        requireCurrentUser(),
        createFederatedProvider(providerId)
    );
    return result.user.getIdToken();
};

/**
 * Sign out the current user
 */
export const logout = () => {
    const auth = getAuthClient();
    return signOut(auth);
};

/**
 * Bootstrap the client SDK session from a custom token (cross-app SSO): the
 * server mints it from the shared session cookie so this origin gets a Firebase
 * user and can emit ID tokens for API calls.
 */
export const loginWithCustomToken = (customToken: string) => {
    const auth = getAuthClient();
    return signInWithCustomToken(auth, customToken);
};

/**
 * Subscribe to auth state changes
 */
export const subscribeToAuthState = (callback: (user: User | null) => void) => {
    if (!isAuthClientConfigured()) {
        reportNotConfiguredOnce();
        return notifySignedOut(callback);
    }
    const auth = getAuthClient();
    return onAuthStateChanged(auth, callback);
};

/**
 * Fires on sign-in, sign-out, and when the ID token is refreshed — use to keep
 * the httpOnly session cookie in sync with Firebase.
 */
export const subscribeToIdTokenState = (
    callback: (user: User | null) => void
) => {
    if (!isAuthClientConfigured()) {
        reportNotConfiguredOnce();
        return notifySignedOut(callback);
    }
    const auth = getAuthClient();
    return onIdTokenChanged(auth, callback);
};

/**
 * Get current ID token (for setting session cookie via API)
 */
export const getIdToken = (forceRefresh?: boolean): Promise<string | null> => {
    const auth = getAuthClient();
    const user = auth.currentUser;

    if (!user) {
        return Promise.resolve(null);
    }
    return user.getIdToken(forceRefresh);
};

/**
 * Re-reads the account from Firebase, then forces a token refresh so the id-token
 * listener re-fires with the fresh record.
 *
 * Both halves are needed: profile fields such as `emailVerified` come from the
 * account record and a token refresh alone leaves them stale, while a reload alone
 * notifies no subscriber.
 */
export const reloadCurrentUser = async (): Promise<User | null> => {
    const auth = getAuthClient();
    const user = auth.currentUser;

    if (!user) {
        return null;
    }

    await reload(user);
    await user.getIdToken(true);
    return auth.currentUser;
};
