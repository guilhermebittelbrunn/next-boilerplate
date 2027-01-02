// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CapturedMutation = { mutationFn: (values: unknown) => Promise<unknown> };
type NewAccount = (account: { idToken: string; locale: string }) => unknown;

const ORIGIN = { source: "newsletter" };

const { mutations, providerProps, signUpMock, providerMock, joinMock } =
    vi.hoisted(() => ({
        mutations: [] as CapturedMutation[],
        providerProps: [] as { onNewAccount?: NewAccount }[],
        signUpMock: vi.fn(),
        providerMock: vi.fn(),
        joinMock: vi.fn(),
    }));

vi.mock("@/shared/lib/signupOrigin", () => ({
    readWebSignupOrigin: () => ORIGIN,
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        removeHeader: vi.fn(),
        setAuthorizationHeader: vi.fn(),
        authApi: { signUp: signUpMock, signInWithProvider: providerMock },
        waitlist: { join: joinMock },
    },
}));
vi.mock("@tanstack/react-query", () => ({
    useMutation: (options: CapturedMutation) => {
        mutations.push(options);
        return { isPending: false, mutate: vi.fn() };
    },
}));
vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        accessToken: null,
        loading: false,
        user: null,
        signIn: { isPending: false, mutate: vi.fn() },
        signInWithGoogle: { isPending: false, mutate: vi.fn() },
    }),
}));
vi.mock("@repo/design-system/providers/auth", () => ({
    AuthProviderWithAlerts: (props: {
        children: ReactNode;
        onNewAccount?: NewAccount;
    }) => {
        providerProps.push(props);
        return props.children;
    },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: vi.fn(), successAlert: vi.fn() }),
}));
vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => vi.fn(),
}));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "en" }),
    usePathname: () => "/en/sign-up",
    useRouter: () => ({ push: vi.fn() }),
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { default: ClientLayout } = await import("@/app/[locale]/clientLayout");
const { SignUpFormClient } = await import(
    "@/app/[locale]/sign-up/components/sign-up-form-client"
);
const { WaitlistFormClient } = await import(
    "@/app/[locale]/components/waitlist/waitlist-form-client"
);

const firstMutationOf = (element: ReactNode): CapturedMutation => {
    renderToString(<LocaleProvider>{element}</LocaleProvider>);
    const [mutation] = mutations;
    if (!mutation) {
        throw new Error("no mutation was registered");
    }
    return mutation;
};

beforeEach(() => {
    vi.clearAllMocks();
    mutations.length = 0;
    providerProps.length = 0;
});
afterEach(cleanup);

describe("landing requests carry where the visitor came from", () => {
    it("registers a new social account with the origin", async () => {
        render(<ClientLayout>landing</ClientLayout>);

        await providerProps[0]?.onNewAccount?.({ idToken: "t", locale: "en" });

        expect(providerMock).toHaveBeenCalledWith({
            idToken: "t",
            locale: "en",
            signupOrigin: ORIGIN,
        });
    });

    it("creates a password account with the origin", async () => {
        const createAccount = firstMutationOf(<SignUpFormClient available />);

        await createAccount.mutationFn({ email: "qa@example.com" });

        expect(signUpMock).toHaveBeenCalledWith(
            expect.objectContaining({ signupOrigin: ORIGIN })
        );
    });

    it("joins the waitlist with the origin and keeps the page as source", async () => {
        const join = firstMutationOf(
            <WaitlistFormClient available source="pricing" />
        );

        await join.mutationFn({ email: "qa@example.com", consent: true });

        expect(joinMock).toHaveBeenCalledWith(
            expect.objectContaining({
                signupOrigin: ORIGIN,
                source: "pricing",
            })
        );
    });
});
