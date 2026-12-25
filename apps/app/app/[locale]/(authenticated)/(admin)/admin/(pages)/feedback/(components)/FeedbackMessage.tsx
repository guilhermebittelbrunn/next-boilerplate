"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import { useId, useLayoutEffect, useRef, useState } from "react";

export function FeedbackMessage({ message }: { message: string }) {
    const { dictionary } = getDictionary();
    const { actions } = dictionary.apps.app.pages.admin.feedback.list;
    const textRef = useRef<HTMLParagraphElement>(null);
    const textId = useId();
    const [expanded, setExpanded] = useState(false);
    const [clipped, setClipped] = useState(false);

    useLayoutEffect(() => {
        const text = textRef.current;
        if (text && !expanded) {
            setClipped(text.scrollHeight > text.clientHeight);
        }
    }, [expanded]);

    return (
        <div className="flex min-w-60 max-w-md flex-col items-start gap-1">
            <p
                className={`w-full whitespace-pre-wrap [overflow-wrap:anywhere] ${expanded ? "" : "line-clamp-3"}`}
                id={textId}
                ref={textRef}
            >
                {message}
            </p>
            {clipped && (
                <Button
                    aria-controls={textId}
                    aria-expanded={expanded}
                    className="h-auto p-0"
                    onClick={() => setExpanded((value) => !value)}
                    type="button"
                    variant="link"
                >
                    {expanded ? actions.showLess : actions.showMore}
                </Button>
            )}
        </div>
    );
}
