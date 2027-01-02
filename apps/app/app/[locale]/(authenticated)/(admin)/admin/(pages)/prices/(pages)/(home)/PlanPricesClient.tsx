"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from "@repo/design-system/components/ui/empty";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { PlanPriceDTO } from "@repo/sdk/src/types";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { TagIcon, TriangleAlertIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { ADMIN_ROUTES } from "../../../../paths";
import { PlanPriceDialog } from "../../(components)/PlanPriceDialog";
import { useListPlanPrices } from "../../(hooks)/useListPlanPrices";

function PlanPricesEmpty({
    title,
    description,
}: {
    title: string;
    description: string;
}) {
    return (
        <Empty className="rounded-xl border">
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <TagIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
                <EmptyDescription>{description}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
}

export function PlanPricesClient() {
    const {
        data,
        isLoading,
        refetch,
        isFetching,
        error: listError,
    } = useListPlanPrices();
    const { dictionary, locale } = getDictionary();
    const [selected, setSelected] = useState<PlanPriceDTO | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [portalWarning, setPortalWarning] = useState(false);
    const focusPriceId = useRef<string | null>(null);

    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.planPrices.list;
    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;

    // A refusal can leave the change half done: the reloaded row is what says so, and it
    // turns the open dialog into the one that finishes it.
    const shownPlan =
        data?.plans.find((plan) => plan.priceId === selected?.priceId) ??
        selected;

    const openDialog = (plan: PlanPriceDTO) => {
        focusPriceId.current = plan.priceId;
        setSelected(plan);
        setDialogOpen(true);
    };

    // A change replaces the row, so focus goes to the button of whichever price is there now.
    const restoreFocus = (event: Event) => {
        event.preventDefault();
        document
            .querySelector<HTMLButtonElement>(
                `[data-price-id="${focusPriceId.current}"]`
            )
            ?.focus();
    };

    const columns = [
        {
            title: copy.columns.plan,
            dataIndex: "name",
            render: (value: string, plan: PlanPriceDTO) => (
                <span className="flex min-w-40 max-w-xs flex-col items-start gap-1">
                    <span className="font-medium [overflow-wrap:anywhere]">
                        {value}
                    </span>
                    {plan.pendingUnitAmount === null ? null : (
                        <Badge variant="outline">
                            <TriangleAlertIcon aria-hidden="true" />
                            {copy.incomplete}
                        </Badge>
                    )}
                </span>
            ),
        },
        {
            title: copy.columns.amount,
            dataIndex: "unitAmount",
            align: "right" as const,
            render: (value: number | null, plan: PlanPriceDTO) => (
                <span className="whitespace-nowrap font-medium font-mono tabular-nums">
                    {formatPlanPrice(value, plan.currency, locale) ??
                        copy.emptyValue}
                </span>
            ),
        },
        {
            title: copy.columns.currency,
            dataIndex: "currency",
            render: (value: string) => (
                <span
                    className="text-muted-foreground uppercase"
                    translate="no"
                >
                    {value}
                </span>
            ),
        },
        {
            title: copy.columns.interval,
            dataIndex: "interval",
            render: (value: PlanPriceDTO["interval"], plan: PlanPriceDTO) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {plan.intervalCount === 1
                        ? copy.intervals[value].one
                        : copy.intervals[value].other.replace(
                              "{count}",
                              String(plan.intervalCount)
                          )}
                </span>
            ),
        },
        {
            title: <span className="sr-only">{copy.columns.actions}</span>,
            dataIndex: "priceId",
            align: "right" as const,
            render: (priceId: string, plan: PlanPriceDTO) => {
                const finishing = plan.pendingUnitAmount !== null;
                // An interrupted change can be finished even on a locked price.
                if (plan.lock && !finishing) {
                    return (
                        <span className="inline-block min-w-48 max-w-xs text-pretty text-muted-foreground text-xs">
                            {plan.lock === "regional_catalog"
                                ? copy.emptyValue
                                : copy.locks[plan.lock]}
                        </span>
                    );
                }
                return (
                    <Button
                        aria-label={(finishing
                            ? copy.finishLabel
                            : copy.changeLabel
                        ).replace("{plan}", plan.name)}
                        data-price-id={priceId}
                        onClick={() => openDialog(plan)}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {finishing ? copy.finish : copy.change}
                    </Button>
                );
            },
        },
    ];

    const renderContent = () => {
        if (listLoadError) {
            return (
                <LoadErrorState
                    message={listLoadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            );
        }
        if (data && !data.enabled) {
            return <PlanPricesEmpty {...copy.disabled} />;
        }
        if (data && data.plans.length === 0) {
            return <PlanPricesEmpty {...copy.empty} />;
        }
        return (
            <Table<PlanPriceDTO>
                columns={columns}
                dataSource={data?.plans ?? []}
                loading={isLoading || !data}
                onRefresh={() => refetch()}
                pagination={false}
                refreshLoading={isFetching}
                rowKey={(row) => row.priceId}
            />
        );
    };

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.prices.list.label}
            />
            <Container
                header={
                    <PageHeader
                        description={copy.description}
                        title={routes.prices.list.label}
                    />
                }
            >
                <div className="flex w-full min-w-0 flex-col gap-4">
                    {portalWarning ? (
                        <Alert>
                            <TriangleAlertIcon aria-hidden="true" />
                            <AlertTitle>{copy.portalTitle}</AlertTitle>
                            <AlertDescription>
                                {copy.portalManual}
                            </AlertDescription>
                        </Alert>
                    ) : null}
                    {data?.plans.some(
                        (plan) => plan.lock === "regional_catalog"
                    ) ? (
                        <Alert>
                            <AlertDescription>
                                {copy.locks.regional_catalog}
                            </AlertDescription>
                        </Alert>
                    ) : null}
                    {renderContent()}
                </div>
            </Container>
            {shownPlan ? (
                <PlanPriceDialog
                    key={shownPlan.priceId}
                    onClose={() => setDialogOpen(false)}
                    onCloseAutoFocus={restoreFocus}
                    onUpdated={({ plan, portal }) => {
                        focusPriceId.current = plan.priceId;
                        if (portal === "manual") {
                            setPortalWarning(true);
                        }
                    }}
                    open={dialogOpen}
                    plan={shownPlan}
                />
            ) : null}
        </>
    );
}
