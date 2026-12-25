import { globalTranslations } from "@repo/internationalization/translations/global";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const listMock = vi.hoisted(() => vi.fn());
const usersPath = vi.hoisted(
    () => "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)"
);

vi.mock(`${usersPath}/useListUserInvitations`, () => ({
    useListUserInvitations: () => listMock(),
}));
vi.mock(`${usersPath}/useUserCrud`, () => ({
    useUserCrud: () => ({
        createUserMutation: { mutate: vi.fn(), isPending: false },
    }),
}));
vi.mock(`${usersPath}/useUserInvitationActions`, () => ({
    useUserInvitationActions: () => ({
        inviteUserMutation: { mutate: vi.fn(), isPending: false },
    }),
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { CreateUserClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/create/CreateUserClient"
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.users;
const passwordInputs = () =>
    document.querySelectorAll('input[autocomplete="new-password"]');
const answer = (data?: { enabled: boolean }, isError = false) =>
    listMock.mockReturnValue({
        data,
        isError,
        isFetching: false,
        refetch: vi.fn(),
    });

beforeEach(() => listMock.mockReset());
afterEach(cleanup);

describe("CreateUserClient", () => {
    it("shows neither form before the configuration arrives", () => {
        answer();
        render(<CreateUserClient />);

        expect(document.querySelector("form")).toBeNull();
    });

    it("shows the load error instead of guessing a form", () => {
        answer(undefined, true);
        render(<CreateUserClient />);

        expect(
            screen.getByText(copy.messages.invitationsLoadError)
        ).toBeDefined();
        expect(document.querySelector("form")).toBeNull();
    });

    it("invites without a password when email is on", () => {
        answer({ enabled: true });
        render(<CreateUserClient />);

        expect(screen.getByText(copy.form.invite.submit)).toBeDefined();
        expect(passwordInputs()).toHaveLength(0);
    });

    it("keeps the password form without email", () => {
        answer({ enabled: false });
        render(<CreateUserClient />);

        expect(passwordInputs()).toHaveLength(2);
    });
});
