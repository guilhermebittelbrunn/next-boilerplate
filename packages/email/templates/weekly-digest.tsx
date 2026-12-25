import { Text } from "@react-email/components";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { emailBrand } from "../brand";
import { ActionButton } from "../components/action-button";
import { EmailLayout } from "../components/layout";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import { weeklyDigestPreviewData } from "../preview-data";
import type { EmailTemplate } from "../template";

export type WeeklyDigestMetric = {
    readonly current: number;
    readonly previous: number;
};

/** Amounts in the smallest unit of the currency. */
export type WeeklyDigestRevenue = WeeklyDigestMetric & {
    readonly currency: string;
};

export type WeeklyDigestData = {
    /** ISO instants; `weekEnd` is the Monday the week closed on, not part of it. */
    readonly weekStart: string;
    readonly weekEnd: string;
    readonly adminUrl: string;
    readonly signUps: WeeklyDigestMetric;
    /** `null` hides the section. */
    readonly billing: {
        readonly newSubscriptions: WeeklyDigestMetric;
        readonly oneTimePurchases: WeeklyDigestMetric;
        readonly revenue: readonly WeeklyDigestRevenue[];
    } | null;
    /** `null` hides the section. */
    readonly waitlistEntries: WeeklyDigestMetric | null;
};

type WeeklyDigestEmailProps = {
    readonly locale: Locale;
    readonly data: WeeklyDigestData;
};

type Row = { readonly current: string; readonly previous: string };

const NON_BREAKING_SPACES = /[\u00a0\u202f]/g;

const formatPeriod = (data: WeeklyDigestData, locale: Locale): string =>
    new Intl.DateTimeFormat(locale, {
        dateStyle: "long",
        timeZone: "UTC",
    }).formatRange(
        new Date(data.weekStart),
        new Date(Date.parse(data.weekEnd) - 1)
    );

const formatMoney = (
    amount: number,
    currency: string,
    locale: Locale
): string =>
    // `Intl` glues symbol and number with a non-breaking space, so a long amount
    // could only wrap in the middle of the digits on a narrow screen.
    formatPlanPrice(amount, currency, locale)?.replace(
        NON_BREAKING_SPACES,
        " "
    ) ?? `${amount} ${currency.toUpperCase()}`.trim();

const metricRows = (
    data: WeeklyDigestData,
    locale: Locale
): { label: string; values: Row[] }[] => {
    const { metrics } = emailCopy(locale).weeklyDigest;
    const count = new Intl.NumberFormat(locale);
    const counted = (label: string, metric: WeeklyDigestMetric) => ({
        label,
        values: [
            {
                current: count.format(metric.current),
                previous: count.format(metric.previous),
            },
        ],
    });
    const { billing, waitlistEntries } = data;

    return [
        counted(metrics.signUps, data.signUps),
        ...(billing
            ? [
                  counted(metrics.newSubscriptions, billing.newSubscriptions),
                  counted(metrics.oneTimePurchases, billing.oneTimePurchases),
                  {
                      label: metrics.revenue,
                      // No invoice in either week means no currency to write the zero in.
                      values: billing.revenue.length
                          ? billing.revenue.map((row) => ({
                                current: formatMoney(
                                    row.current,
                                    row.currency,
                                    locale
                                ),
                                previous: formatMoney(
                                    row.previous,
                                    row.currency,
                                    locale
                                ),
                            }))
                          : [{ current: "0", previous: "0" }],
                  },
              ]
            : []),
        ...(waitlistEntries
            ? [counted(metrics.waitlistEntries, waitlistEntries)]
            : []),
    ];
};

const cellStyle = { width: "50%", verticalAlign: "top" } as const;
const valueStyle = {
    ...cellStyle,
    paddingRight: "8px",
    overflowWrap: "anywhere",
} as const;

const WeeklyDigestEmail = ({ locale, data }: WeeklyDigestEmailProps) => {
    const copy = emailCopy(locale).weeklyDigest;
    const brand = getBrand().name;
    const period = formatPeriod(data, locale);
    const muted = { color: emailBrand.mutedTextColor };

    return (
        <EmailLayout
            footerNote={interpolate(copy.footerNote, { brand })}
            locale={locale}
            preview={interpolate(copy.preview, { brand, period })}
        >
            <Text
                className="mt-0 mb-1 font-semibold text-2xl"
                style={{ color: emailBrand.textColor }}
            >
                {copy.title}
            </Text>
            <Text className="mt-0 mb-4" style={muted}>
                {period}
            </Text>
            <table
                cellPadding={0}
                cellSpacing={0}
                style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    tableLayout: "fixed",
                }}
            >
                <thead>
                    <tr>
                        {[copy.columns.current, copy.columns.previous].map(
                            (column) => (
                                <th
                                    align="left"
                                    className="pb-2 font-normal text-xs"
                                    key={column}
                                    scope="col"
                                    style={{ ...cellStyle, ...muted }}
                                >
                                    {column}
                                </th>
                            )
                        )}
                    </tr>
                </thead>
                {metricRows(data, locale).map((metric) => (
                    <tbody key={metric.label}>
                        <tr>
                            <th
                                align="left"
                                className="pt-3 pb-1 font-medium text-sm"
                                colSpan={2}
                                scope="row"
                                style={{
                                    color: emailBrand.textColor,
                                    borderTop: `1px solid ${emailBrand.borderColor}`,
                                }}
                            >
                                {metric.label}
                            </th>
                        </tr>
                        {metric.values.map((row, index) => (
                            // biome-ignore lint/suspicious/noArrayIndexKey: static markup rendered once
                            <tr key={index}>
                                <td
                                    className="pb-2 font-semibold text-sm"
                                    style={{
                                        ...valueStyle,
                                        color: emailBrand.textColor,
                                    }}
                                >
                                    {row.current}
                                </td>
                                <td
                                    className="pb-2 text-sm"
                                    style={{ ...valueStyle, ...muted }}
                                >
                                    {row.previous}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                ))}
            </table>
            <ActionButton
                href={data.adminUrl}
                label={copy.cta}
                locale={locale}
            />
            <Text className="mt-6 mb-0 text-xs" style={muted}>
                {copy.utcNote}
            </Text>
            {data.billing ? (
                <Text className="mt-1 mb-0 text-xs" style={muted}>
                    {copy.revenueNote}
                </Text>
            ) : null}
        </EmailLayout>
    );
};

export const weeklyDigestEmail: EmailTemplate<WeeklyDigestData> = {
    id: "weekly-digest",
    subject: (copy) =>
        interpolate(copy.weeklyDigest.subject, { brand: getBrand().name }),
    render: ({ locale, data }) => (
        <WeeklyDigestEmail data={data} locale={locale} />
    ),
};

WeeklyDigestEmail.PreviewProps = {
    locale: "pt-br",
    data: weeklyDigestPreviewData,
} satisfies WeeklyDigestEmailProps;

export default WeeklyDigestEmail;
