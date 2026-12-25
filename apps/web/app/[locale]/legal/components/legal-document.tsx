import { cn } from "@repo/design-system/lib/utils";
import Link from "next/link";
import { pageContainer } from "@/shared/lib/layout";
import type { LegalFacts, LegalUpdate } from "@/shared/lib/legalFacts";

type LegalDoc = {
    heading: string;
    disclaimer: string;
    sections: { title: string; body: string }[];
};

export type LegalContact = {
    title: string;
    description: string;
    href: string;
    label: string;
};

function LegalFactsSection({ title, items }: LegalFacts) {
    return (
        <section className="flex flex-col gap-2">
            <h2 className="font-semibold text-xl tracking-tight">{title}</h2>
            <dl className="flex flex-col gap-3 leading-7">
                {items.map(({ label, value, href }) => (
                    <div
                        className="grid grid-cols-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4"
                        key={`${label}-${value}`}
                    >
                        <dt className="min-w-0 break-words text-muted-foreground">
                            {label}
                        </dt>
                        <dd className="min-w-0 break-words text-foreground/80">
                            {href ? (
                                <Link
                                    className="text-primary underline underline-offset-4"
                                    href={href}
                                >
                                    {value}
                                </Link>
                            ) : (
                                value
                            )}
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

export function LegalDocument({
    doc,
    contact,
    updated,
    facts = [],
}: {
    doc: LegalDoc;
    contact?: LegalContact;
    updated?: LegalUpdate | null;
    facts?: (LegalFacts | null)[];
}) {
    return (
        <div className={cn(pageContainer, "py-16 md:py-24")}>
            <article className="flex max-w-[68ch] flex-col gap-10">
                <header className="flex flex-col gap-4">
                    <h1 className="font-semibold text-4xl tracking-tight md:text-5xl">
                        {doc.heading}
                    </h1>
                    {updated ? (
                        <p className="text-muted-foreground text-sm">
                            {updated.label}:{" "}
                            <time dateTime={updated.date}>{updated.text}</time>
                        </p>
                    ) : null}
                    <p className="rounded-lg bg-muted px-4 py-3 text-muted-foreground text-sm leading-relaxed">
                        {doc.disclaimer}
                    </p>
                </header>
                <div className="flex flex-col gap-8">
                    {facts.map((section) =>
                        section ? (
                            <LegalFactsSection
                                key={section.title}
                                {...section}
                            />
                        ) : null
                    )}
                    {doc.sections.map((section) => (
                        <section
                            className="flex flex-col gap-2"
                            key={section.title}
                        >
                            <h2 className="font-semibold text-xl tracking-tight">
                                {section.title}
                            </h2>
                            <p className="text-foreground/80 leading-7">
                                {section.body}
                            </p>
                        </section>
                    ))}
                    {contact ? (
                        <section className="flex flex-col gap-2">
                            <h2 className="font-semibold text-xl tracking-tight">
                                {contact.title}
                            </h2>
                            <p className="text-foreground/80 leading-7">
                                {contact.description}
                            </p>
                            <Link
                                className="self-start text-primary underline underline-offset-4"
                                href={contact.href}
                            >
                                {contact.label}
                            </Link>
                        </section>
                    ) : null}
                </div>
            </article>
        </div>
    );
}
