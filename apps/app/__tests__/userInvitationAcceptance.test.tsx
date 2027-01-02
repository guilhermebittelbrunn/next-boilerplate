import { globalTranslations } from "@repo/internationalization/translations/global";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    preview: vi.fn(),
    accept: vi.fn(),
    signIn: vi.fn(),
    errorAlert: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        user: {
            previewInvitation: mocks.preview,
            acceptInvitation: mocks.accept,
        },
    },
}));
vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: null }),
    useAuthActions: () => ({
        signIn: { mutate: mocks.signIn, isError: false },
        signOut: { mutate: vi.fn(), isPending: false },
    }),
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: mocks.errorAlert }),
}));
vi.mock("@/shared/lib/formatDisplayDateTime", () => ({
    useFormatDisplayDateTime: () => (value: string) => value,
}));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

const { UserInvitationAcceptance } = await import(
    "@/app/[locale]/(unauthenticated)/invite/account/components/UserInvitationAcceptance"
);

const copy = globalTranslations["pt-br"].apps.app.pages.userInvitation;
const PASSWORD = "a-long-enough-password";

const apiError = (code: string) =>
    Object.assign(new AxiosError(code), {
        response: { data: { error: { code } } },
    });

function renderPage(
    token: string | null = "token",
    signedInEmail: string | null = null
) {
    return render(
        <QueryClientProvider client={new QueryClient()}>
            <UserInvitationAcceptance
                signedInEmail={signedInEmail}
                token={token}
            />
        </QueryClientProvider>
    );
}

async function submit() {
    const button = await screen.findByRole("button", {
        name: copy.form.submit,
    });
    const [password, confirmation] = Array.from(
        document.querySelectorAll('input[autocomplete="new-password"]')
    );
    fireEvent.change(password, { target: { value: PASSWORD } });
    fireEvent.change(confirmation, { target: { value: PASSWORD } });
    fireEvent.click(button);
    fireEvent.click(button);
}

beforeEach(() => {
    vi.clearAllMocks();
    mocks.preview.mockResolvedValue({
        email: "a@example.com",
        expiresAt: "2999-01-01",
    });
    mocks.accept.mockResolvedValue({ email: "a@example.com" });
});
afterEach(cleanup);

describe("UserInvitationAcceptance", () => {
    it("shows the dead link card without a token and calls nothing", () => {
        renderPage(null);

        expect(screen.getByText(copy.invalid.title)).toBeDefined();
        expect(mocks.preview).not.toHaveBeenCalled();
    });

    it("shows the same card for a refused token", async () => {
        mocks.preview.mockRejectedValue(apiError("USER_INVITATION_INVALID"));
        renderPage();

        expect(await screen.findByText(copy.invalid.title)).toBeDefined();
    });

    it("offers a retry when the API never answered", async () => {
        mocks.preview.mockRejectedValue(new Error("network"));
        renderPage();

        expect(await screen.findByText(copy.loadError.title)).toBeDefined();
    });

    it("asks a signed-in visitor to sign out first", async () => {
        renderPage("token", "other@example.com");

        expect(
            await screen.findByRole("button", { name: copy.signedIn.signOut })
        ).toBeDefined();
        expect(screen.queryByText(copy.form.submit)).toBeNull();
    });

    it("accepts once and signs in with the password just set", async () => {
        renderPage();
        await submit();

        await waitFor(() =>
            expect(mocks.signIn).toHaveBeenCalledWith({
                email: "a@example.com",
                password: PASSWORD,
            })
        );
        expect(mocks.accept).toHaveBeenCalledTimes(1);
    });

    it("shows a refused password on the field and lets the person retry", async () => {
        mocks.accept.mockRejectedValueOnce(
            apiError("AUTH_PASSWORD_COMPROMISED")
        );
        renderPage();
        await submit();

        await screen.findByText(
            globalTranslations["pt-br"].packages.utils.apiErrors
                .AUTH_PASSWORD_COMPROMISED
        );
        expect(mocks.errorAlert).not.toHaveBeenCalled();

        await submit();
        await waitFor(() => expect(mocks.signIn).toHaveBeenCalled());
        expect(mocks.accept).toHaveBeenCalledTimes(2);
    });

    it("leads to sign-in when the address already has an account", async () => {
        mocks.accept.mockRejectedValue(
            apiError("USERS_AUTH_EMAIL_ALREADY_IN_USE")
        );
        renderPage();
        await submit();

        expect(await screen.findByText(copy.emailInUse.title)).toBeDefined();
        expect(mocks.errorAlert).not.toHaveBeenCalled();
    });
});
