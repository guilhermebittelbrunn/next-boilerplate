import { toEmail, toHttpsUrl } from "./brand";

export type LegalCompany = {
    readonly legalName: string | null;
    readonly document: {
        readonly type: string | null;
        readonly number: string;
    } | null;
    readonly address: string | null;
};

export type LegalContactPoint = {
    readonly label: string;
    readonly href: string | null;
};

export type LegalDetails = {
    readonly company: LegalCompany | null;
    readonly dpo: {
        readonly name: string;
        readonly contact: LegalContactPoint | null;
    } | null;
    readonly privacyUpdatedAt: string | null;
    readonly termsUpdatedAt: string | null;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// `mailto:a@b.com` and `example.com/@team` also have the shape `toEmail` accepts, and
// prefixing them with `mailto:` would publish a broken link.
const URL_SYNTAX_RE = /[:/?]/;

const toText = (value: string | undefined): string | null =>
    value?.trim() || null;

const toIsoDate = (value: string | undefined): string | null => {
    const text = toText(value);
    if (!(text && ISO_DATE_RE.test(text))) {
        return null;
    }
    const parsed = new Date(`${text}T00:00:00Z`);
    // The Date parser rolls 2026-02-30 over to March instead of rejecting it.
    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().startsWith(text)
        ? text
        : null;
};

const toContactPoint = (
    value: string | undefined
): LegalContactPoint | null => {
    const label = toText(value);
    if (!label) {
        return null;
    }
    const email = URL_SYNTAX_RE.test(label) ? null : toEmail(label);
    return {
        label,
        href: toHttpsUrl(label) ?? (email ? `mailto:${email}` : null),
    };
};

const readCompany = (): LegalCompany | null => {
    const legalName = toText(process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME);
    const number = toText(process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER);
    const address = toText(process.env.NEXT_PUBLIC_COMPANY_ADDRESS);
    if (!(legalName || number || address)) {
        return null;
    }
    const type = toText(process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE);
    return { legalName, document: number ? { type, number } : null, address };
};

export function getLegalDetails(): LegalDetails {
    const dpoName = toText(process.env.NEXT_PUBLIC_DPO_NAME);
    return {
        company: readCompany(),
        dpo: dpoName
            ? {
                  name: dpoName,
                  contact: toContactPoint(process.env.NEXT_PUBLIC_DPO_CONTACT),
              }
            : null,
        privacyUpdatedAt: toIsoDate(process.env.NEXT_PUBLIC_PRIVACY_UPDATED_AT),
        termsUpdatedAt: toIsoDate(process.env.NEXT_PUBLIC_TERMS_UPDATED_AT),
    };
}
