import { Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { emailBrand } from "../brand";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { verificationCodePreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type VerificationCodeData = {
    readonly name: string;
    readonly code: string;
    readonly expiresInMinutes: number;
};

type VerificationCodeEmailProps = {
    readonly locale: Locale;
    readonly data: VerificationCodeData;
};

const VerificationCodeEmail = ({
    locale,
    data,
}: VerificationCodeEmailProps) => {
    const copy = emailCopy(locale).verificationCode;

    return (
        <EmailLayout
            locale={locale}
            preview={interpolate(copy.preview, { brand: getBrand().name })}
        >
            <Text
                className="mt-0 mb-4 font-semibold text-2xl"
                style={{ color: emailBrand.textColor }}
            >
                {interpolate(copy.title, { name: data.name })}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {copy.body}
            </Text>
            <Text
                className="my-6 text-center font-semibold text-3xl"
                style={{
                    color: emailBrand.textColor,
                    fontFamily:
                        "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                    letterSpacing: "0.3em",
                }}
            >
                {data.code}
            </Text>
            <Text className="m-0" style={{ color: emailBrand.mutedTextColor }}>
                {interpolate(copy.expiry, {
                    minutes: data.expiresInMinutes,
                })}
            </Text>
            <Text
                className="mt-6 mb-0 text-sm"
                style={{ color: emailBrand.mutedTextColor }}
            >
                {copy.ignoreNote}
            </Text>
        </EmailLayout>
    );
};

export const verificationCodeEmail: EmailTemplate<VerificationCodeData> = {
    id: "verification-code",
    subject: (copy) =>
        interpolate(copy.verificationCode.subject, {
            brand: getBrand().name,
        }),
    render: ({ locale, data }) => (
        <VerificationCodeEmail data={data} locale={locale} />
    ),
};

VerificationCodeEmail.PreviewProps = {
    locale: "pt-br",
    data: verificationCodePreviewData,
} satisfies VerificationCodeEmailProps;

export default VerificationCodeEmail;
