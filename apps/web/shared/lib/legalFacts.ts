import type { IGetDictionaryResponse } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import type { LegalDetails } from "@repo/next-config/legal-details";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";
import type { PrivacyChannel } from "./privacyContact";

type LegalCopy =
    IGetDictionaryResponse["dictionary"]["apps"]["web"]["pages"]["legal"];

export type LegalFact = { label: string; value: string; href?: string | null };
export type LegalFacts = { title: string; items: LegalFact[] };
export type LegalUpdate = { label: string; date: string; text: string };

export function buildCompanyFacts(
    copy: LegalCopy["company"],
    company: LegalDetails["company"]
): LegalFacts | null {
    if (!company) {
        return null;
    }
    const brand = getBrand();
    const rows = [
        { label: copy.product, value: brand.isDefaultName ? null : brand.name },
        { label: copy.legalName, value: company.legalName },
        {
            label: company.document?.type ?? copy.document,
            value: company.document?.number ?? null,
        },
        { label: copy.address, value: company.address },
    ];
    return {
        title: copy.title,
        items: rows.flatMap(({ label, value }) =>
            value ? [{ label, value }] : []
        ),
    };
}

export function buildDpoFacts(
    copy: LegalCopy["dpo"],
    dpo: LegalDetails["dpo"],
    channel: PrivacyChannel
): LegalFacts | null {
    if (!dpo) {
        return null;
    }
    const contact = dpo.contact ?? channel;
    return {
        title: copy.title,
        items: [
            { label: copy.name, value: dpo.name },
            { label: copy.contact, value: contact.label, href: contact.href },
        ],
    };
}

export function buildLegalUpdate(
    label: string,
    date: string | null,
    locale: string
): LegalUpdate | null {
    if (!date) {
        return null;
    }
    // The setting is a calendar day, so it is read and written in UTC to keep the day.
    const text = new Intl.DateTimeFormat(toBcp47Locale(locale), {
        dateStyle: "long",
        timeZone: "UTC",
    }).format(new Date(`${date}T00:00:00Z`));
    return { label, date, text };
}
