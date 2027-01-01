import { globalTranslations } from "@repo/internationalization/translations/global";
import { UserType } from "@repo/sdk/src/types";
import { setCookie } from "@repo/shared/utils/helpers/cookies";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock, updateMutateMock } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    updateMutateMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br", id: "p1" }),
    useRouter: () => ({ push: pushMock, back: vi.fn() }),
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ user: { uid: "admin-uid" } }),
}));

const user = {
    id: "p1",
    uid: "uid-1",
    email: "ana@example.com",
    displayName: "Ana",
    type: UserType.COMMON,
};

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useFindUserById",
    () => ({ useFindUserById: () => ({ data: user }) })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(hooks)/useUserCrud",
    () => ({
        useUserCrud: () => ({
            updateUserMutation: { mutate: updateMutateMock },
        }),
    })
);

const { EditUserClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/users/(pages)/edit/[id]/EditUserClient"
);

const { form } = globalTranslations["pt-br"].apps.app.pages.admin.users;

const ONE_HOUR_IN_SECONDS = 3600;

beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
    updateMutateMock.mockImplementation((_, options) => options.onSuccess());
});

describe.each([
    [true, "/pt-br/admin/users/p1"],
    [false, "/pt-br/admin/users"],
])("edit user with returnToOverview=%s", (returnToOverview, url) => {
    it("returns there after saving", async () => {
        render(<EditUserClient returnToOverview={returnToOverview} />);

        fireEvent.click(screen.getByRole("button", { name: form.save }));

        await waitFor(() => expect(pushMock).toHaveBeenCalledWith(url));
    });

    it("returns there on back", () => {
        render(<EditUserClient returnToOverview={returnToOverview} />);

        fireEvent.click(
            screen.getByRole("button", {
                name: globalTranslations["pt-br"].components.footer.back,
            })
        );

        expect(pushMock).toHaveBeenCalledWith(url);
    });
});
