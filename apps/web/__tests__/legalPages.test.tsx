import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getDictionaryMock, envMock } = vi.hoisted(() => ({
    getDictionaryMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_PRIVACY_CONTACT: undefined as string | undefined,
    },
}));

vi.mock("@repo/internationalization/server", () => ({
    getTranslations: () => getDictionaryMock(),
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("next/link", () => ({
    default: ({ href, children }: { href: string; children: unknown }) => (
        <a href={href}>{children as never}</a>
    ),
}));

const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { default: Privacy } = await import("@/app/[locale]/legal/privacy/page");
const { default: Terms } = await import("@/app/[locale]/legal/terms/page");

type Locale = "pt-br" | "en" | "es";

const LOCALES: Locale[] = ["pt-br", "en", "es"];

async function render(page: typeof Privacy, locale: Locale): Promise<string> {
    getDictionaryMock.mockResolvedValue(globalTranslations[locale]);
    return renderToStaticMarkup(
        await page({ params: Promise.resolve({ locale }) })
    );
}

const copyOf = (locale: Locale) =>
    globalTranslations[locale].apps.web.pages.legal;

function givenCompany() {
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Acme App");
    vi.stubEnv("NEXT_PUBLIC_COMPANY_LEGAL_NAME", "Empresa Exemplo Ltda");
    vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER", "00.000/0001-00");
    vi.stubEnv("NEXT_PUBLIC_COMPANY_ADDRESS", "Rua Exemplo, 1");
}

beforeEach(() => {
    envMock.NEXT_PUBLIC_PRIVACY_CONTACT = undefined;
    // The Vercel build runs the tests with the project's variables loaded.
    for (const name of [
        "NEXT_PUBLIC_APP_NAME",
        "NEXT_PUBLIC_COMPANY_LEGAL_NAME",
        "NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE",
        "NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER",
        "NEXT_PUBLIC_COMPANY_ADDRESS",
        "NEXT_PUBLIC_DPO_NAME",
        "NEXT_PUBLIC_DPO_CONTACT",
        "NEXT_PUBLIC_PRIVACY_UPDATED_AT",
        "NEXT_PUBLIC_TERMS_UPDATED_AT",
    ]) {
        vi.stubEnv(name, "");
    }
});
afterEach(() => vi.unstubAllEnvs());

describe.each(LOCALES)("legal pages in %s", (locale) => {
    const copy = copyOf(locale);

    it.each([
        ["privacy", Privacy],
        ["terms", Terms],
    ])("adds nothing to %s when nothing is configured", async (_, page) => {
        const html = await render(page, locale);

        expect(html).not.toContain("<dl");
        expect(html).not.toContain("<time");
        expect(html).not.toContain(copy.company.title);
        expect(html).not.toContain(copy.dpo.title);
    });

    it.each([
        ["privacy", Privacy],
        ["terms", Terms],
    ])("identifies the company on %s", async (_, page) => {
        givenCompany();

        const html = await render(page, locale);

        for (const text of [
            copy.company.title,
            copy.company.product,
            "Acme App",
            copy.company.legalName,
            "Empresa Exemplo Ltda",
            copy.company.document,
            "00.000/0001-00",
            copy.company.address,
            "Rua Exemplo, 1",
        ]) {
            expect(html).toContain(text);
        }
    });

    it("shows the officer on the policy only, next to the privacy channel", async () => {
        givenCompany();
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        vi.stubEnv("NEXT_PUBLIC_DPO_CONTACT", "dpo@example.com");

        const privacy = await render(Privacy, locale);
        const terms = await render(Terms, locale);

        expect(privacy.indexOf(copy.company.title)).toBeLessThan(
            privacy.indexOf(copy.dpo.title)
        );
        expect(privacy).toContain('href="mailto:dpo@example.com"');
        expect(privacy).toContain(copy.contact.title);
        expect(privacy).toContain(`href="/${locale}/contact"`);
        expect(terms).not.toContain("Jane Roe");
    });
});

describe("legal pages partial configuration", () => {
    it("does not open the company block on the product name alone", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Acme App");
        vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE", "CNPJ");

        const html = await render(Privacy, "en");

        expect(html).not.toContain("<dl");
    });

    it("never publishes the placeholder product name", async () => {
        vi.stubEnv("NEXT_PUBLIC_COMPANY_LEGAL_NAME", "Empresa Exemplo Ltda");

        const html = await render(Terms, "en");

        expect(html).toContain("Empresa Exemplo Ltda");
        expect(html).not.toContain("next-boilerplate");
        expect(html).not.toContain(copyOf("en").company.product);
        expect(html.match(/<dt/g)).toHaveLength(1);
    });

    it("labels the number with the fork's document type", async () => {
        vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE", "CNPJ");
        vi.stubEnv("NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER", "00.000/0001-00");

        const html = await render(Terms, "en");

        expect(html).toContain(">CNPJ</dt>");
        expect(html).not.toContain(copyOf("en").company.document);
    });

    it("points an officer without a contact to the privacy channel", async () => {
        envMock.NEXT_PUBLIC_PRIVACY_CONTACT = "privacy@example.com";
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");

        const html = await render(Privacy, "en");

        expect(html.match(/href="mailto:privacy@example.com"/g)).toHaveLength(
            2
        );
    });
});

describe("legal pages with everything configured", () => {
    it.each([
        ["privacy", Privacy],
        ["terms", Terms],
    ])("keeps the template notice on %s", async (name, page) => {
        givenCompany();
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        vi.stubEnv("NEXT_PUBLIC_PRIVACY_UPDATED_AT", "2026-03-01");
        vi.stubEnv("NEXT_PUBLIC_TERMS_UPDATED_AT", "2026-03-01");

        const html = await render(page, "en");

        const doc = copyOf("en")[name as "privacy" | "terms"];
        expect(html).toContain(doc.disclaimer);
    });

    it("orders the company, the officer, the text and the privacy channel", async () => {
        givenCompany();
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        const copy = copyOf("en");

        const html = await render(Privacy, "en");

        const positions = [
            copy.company.title,
            copy.dpo.title,
            copy.privacy.sections[0].title,
            copy.contact.title,
        ].map((title) => html.indexOf(`>${title}</h2>`));
        expect(positions).not.toContain(-1);
        expect(positions).toEqual([...positions].sort((a, b) => a - b));
    });

    it("writes a contact that is not a link as plain text", async () => {
        vi.stubEnv("NEXT_PUBLIC_DPO_NAME", "Jane Roe");
        vi.stubEnv("NEXT_PUBLIC_DPO_CONTACT", "+55 11 99999-0000");

        const html = await render(Privacy, "en");

        expect(html).toContain(">+55 11 99999-0000</dd>");
    });
});

describe("legal pages last update", () => {
    it("dates the terms without dating the policy", async () => {
        vi.stubEnv("NEXT_PUBLIC_TERMS_UPDATED_AT", "2026-03-01");

        const terms = await render(Terms, "en");
        const privacy = await render(Privacy, "en");

        expect(terms).toContain(
            '<time dateTime="2026-03-01">March 1, 2026</time>'
        );
        expect(privacy).not.toContain("<time");
    });

    it.each([
        ["pt-br", "1 de março de 2026"],
        ["en", "March 1, 2026"],
        ["es", "1 de marzo de 2026"],
    ] as const)("keeps the calendar day in %s", async (locale, text) => {
        // West of UTC, midnight UTC is still the previous day.
        vi.stubEnv("TZ", "America/Sao_Paulo");
        vi.stubEnv("NEXT_PUBLIC_PRIVACY_UPDATED_AT", "2026-03-01");

        const privacy = await render(Privacy, locale);
        const terms = await render(Terms, locale);

        expect(privacy).toContain(`<time dateTime="2026-03-01">${text}</time>`);
        expect(terms).not.toContain("<time");
    });
});
