import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: pushMock }),
}));

const { UnsavedChangesProvider, useGuardedLinkNavigate } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const { useUnsavedChangesGuard } = await import(
    "@/shared/hooks/useUnsavedChangesGuard"
);

const unsavedChangesCopy =
    globalTranslations["pt-br"].apps.app.shared.unsavedChanges;
const DESTINATION = "/pt-br/entities";

type NavigateHandler =
    | ((event: { preventDefault: () => void }) => void)
    | undefined;

const captured: {
    onNavigate: NavigateHandler;
    confirmNavigation: (href: string) => void;
} = { onNavigate: undefined, confirmNavigation: vi.fn() };

function LinkProbe() {
    const guardNavigation = useGuardedLinkNavigate();
    captured.onNavigate = guardNavigation(DESTINATION);
    return null;
}

function DirtyProbe({ dirty }: { readonly dirty: boolean }) {
    const { confirmNavigation } = useUnsavedChangesGuard(dirty);
    captured.confirmNavigation = confirmNavigation;
    return null;
}

function FormProbe() {
    const form = useForm<{ name: string }>({ defaultValues: { name: "" } });
    useUnsavedChangesGuard(form.formState.isDirty);
    return <input aria-label="name" {...form.register("name")} />;
}

function navigateThroughLink() {
    const event = { preventDefault: vi.fn() };
    act(() => {
        captured.onNavigate?.(event);
    });
    return event;
}

function dispatchBeforeUnload() {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event;
}

function renderGuarded(dirty: boolean) {
    return render(
        <UnsavedChangesProvider>
            <LinkProbe />
            <DirtyProbe dirty={dirty} />
        </UnsavedChangesProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    captured.onNavigate = undefined;
});

describe("useUnsavedChangesGuard com provider", () => {
    it("formulário limpo deixa o link navegar e não abre o diálogo", () => {
        renderGuarded(false);

        const event = navigateThroughLink();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("formulário alterado cancela o link e abre o diálogo traduzido", () => {
        renderGuarded(true);

        const event = navigateThroughLink();

        expect(event.preventDefault).toHaveBeenCalledTimes(1);
        expect(screen.getByRole("alertdialog")).toBeTruthy();
        expect(screen.getByText(unsavedChangesCopy.title)).toBeTruthy();
        expect(screen.getByText(unsavedChangesCopy.description)).toBeTruthy();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("continuar editando fecha o diálogo sem navegar", () => {
        renderGuarded(true);
        navigateThroughLink();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );

        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("sair sem salvar navega uma vez para o destino do link", () => {
        renderGuarded(true);
        navigateThroughLink();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.leave })
        );

        expect(pushMock).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledWith(DESTINATION);
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("foco inicial fica em continuar editando", () => {
        renderGuarded(true);
        navigateThroughLink();

        expect(document.activeElement?.textContent).toBe(
            unsavedChangesCopy.stay
        );
    });

    it("confirmNavigation abre o diálogo com alteração e navega direto sem", () => {
        const { rerender } = renderGuarded(true);

        act(() => captured.confirmNavigation(DESTINATION));
        expect(screen.getByRole("alertdialog")).toBeTruthy();
        expect(pushMock).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );
        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
                <DirtyProbe dirty={false} />
            </UnsavedChangesProvider>
        );
        act(() => captured.confirmNavigation(DESTINATION));

        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(pushMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("desmontar o formulário libera o bloqueio", () => {
        const { rerender } = renderGuarded(true);

        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
            </UnsavedChangesProvider>
        );
        const event = navigateThroughLink();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
    });

    it("digitar num formulário do React Hook Form passa a bloquear", () => {
        render(
            <UnsavedChangesProvider>
                <LinkProbe />
                <FormProbe />
            </UnsavedChangesProvider>
        );
        expect(navigateThroughLink().preventDefault).not.toHaveBeenCalled();

        fireEvent.change(screen.getByLabelText("name"), {
            target: { value: "qa" },
        });

        expect(navigateThroughLink().preventDefault).toHaveBeenCalledTimes(1);
    });
});

describe("beforeunload", () => {
    it("só pede confirmação enquanto há alteração", () => {
        const { rerender } = renderGuarded(true);
        expect(dispatchBeforeUnload().defaultPrevented).toBe(true);

        rerender(
            <UnsavedChangesProvider>
                <LinkProbe />
                <DirtyProbe dirty={false} />
            </UnsavedChangesProvider>
        );

        expect(dispatchBeforeUnload().defaultPrevented).toBe(false);
    });
});

describe("sem provider", () => {
    it("o link segue sem handler e confirmNavigation navega direto", () => {
        render(
            <>
                <LinkProbe />
                <DirtyProbe dirty />
            </>
        );

        expect(captured.onNavigate).toBeUndefined();
        act(() => captured.confirmNavigation(DESTINATION));
        expect(pushMock).toHaveBeenCalledWith(DESTINATION);
        expect(dispatchBeforeUnload().defaultPrevented).toBe(true);
    });
});

describe("onProceed", () => {
    function ProceedProbe({ onProceed }: { readonly onProceed: () => void }) {
        const guardNavigation = useGuardedLinkNavigate();
        captured.onNavigate = guardNavigation(DESTINATION, onProceed);
        return null;
    }

    function renderWithProceed(dirty: boolean, onProceed: () => void) {
        return render(
            <UnsavedChangesProvider>
                <ProceedProbe onProceed={onProceed} />
                <DirtyProbe dirty={dirty} />
            </UnsavedChangesProvider>
        );
    }

    it("é chamado uma vez quando o link segue sem bloqueio", () => {
        const onProceed = vi.fn();
        renderWithProceed(false, onProceed);

        navigateThroughLink();

        expect(onProceed).toHaveBeenCalledTimes(1);
    });

    it("com bloqueio, só é chamado em sair sem salvar, depois de navegar", () => {
        const onProceed = vi.fn(() => {
            expect(pushMock).toHaveBeenCalledWith(DESTINATION);
        });
        renderWithProceed(true, onProceed);

        navigateThroughLink();
        expect(onProceed).not.toHaveBeenCalled();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.leave })
        );

        expect(onProceed).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledTimes(1);
    });

    it("continuar editando não chama o callback e não deixa resíduo", () => {
        const onProceed = vi.fn();
        const { rerender } = renderWithProceed(true, onProceed);
        navigateThroughLink();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );
        expect(onProceed).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();

        rerender(
            <UnsavedChangesProvider>
                <ProceedProbe onProceed={onProceed} />
                <DirtyProbe dirty={false} />
            </UnsavedChangesProvider>
        );
        navigateThroughLink();
        expect(onProceed).toHaveBeenCalledTimes(1);
    });

    it("sem provider, devolve um handler que chama o callback", () => {
        const onProceed = vi.fn();
        render(<ProceedProbe onProceed={onProceed} />);

        const event = navigateThroughLink();

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(onProceed).toHaveBeenCalledTimes(1);
    });
});

