"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId } from "react";
import { useUnsavedChangesContext } from "@/shared/providers/UnsavedChangesProvider";

export function useUnsavedChangesGuard(isDirty: boolean) {
    const id = useId();
    const router = useRouter();
    const context = useUnsavedChangesContext();
    const register = context?.register;

    useEffect(() => {
        register?.(id, isDirty);
        return () => register?.(id, false);
    }, [register, id, isDirty]);

    useEffect(() => {
        if (!isDirty) {
            return;
        }
        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            // Older Chrome and Edge only show the prompt when returnValue is set.
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () =>
            window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isDirty]);

    const confirmNavigation = (href: string) => {
        if (isDirty && context) {
            context.requestNavigation(href);
            return;
        }
        router.push(href);
    };

    return { confirmNavigation };
}
