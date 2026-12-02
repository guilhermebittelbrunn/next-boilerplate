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
import { SIDEBAR_TRIGGER_SELECTOR } from "@repo/design-system/components/ui/sidebar";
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
    requestNavigation: (href: string, onProceed?: () => void) => void;
};

type NavigateEvent = { preventDefault: () => void };

const CLOSING_CONTAINER =
    '[role="dialog"][data-state="closed"], [role="menu"][data-state="closed"]';

function findContainerOpener(origin: HTMLElement): HTMLElement | null {
    const openers = Array.from(
        document.querySelectorAll<HTMLElement>("[aria-controls]")
    );
    for (
        let node: HTMLElement | null = origin;
        node;
        node = node.parentElement
    ) {
        const containerId = node.id;
        if (!containerId) {
            continue;
        }
        const opener = openers.find((element) =>
            element
                .getAttribute("aria-controls")
                ?.split(" ")
                .includes(containerId)
        );
        if (opener) {
            return opener;
        }
    }
    return null;
}

// Radix keeps closing content mounted with data-state="closed" while it animates out,
// so an origin inside a closing dialog or menu is about to disappear. The check is
// limited to those roles because TooltipTrigger also sets data-state on sidebar links.
function resolveReturnFocusTarget(
    origin: HTMLElement | null,
    opener: HTMLElement | null
): HTMLElement | null {
    if (origin?.isConnected && !origin.closest(CLOSING_CONTAINER)) {
        return origin;
    }
    if (opener?.isConnected) {
        return opener;
    }
    return document.querySelector<HTMLElement>(SIDEBAR_TRIGGER_SELECTOR);
}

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
    const openerRef = useRef<HTMLElement | null>(null);
    const proceedRef = useRef<(() => void) | null>(null);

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

    const requestNavigation = useCallback(
        (href: string, onProceed?: () => void) => {
            const origin =
                document.activeElement instanceof HTMLElement
                    ? document.activeElement
                    : null;
            returnFocusRef.current = origin;
            // Resolved now: once the origin's popover or menu unmounts there is no
            // ancestor left to look up.
            openerRef.current = origin ? findContainerOpener(origin) : null;
            proceedRef.current = onProceed ?? null;
            setPendingHref(href);
        },
        []
    );

    const value = useMemo(
        () => ({ register, isBlocking: dirtyIds.size > 0, requestNavigation }),
        [register, dirtyIds, requestNavigation]
    );

    // The dialog opens from a link, not from an AlertDialogTrigger, so Radix has no
    // trigger to hand focus back to and would drop it on <body>.
    const handleCloseAutoFocus = (event: Event) => {
        const returnTarget = resolveReturnFocusTarget(
            returnFocusRef.current,
            openerRef.current
        );
        if (returnTarget) {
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
                        proceedRef.current = null;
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
                                const proceed = proceedRef.current;
                                proceedRef.current = null;
                                setPendingHref(null);
                                if (href) {
                                    router.push(href);
                                    proceed?.();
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

    return (href: string, onProceed?: () => void) => {
        if (!context) {
            return onProceed ? () => onProceed() : undefined;
        }
        return (event: NavigateEvent) => {
            if (context.isBlocking) {
                event.preventDefault();
                context.requestNavigation(href, onProceed);
                return;
            }
            onProceed?.();
        };
    };
}