describe("foco ao fechar o diálogo", () => {
    const ORIGIN_LABEL = "origem";

    function OriginLink() {
        const guardNavigation = useGuardedLinkNavigate();
        return (
            <a
                href={DESTINATION}
                onClick={(event) => {
                    guardNavigation(DESTINATION)?.(event);
                }}
            >
                {ORIGIN_LABEL}
            </a>
        );
    }

    function Shell({
        dirty = true,
        originMounted = true,
        container,
        sidebarTrigger = false,
    }: {
        readonly dirty?: boolean;
        readonly originMounted?: boolean;
        readonly container?: "popover" | "closing-dialog" | "tooltip-state";
        readonly sidebarTrigger?: boolean;
    }) {
        const origin = originMounted ? <OriginLink /> : null;
        return (
            <UnsavedChangesProvider>
                <DirtyProbe dirty={dirty} />
                {sidebarTrigger && (
                    <button data-sidebar="trigger" type="button">
                        menu
                    </button>
                )}
                {container === "popover" && (
                    <>
                        <button aria-controls="popover-content" type="button">
                            abridor
                        </button>
                        <div id="popover-content">{origin}</div>
                    </>
                )}
                {container === "closing-dialog" && (
                    <div data-state="closed" role="dialog">
                        {origin}
                    </div>
                )}
                {container === "tooltip-state" && (
                    <div data-state="closed">{origin}</div>
                )}
                {container === undefined && origin}
            </UnsavedChangesProvider>
        );
    }

    function openFromOrigin() {
        const origin = screen.getByRole("link", { name: ORIGIN_LABEL });
        origin.focus();
        fireEvent.click(origin);
    }

    function stay() {
        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );
    }

    it("origem ainda montada recebe o foco de volta", async () => {
        render(<Shell sidebarTrigger />);
        openFromOrigin();

        stay();

        await waitFor(() =>
            expect(document.activeElement?.textContent).toBe(ORIGIN_LABEL)
        );
    });

    it("origem desmontada dentro de um contêiner: o foco vai a quem o abriu", async () => {
        const { rerender } = render(
            <Shell container="popover" sidebarTrigger />
        );
        openFromOrigin();
        rerender(
            <Shell container="popover" originMounted={false} sidebarTrigger />
        );

        stay();

        await waitFor(() =>
            expect(document.activeElement?.textContent).toBe("abridor")
        );
    });

    it("origem desmontada sem abridor: o foco vai ao botão do menu lateral", async () => {
        const { rerender } = render(<Shell sidebarTrigger />);
        openFromOrigin();
        rerender(<Shell originMounted={false} sidebarTrigger />);

        stay();

        await waitFor(() =>
            expect(document.activeElement?.getAttribute("data-sidebar")).toBe(
                "trigger"
            )
        );
    });

    it("origem num diálogo que está fechando não recebe o foco", async () => {
        render(<Shell container="closing-dialog" sidebarTrigger />);
        openFromOrigin();

        stay();

        await waitFor(() =>
            expect(document.activeElement?.getAttribute("data-sidebar")).toBe(
                "trigger"
            )
        );
    });

    it("data-state fechado fora de diálogo ou menu não desqualifica a origem", async () => {
        render(<Shell container="tooltip-state" sidebarTrigger />);
        openFromOrigin();

        stay();

        await waitFor(() =>
            expect(document.activeElement?.textContent).toBe(ORIGIN_LABEL)
        );
    });

    it("sem origem, abridor nem botão do menu, fechar não lança", async () => {
        const { rerender } = render(<Shell />);
        openFromOrigin();
        rerender(<Shell originMounted={false} />);

        expect(() => stay()).not.toThrow();

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull()
        );
    });
});
