let disarmPending: (() => void) | null = null;

/**
 * Runs `leave` only when the document is really unloading. Choosing to stay in the browser's
 * unsaved-changes prompt cancels the navigation without firing any event, so the exit stays
 * armed until the page hides and the next interaction with the page disarms it. A page
 * restored from the back/forward cache comes back with the state it had before `leave`
 * ran on screen, so `restore` brings it in line.
 */
export function leaveOnPageHide({
    leave,
    restore,
}: {
    leave: () => void;
    restore: () => void;
}): void {
    disarmPending?.();

    const restoreOnShow = (event: PageTransitionEvent) => {
        if (event.persisted) {
            restore();
        }
    };
    const onPageHide = (event: PageTransitionEvent) => {
        disarm();
        leave();
        if (event.persisted) {
            window.addEventListener("pageshow", restoreOnShow, { once: true });
        }
    };
    const disarm = () => {
        window.removeEventListener("pagehide", onPageHide);
        window.removeEventListener("pointerdown", disarm, true);
        window.removeEventListener("keydown", disarm, true);
        disarmPending = null;
    };

    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("pointerdown", disarm, true);
    window.addEventListener("keydown", disarm, true);
    disarmPending = disarm;
}
