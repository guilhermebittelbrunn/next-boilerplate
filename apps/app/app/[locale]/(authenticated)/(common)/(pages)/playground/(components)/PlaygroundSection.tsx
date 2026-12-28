import type { ReactNode } from "react";

export function PlaygroundSection(props: {
    id: string;
    title: string;
    description?: string;
    children: ReactNode;
}) {
    const { id, title, description, children } = props;
    return (
        <section
            aria-labelledby={`${id}-title`}
            className="flex scroll-mt-24 flex-col gap-5 rounded-xl bg-card p-5 text-card-foreground shadow-card sm:p-6"
            id={id}
        >
            <div className="flex flex-col gap-1">
                <h2
                    className="font-semibold text-lg tracking-tight"
                    id={`${id}-title`}
                >
                    {title}
                </h2>
                {description ? (
                    <p className="max-w-prose text-pretty text-muted-foreground text-sm">
                        {description}
                    </p>
                ) : null}
            </div>
            {children}
        </section>
    );
}
