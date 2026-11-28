import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { type ReactElement, StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    confirmEmailChangeMock,
    confirmEmailVerificationMock,
    logoutMock,
    reloadCurrentUserMock,
} = vi.hoisted(() => ({
    confirmEmailChangeMock: vi.fn(),
    confirmEmailVerificationMock: vi.fn(),
    logoutMock: vi.fn(),
    reloadCurrentUserMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            confirmEmailChange: (...args: unknown[]) =>
                confirmEmailChangeMock(...args),
            confirmEmailVerification: (...args: unknown[]) =>
                confirmEmailVerificationMock(...args),
        },
    },
}));

vi.mock("@repo/auth/client", () => ({
    logout: () => logoutMock(),
    reloadCurrentUser: () => reloadCurrentUserMock(),
}));

vi.mock("@repo/seo/metadata", () => ({
    createMetadata: (value: unknown) => value,
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

const { default: VerifyEmail } = await import(
    "@/app/[locale]/(unauthenticated)/verify-email/page"
);
const { ConfirmEmailChangeResult } = await import(
    "@/app/[locale]/(unauthenticated)/verify-email/components/ConfirmEmailChangeResult"
);
const { VerifyEmailResult } = await import(
    "@/app/[locale]/(unauthenticated)/verify-email/components/VerifyEmailResult"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const verificationCopy =
    globalTranslations["pt-br"].apps.app.pages.emailVerification;
const changeCopy = verificationCopy.changeEmail;

async function pageFor(searchParams: Record<string, string | string[]>) {
    return (await VerifyEmail({
        params: Promise.resolve({ locale: "pt-br" }),
        searchParams: Promise.resolve(searchParams),
    })) as { type: unknown; props: { oobCode: string | null } };
}

const CONFIRMED = { confirmed: true };
const MACROTASK_ROUNDS = 5;

async function flushMacrotasks() {
    await act(async () => {
        for (let round = 0; round < MACROTASK_ROUNDS; round++) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
    });
}

const neverSettles = () =>
    new Promise<never>(() => {
        return;
    });

beforeEach(() => {
    vi.clearAllMocks();
    confirmEmailChangeMock.mockResolvedValue(CONFIRMED);
    confirmEmailVerificationMock.mockResolvedValue(CONFIRMED);
    logoutMock.mockResolvedValue(undefined);
    reloadCurrentUserMock.mockResolvedValue(null);
});

const RENDER_MODES = [
    { mode: "StrictMode", strict: true },
    { mode: "sem StrictMode", strict: false },
];

function renderResult(ui: ReactElement, strict = true) {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    const wrap = (element: ReactElement) => {
        const tree = (
            <QueryClientProvider client={queryClient}>
                {element}
            </QueryClientProvider>
        );
        return strict ? <StrictMode>{tree}</StrictMode> : tree;
    };
    const result = render(wrap(ui));
    return { rerender: (next: ReactElement) => result.rerender(wrap(next)) };
}

function apiError(code: string): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError(
        "Request failed",
        "ERR_BAD_RESPONSE",
        config,
        {},
        {
            status: 500,
            statusText: "Internal Server Error",
            headers,
            config,
            data: { error: { code } },
        }
    );
}

describe("verify-email page", () => {
    it("routes the email change mode to its own result", async () => {
        const element = await pageFor({
            oobCode: "code-1",
            mode: "verifyAndChangeEmail",
        });

        expect(element.type).toBe(ConfirmEmailChangeResult);
        expect(element.props.oobCode).toBe("code-1");
    });

    it("keeps the verification result when no mode is given", async () => {
        const element = await pageFor({ oobCode: "code-1" });

        expect(element.type).toBe(VerifyEmailResult);
    });

    it("keeps the verification result for any other mode", async () => {
        const element = await pageFor({ oobCode: "code-1", mode: "other" });

        expect(element.type).toBe(VerifyEmailResult);
    });

    it("hands an empty code to the change result as missing", async () => {
        const element = await pageFor({
            oobCode: "",
            mode: "verifyAndChangeEmail",
        });

        expect(element.props.oobCode).toBeNull();
    });
});

describe("ConfirmEmailChangeResult", () => {
    it("spends the code once per mount, even with effects run twice", async () => {
        confirmEmailChangeMock.mockImplementation(neverSettles);
        const { rerender } = renderResult(
            <ConfirmEmailChangeResult oobCode="code-1" />
        );
        rerender(<ConfirmEmailChangeResult oobCode="code-1" />);
        await waitFor(() => {
            expect(confirmEmailChangeMock).toHaveBeenCalled();
        });
        await flushMacrotasks();

        expect(confirmEmailChangeMock).toHaveBeenCalledTimes(1);
        expect(confirmEmailChangeMock).toHaveBeenCalledWith({
            oobCode: "code-1",
        });
        expect(confirmEmailVerificationMock).not.toHaveBeenCalled();
        expect(screen.getByText(changeCopy.confirming)).toBeTruthy();
    });

    it("shows the invalid link card without a code and spends nothing", () => {
        renderResult(<ConfirmEmailChangeResult oobCode={null} />);

        expect(
            screen.getByText(verificationCopy.invalidLink.title)
        ).toBeTruthy();
        expect(confirmEmailChangeMock).not.toHaveBeenCalled();
    });

    describe.each(RENDER_MODES)("$mode", ({ strict }) => {
        it("sends the user to sign in again after the change", async () => {
            renderResult(<ConfirmEmailChangeResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(changeCopy.success.title)
            ).toBeTruthy();
            const link = screen.getByRole("link", {
                name: changeCopy.signIn,
            }) as HTMLAnchorElement;
            expect(link.getAttribute("href")).toBe("/pt-br/sign-in");
            expect(confirmEmailChangeMock).toHaveBeenCalledTimes(1);
            expect(logoutMock).toHaveBeenCalledTimes(1);
        });

        it("tells a saved change apart when only ending the sessions failed", async () => {
            confirmEmailChangeMock.mockRejectedValue(
                apiError("AUTH_SESSIONS_NOT_REVOKED")
            );
            renderResult(<ConfirmEmailChangeResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(
                    globalTranslations["pt-br"].packages.utils.apiErrors
                        .AUTH_SESSIONS_NOT_REVOKED
                )
            ).toBeTruthy();
            expect(screen.getByText(changeCopy.success.title)).toBeTruthy();
            expect(screen.queryByText(changeCopy.error.title)).toBeNull();
            const link = screen.getByRole("link", {
                name: changeCopy.signIn,
            }) as HTMLAnchorElement;
            expect(link.getAttribute("href")).toBe("/pt-br/sign-in");
        });

        it("keeps the error card for any other code", async () => {
            confirmEmailChangeMock.mockRejectedValue(
                apiError("AUTH_OOB_CODE_EXPIRED")
            );
            renderResult(<ConfirmEmailChangeResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(changeCopy.error.title)
            ).toBeTruthy();
            expect(screen.queryByText(changeCopy.success.title)).toBeNull();
        });

        it("shows the error card with a way back to the panel", async () => {
            confirmEmailChangeMock.mockRejectedValue(new Error("network"));
            renderResult(<ConfirmEmailChangeResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(changeCopy.error.title)
            ).toBeTruthy();
            const link = screen.getByRole("link", {
                name: verificationCopy.goToPanel,
            }) as HTMLAnchorElement;
            expect(link.getAttribute("href")).toBe("/pt-br");
            expect(logoutMock).not.toHaveBeenCalled();
        });
    });
});

describe("VerifyEmailResult", () => {
    it("spends the code once per mount, even with effects run twice", async () => {
        confirmEmailVerificationMock.mockImplementation(neverSettles);
        const { rerender } = renderResult(
            <VerifyEmailResult oobCode="code-1" />
        );
        rerender(<VerifyEmailResult oobCode="code-1" />);
        await waitFor(() => {
            expect(confirmEmailVerificationMock).toHaveBeenCalled();
        });
        await flushMacrotasks();

        expect(confirmEmailVerificationMock).toHaveBeenCalledTimes(1);
        expect(confirmEmailVerificationMock).toHaveBeenCalledWith({
            oobCode: "code-1",
        });
        expect(confirmEmailChangeMock).not.toHaveBeenCalled();
        expect(screen.getByText(verificationCopy.confirming)).toBeTruthy();
    });

    it("shows the invalid link card without a code and spends nothing", () => {
        renderResult(<VerifyEmailResult oobCode={null} />);

        expect(
            screen.getByText(verificationCopy.invalidLink.title)
        ).toBeTruthy();
        expect(confirmEmailVerificationMock).not.toHaveBeenCalled();
    });

    describe.each(RENDER_MODES)("$mode", ({ strict }) => {
        it("shows the success card once the address is confirmed", async () => {
            renderResult(<VerifyEmailResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(verificationCopy.success.title)
            ).toBeTruthy();
            const link = screen.getByRole("link", {
                name: verificationCopy.goToPanel,
            }) as HTMLAnchorElement;
            expect(link.getAttribute("href")).toBe("/pt-br");
            expect(confirmEmailVerificationMock).toHaveBeenCalledTimes(1);
            expect(reloadCurrentUserMock).toHaveBeenCalledTimes(1);
        });

        it("shows the error card when the code is refused", async () => {
            confirmEmailVerificationMock.mockRejectedValue(
                apiError("AUTH_OOB_CODE_EXPIRED")
            );
            renderResult(<VerifyEmailResult oobCode="code-1" />, strict);

            expect(
                await screen.findByText(verificationCopy.error.title)
            ).toBeTruthy();
            expect(
                screen.queryByText(verificationCopy.success.title)
            ).toBeNull();
        });
    });
});
