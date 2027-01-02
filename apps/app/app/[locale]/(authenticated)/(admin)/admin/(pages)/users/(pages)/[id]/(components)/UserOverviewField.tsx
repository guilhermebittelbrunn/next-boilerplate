import type { ReactNode } from "react";

type UserOverviewFieldProps = {
    label: string;
    children: ReactNode;
};

/** One label and value pair; it belongs inside a `<dl>`. */
export function UserOverviewField({ label, children }: UserOverviewFieldProps) {
    return (
        <div className="flex min-w-0 flex-col items-start gap-1">
            <dt className="text-muted-foreground text-xs">{label}</dt>
            <dd className="max-w-full text-sm [overflow-wrap:anywhere]">
                {children}
            </dd>
        </div>
    );
}
