import {
    Card,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@repo/design-system/components/ui/card";
import type {
    BillingConversionDTO,
    BillingFunnelMonthDTO,
} from "@repo/sdk/src/types";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";
import {
    MetricStrip,
    type MetricStripItem,
} from "@/shared/components/ui/MetricStrip";
import { conversionRate, formatUtcMonth } from "@/shared/lib/billingInsights";

export type ConversionFunnelCopy = {
    title: string;
    description: string;
    signUps: string;
    newSubscriptions: string;
    newSubscriptionsNote: string;
    oneTimePurchases: string;
    rate: string;
    rateEmpty: string;
    previous: string;
};

type ConversionFunnelCardProps = {
    conversion: BillingConversionDTO;
    copy: ConversionFunnelCopy;
    locale: string;
};

const NO_RATE = "—";

type CountKey = keyof Pick<
    BillingFunnelMonthDTO,
    "signUps" | "newSubscriptions" | "oneTimePurchases"
>;

const COUNT_KEYS: CountKey[] = [
    "signUps",
    "newSubscriptions",
    "oneTimePurchases",
];

export function ConversionFunnelCard({
    conversion,
    copy,
    locale,
}: ConversionFunnelCardProps) {
    const { current, previous } = conversion;
    const bcp47Locale = toBcp47Locale(locale);
    const countFormat = new Intl.NumberFormat(bcp47Locale);
    const rateFormat = new Intl.NumberFormat(bcp47Locale, {
        style: "percent",
        maximumFractionDigits: 1,
    });
    const formatRate = (month: BillingFunnelMonthDTO) => {
        const rate = conversionRate(month);
        return rate === null ? NO_RATE : rateFormat.format(rate);
    };

    const currentMonth = formatUtcMonth(current.periodStart, locale) ?? "";
    const previousMonth = formatUtcMonth(previous.periodStart, locale) ?? "";
    const previousHint = (value: string) =>
        copy.previous
            .replace("{month}", previousMonth)
            .replace("{value}", value);

    const currentRate = conversionRate(current);
    const items: MetricStripItem[] = [
        ...COUNT_KEYS.map((key) => ({
            key,
            label: copy[key],
            value: current[key],
            hint: previousHint(countFormat.format(previous[key])),
        })),
        {
            key: "rate",
            label: copy.rate,
            value: 0,
            displayValue: formatRate(current),
            hint:
                currentRate === null
                    ? `${copy.rateEmpty} ${previousHint(formatRate(previous))}`
                    : previousHint(formatRate(previous)),
        },
    ];

    return (
        <Card className="gap-0 overflow-hidden pb-0">
            <CardHeader className="px-4 pb-5">
                <CardTitle className="text-balance text-base">
                    {copy.title.replace("{month}", currentMonth)}
                </CardTitle>
                <CardDescription className="max-w-[65ch]">
                    {copy.description}
                </CardDescription>
            </CardHeader>
            <MetricStrip
                className="border-border border-t max-lg:[&_dt]:min-h-10"
                items={items}
                locale={bcp47Locale}
            />
            <p className="text-pretty border-border border-t px-4 py-4 text-muted-foreground text-xs">
                {copy.newSubscriptionsNote}
            </p>
        </Card>
    );
}
