import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("input-otp", async (importOriginal) => {
    const original = await importOriginal<typeof import("input-otp")>();
    const OTPInput = (props: ComponentProps<typeof original.OTPInput>) => (
        <original.OTPInput {...props} pushPasswordManagerStrategy="none" />
    );
    return { ...original, OTPInput };
});

class NoopObserver {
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
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;

window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
})) as unknown as typeof window.matchMedia;

vi.mock("@repo/auth/provider", () => ({
    default: () => ({ signOut: { mutate: vi.fn(), isPending: false } }),
}));

const { AccountSecondFactorCodeDialog } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountSecondFactorCodeDialog"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const dictionary = globalTranslations["pt-br"];
const secondFactorCopy =
    dictionary.apps.app.pages.common.account.security.secondFactor;
const apiErrors = dictionary.packages.utils.apiErrors;

const BAD_REQUEST_STATUS = 400;
const CONFIRM_LABEL = "confirmar-codigo";

function refusal(code: string): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError(
        "Request failed",
        "ERR_BAD_REQUEST",
        config,
        {},
        {
            status: BAD_REQUEST_STATUS,
            statusText: "Bad Request",
            headers,
            config,
            data: { error: { code } },
        }
    );
}

function renderDialog(
    props: Partial<ComponentProps<typeof AccountSecondFactorCodeDialog>> = {}
) {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(
        <AccountSecondFactorCodeDialog
            accepts="any"
            codeLabel="codigo"
            confirmLabel={CONFIRM_LABEL}
            description="descricao-do-dialogo"
            isPending={false}
            onOpenChange={onOpenChange}
            onSubmit={onSubmit}
            open
            title="titulo-do-dialogo"
            {...props}
        />
    );
    return { onSubmit: props.onSubmit ?? onSubmit, onOpenChange };
}

function codeInput(): HTMLInputElement {
    const input =
        document.querySelector<HTMLInputElement>('input[name="code"]');
    if (!input) {
        throw new Error("the code field was not rendered");
    }
    return input;
}

async function submitWith(value: string) {
    fireEvent.change(codeInput(), { target: { value } });
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: CONFIRM_LABEL }));
        await Promise.resolve();
    });
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    cleanup();
});

describe("diálogo de código do segundo fator", () => {
    it("envia o código sem os espaços das pontas", async () => {
        const { onSubmit } = renderDialog();

        await submitWith("  ABCDE-23456  ");

        expect(onSubmit).toHaveBeenCalledWith("ABCDE-23456");
    });

    it("não envia campo vazio e mostra a mensagem de campo obrigatório", async () => {
        const { onSubmit } = renderDialog();

        await submitWith("");

        expect(onSubmit).not.toHaveBeenCalled();
        expect(
            await screen.findByText(secondFactorCopy.validation.codeRequired)
        ).toBeTruthy();
    });

    it("mostra o código recusado pela API no próprio campo e mantém o formulário", async () => {
        const onSubmit = vi
            .fn()
            .mockRejectedValue(refusal("AUTH_SECOND_FACTOR_INVALID_CODE"));
        renderDialog({ onSubmit });

        await submitWith("ABCDE-23456");

        expect(
            await screen.findByText(apiErrors.AUTH_SECOND_FACTOR_INVALID_CODE)
        ).toBeTruthy();
        expect(codeInput().value).toBe("ABCDE-23456");
        expect(
            screen.queryByText(secondFactorCopy.recentSignIn.description)
        ).toBeNull();
    });

    it("no modo só do app, recusa código com menos de 6 dígitos sem chamar a API", async () => {
        const onSubmit = vi.fn().mockResolvedValue(undefined);
        renderDialog({ accepts: "authenticator", onSubmit });

        await submitWith("12345");

        expect(onSubmit).not.toHaveBeenCalled();
        expect(
            await screen.findByText(secondFactorCopy.validation.codeLength)
        ).toBeTruthy();
    });

    it("no modo só do app, envia os 6 dígitos e mostra o erro de código inválido", async () => {
        const onSubmit = vi
            .fn()
            .mockRejectedValue(refusal("AUTH_SECOND_FACTOR_INVALID_CODE"));
        renderDialog({ accepts: "authenticator", onSubmit });

        await submitWith("123456");

        expect(onSubmit).toHaveBeenCalledWith("123456");
        expect(
            await screen.findByText(apiErrors.AUTH_SECOND_FACTOR_INVALID_CODE)
        ).toBeTruthy();
    });

    it("troca o formulário pelo resultado quando ele chega", () => {
        renderDialog({ result: <p>resultado-pronto</p> });

        expect(screen.getByText("resultado-pronto")).toBeTruthy();
        expect(document.querySelector('input[name="code"]')).toBeNull();
        expect(screen.queryByText("descricao-do-dialogo")).toBeNull();
    });

    it("desabilita a confirmação quando o diálogo está bloqueado", () => {
        renderDialog({ disabled: true });

        const confirm = screen.getByRole("button", {
            name: CONFIRM_LABEL,
        }) as HTMLButtonElement;
        expect(confirm.disabled).toBe(true);
    });

    it("cancelar fecha o diálogo sem enviar", () => {
        const { onSubmit, onOpenChange } = renderDialog();

        fireEvent.click(
            screen.getByRole("button", { name: secondFactorCopy.cancel })
        );

        expect(onOpenChange).toHaveBeenCalledWith(false);
        expect(onSubmit).not.toHaveBeenCalled();
    });
});
