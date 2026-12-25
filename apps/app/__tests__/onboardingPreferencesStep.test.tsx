import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));

const { OnboardingPreferencesStep } = await import(
    "@/app/[locale]/(authenticated)/onboarding/(components)/OnboardingPreferencesStep"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const stepCopy =
    globalTranslations["pt-br"].apps.app.pages.onboarding.steps.preferences;

describe("OnboardingPreferencesStep", () => {
    beforeEach(() => {
        // O primitivo de select observa o tamanho do gatilho; o jsdom não traz a API.
        globalThis.ResizeObserver ??= class {
            observe() {
                return;
            }
            unobserve() {
                return;
            }
            disconnect() {
                return;
            }
        };
        Element.prototype.scrollIntoView ??= () => {
            return;
        };
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllEnvs();
    });

    it("oferece só os idiomas publicados", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,en");
        render(
            <OnboardingPreferencesStep
                confirmLabel="ok"
                defaultLocale="pt-br"
                isPending={false}
                onSkip={vi.fn()}
                onSubmit={vi.fn()}
            />
        );

        fireEvent.click(
            screen.getByRole("combobox", { name: stepCopy.language })
        );

        const options = await screen.findAllByRole("option");
        expect(options.map((option) => option.textContent)).toEqual([
            "Português",
            "English",
        ]);
    });
});
