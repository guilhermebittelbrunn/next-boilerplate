import { Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { withdrawalConfirmationPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type WithdrawalConfirmationData = {
    readonly name: string;
    readonly kind: "purchase" | "subscription";
    readonly productName: string | null;
    /** In the smallest unit of `currency`. */
    readonly amount: number;
    readonly currency: string;
    /** ISO instant. */
    readonly requestedAt: string;
    readonly billingUrl?: string;
};

type WithdrawalConfirmationEmailProps = {
    readonly locale: Locale;
    readonly data: WithdrawalConfirmationData;
};

const formatWhen = (locale: Locale, iso: string) =>
    new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeStyle: "short",
        timeZone: "UTC",
    }).format(new Date(iso));

const WithdrawalConfirmationEmail = ({
    locale,
    data,
}: WithdrawalConfirmationEmailProps) => {
    const copy = emailCopy(locale).withdrawalConfirmation;
    const body =
        data.kind === "subscription"
            ? copy.bodySubscription
            : copy.bodyPurchase;

    return (
        <EmailLayout
            locale={locale}
            preview={interpolate(copy.preview, { brand: getBrand().name })}
        >
            <Text
                className="mt-0 mb-4 font-semibold text-2xl [word-break:break-word]"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.title, { name: data.name })}
            </Text>
            <Text
                className="m-0 [word-break:break-word]"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(body, {
                    product: data.productName ?? copy.unnamedProduct,
                })}
            </Text>
            <Text
                className="mt-4 mb-0 font-semibold"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.amount, {
                    amount:
                        formatPlanPrice(data.amount, data.currency, locale) ??
                        "",
                })}
            </Text>
            <Text
                className="mt-2 mb-0 text-sm"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {interpolate(copy.requestedAt, {
                    when: formatWhen(locale, data.requestedAt),
                })}
            </Text>
            <Text className="mt-4 mb-0" style={{ color: emailBrand.textColor }}>
                {copy.refundNote}
            </Text>
            {data.billingUrl ? (
                <ActionButton
                    href={data.billingUrl}
                    label={copy.cta}
                    locale={locale}
                />
            ) : null}
        </EmailLayout>
    );
};

export const withdrawalConfirmationEmail: EmailTemplate<WithdrawalConfirmationData> =
    {
        id: "withdrawal-confirmation",
        subject: (copy) =>
            interpolate(copy.withdrawalConfirmation.subject, {
                brand: getBrand().name,
            }),
        render: ({ locale, data }) => (
            <WithdrawalConfirmationEmail data={data} locale={locale} />
        ),
    };

WithdrawalConfirmationEmail.PreviewProps = {
    locale: "pt-br",
    data: withdrawalConfirmationPreviewData,
} satisfies WithdrawalConfirmationEmailProps;

export default WithdrawalConfirmationEmail;
