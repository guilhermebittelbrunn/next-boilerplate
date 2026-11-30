import { globalTranslations } from "@repo/internationalization/translations/global";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
