"use client";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@repo/design-system/components/ui/alert-dialog";
import { getDictionary } from "@repo/internationalization/client";
import { useRouter } from "next/navigation";
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useMemo,
    useRef,
    useState,
} from "react";

type UnsavedChangesContextValue = {
    register: (id: string, dirty: boolean) => void;
    isBlocking: boolean;
    requestNavigation: (href: string) => void;
};

type NavigateEvent = { preventDefault: () => void };

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(
    null
);

export function UnsavedChangesProvider({
    children,
}: {
    readonly children: ReactNode;
}) {
    const router = useRouter();
    const { dictionary } = getDictionary();
    const unsavedChangesCopy = dictionary.apps.app.shared.unsavedChanges;
    const [dirtyIds, setDirtyIds] = useState<ReadonlySet<string>>(
        () => new Set()
    );
    const [pendingHref, setPendingHref] = useState<string | null>(null);
    const returnFocusRef = useRef<HTMLElement | null>(null);

    const register = useCallback((id: string, dirty: boolean) => {
        setDirtyIds((current) => {
            if (current.has(id) === dirty) {
                return current;
            }
            const next = new Set(current);
            if (dirty) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }, []);

    const requestNavigation = useCallback((href: string) => {
        returnFocusRef.current =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
        setPendingHref(href);
    }, []);

    const value = useMemo(
        () => ({ register, isBlocking: dirtyIds.size > 0, requestNavigation }),
        [register, dirtyIds, requestNavigation]
    );

    // The dialog opens from a link, not from an AlertDialogTrigger, so Radix has no
    // trigger to hand focus back to and would drop it on <body>.
    const handleCloseAutoFocus = (event: Event) => {
        const returnTarget = returnFocusRef.current;
        if (returnTarget?.isConnected) {
            event.preventDefault();
            returnTarget.focus();
        }
    };

    return (
        <UnsavedChangesContext.Provider value={value}>
            {children}
            <AlertDialog
                onOpenChange={(open) => {
                    if (!open) {
                        setPendingHref(null);
                    }
                }}
                open={pendingHref !== null}
            >
                <AlertDialogContent onCloseAutoFocus={handleCloseAutoFocus}>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {unsavedChangesCopy.title}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {unsavedChangesCopy.description}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {unsavedChangesCopy.stay}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                const href = pendingHref;
                                setPendingHref(null);
                                if (href) {
                                    router.push(href);
                                }
                            }}
                            variant="destructive"
                        >
                            {unsavedChangesCopy.leave}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </UnsavedChangesContext.Provider>
    );
}

export function useUnsavedChangesContext() {
    return useContext(UnsavedChangesContext);
}

export function useGuardedLinkNavigate() {
    const context = useUnsavedChangesContext();

    return (href: string) => {
        if (!context) {
            return;
        }
        return (event: NavigateEvent) => {
            if (context.isBlocking) {
                event.preventDefault();
                context.requestNavigation(href);
            }
        };
    };
}
