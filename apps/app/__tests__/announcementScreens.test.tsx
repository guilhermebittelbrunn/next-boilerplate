import { setCookie } from "@repo/shared/utils/helpers/cookies";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, findMock, updateMock, createMock, endMock } = vi.hoisted(
    () => ({
        listMock: vi.fn(),
        findMock: vi.fn(),
        updateMock: vi.fn(),
        createMock: vi.fn(),
        endMock: vi.fn(),
    })
);

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br", id: "a1" }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(hooks)/useListAnnouncements",
    () => ({ useListAnnouncements: () => listMock() })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(hooks)/useFindAnnouncementById",
    () => ({ useFindAnnouncementById: () => findMock() })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(hooks)/useAnnouncementCrud",
    () => ({
        useAnnouncementCrud: () => ({
            createAnnouncementMutation: {
                mutate: createMock,
                isPending: false,
            },
            updateAnnouncementMutation: {
                mutate: updateMock,
                isPending: false,
            },
            endAnnouncementMutation: { mutateAsync: endMock },
        }),
    })
);

const { AnnouncementsListClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(pages)/(home)/AnnouncementsListClient"
);
const { EditAnnouncementClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(pages)/edit/[id]/EditAnnouncementClient"
);
const { default: CreateAnnouncementPage } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(pages)/create/page"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const copy = globalTranslations["pt-br"].apps.app.pages.admin.announcements;
const ONE_HOUR_IN_SECONDS = 3600;

vi.stubGlobal(
    "ResizeObserver",
    class {
        observe() {
            return;
        }
        unobserve() {
            return;
        }
        disconnect() {
            return;
        }
    }
);

const announcement = (patch: Record<string, unknown> = {}) => ({
    id: "a1",
    level: "info",
    messages: { "pt-br": "Manutenção no sábado", en: null, es: null },
    defaultLocale: "pt-br",
    linkUrl: null,
    startsAt: "2020-01-01T12:00:00.000Z",
    endsAt: "2099-01-01T12:00:00.000Z",
    status: "active",
    ...patch,
});

const listState = (patch: Record<string, unknown> = {}) => ({
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    ...patch,
});

const found = (patch?: Record<string, unknown>) =>
    findMock.mockReturnValue({
        data: announcement(patch),
        error: null,
        isLoading: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    });

const saveButton = () => screen.queryByRole("button", { name: copy.form.save });

beforeEach(() => {
    vi.clearAllMocks();
    setCookie("x-locale", "pt-br", ONE_HOUR_IN_SECONDS);
});

afterEach(cleanup);

describe("announcements list", () => {
    it("offers actions only on announcements that have not ended", () => {
        listMock.mockReturnValue(
            listState({
                data: [
                    announcement(),
                    announcement({ id: "a2", status: "ended" }),
                ],
            })
        );

        render(<AnnouncementsListClient />);

        const actions = screen
            .getAllByRole("row")
            .slice(1)
            .map((row) => row.querySelectorAll("button").length);
        expect(actions).toEqual([1, 0]);
    });

    it("offers to create the first one when the list is empty", () => {
        listMock.mockReturnValue(listState());

        render(<AnnouncementsListClient />);

        expect(screen.getByText(copy.list.empty)).toBeTruthy();
        expect(
            screen.getByRole("button", { name: copy.list.create })
        ).toBeTruthy();
    });

    it("shows the load error instead of the table", () => {
        listMock.mockReturnValue(listState({ isError: true }));

        render(<AnnouncementsListClient />);

        expect(screen.getByText(copy.messages.listLoadError)).toBeTruthy();
        expect(screen.queryByRole("table")).toBeNull();
    });
});

describe("announcement edit screen", () => {
    it("is read-only once the announcement has ended", () => {
        found({ status: "ended" });

        render(<EditAnnouncementClient />);

        expect(screen.getByText(copy.form.endedNotice)).toBeTruthy();
        expect(document.querySelector("fieldset")?.disabled).toBe(true);
        expect(saveButton()).toBeNull();
    });

    it("sends the stored window and default language when saving", async () => {
        found();

        render(<EditAnnouncementClient />);
        fireEvent.click(saveButton() as HTMLElement);

        await waitFor(() => expect(updateMock).toHaveBeenCalled());
        expect(updateMock.mock.calls[0][0]).toMatchObject({
            id: "a1",
            defaultLocale: "pt-br",
            startsAt: "2020-01-01T12:00:00.000Z",
            endsAt: "2099-01-01T12:00:00.000Z",
        });
    });

    it("says it was not found for an unknown id", () => {
        findMock.mockReturnValue({
            data: undefined,
            error: {
                isAxiosError: true,
                response: {
                    data: { error: { code: "ANNOUNCEMENT_NOT_FOUND" } },
                },
            },
            isLoading: false,
            isError: true,
            isFetching: false,
            refetch: vi.fn(),
        });

        render(<EditAnnouncementClient />);

        expect(document.body.textContent).toContain("Aviso não encontrado.");
        expect(saveButton()).toBeNull();
    });
});

describe("announcement create screen", () => {
    it("shows each missing field and sends nothing", async () => {
        render(<CreateAnnouncementPage />);
        fireEvent.click(saveButton() as HTMLElement);

        await waitFor(() =>
            expect(
                screen.getByText(copy.form.errors.messageRequired)
            ).toBeTruthy()
        );
        expect(createMock).not.toHaveBeenCalled();
    });
});
