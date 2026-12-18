"use client";

import type { SessionSummary } from "@repo/auth/types";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    endLandingSession,
    fetchLandingSession,
} from "@/shared/lib/landingSession";

export type LandingSessionState =
    | { status: "unknown" }
    | { status: "guest" }
    | { status: "signed-in"; summary: SessionSummary };

export type LandingSession = {
    state: LandingSessionState;
    signingOut: boolean;
    signOut: () => Promise<boolean>;
};

const IDLE_TIMEOUT_MS = 2000;

/** Runs after the page settles so the read never competes with the first paint. */
function whenIdle(task: () => void): () => void {
    if (typeof window.requestIdleCallback === "function") {
        const handle = window.requestIdleCallback(task, {
            timeout: IDLE_TIMEOUT_MS,
        });
        return () => window.cancelIdleCallback(handle);
    }
    const handle = window.setTimeout(task, 0);
    return () => window.clearTimeout(handle);
}

export function useLandingSession(): LandingSession {
    const [state, setState] = useState<LandingSessionState>({
        status: "unknown",
    });
    const [signingOut, setSigningOut] = useState(false);
    const signingOutRef = useRef(false);

    useEffect(() => {
        let controller: AbortController | null = null;

        const read = () => {
            controller?.abort();
            const current = new AbortController();
            controller = current;
            fetchLandingSession(current.signal).then((summary) => {
                if (current.signal.aborted) {
                    return;
                }
                setState(
                    summary
                        ? { status: "signed-in", summary }
                        : { status: "guest" }
                );
            });
        };

        const cancelIdle = whenIdle(read);
        // A page restored from the back/forward cache keeps the header of the moment it
        // was left, which may predate a sign-in or sign-out in the panel.
        const rereadOnRestore = (event: PageTransitionEvent) => {
            if (event.persisted) {
                read();
            }
        };
        window.addEventListener("pageshow", rereadOnRestore);
        return () => {
            cancelIdle();
            controller?.abort();
            window.removeEventListener("pageshow", rereadOnRestore);
        };
    }, []);

    const signOut = useCallback(async () => {
        if (signingOutRef.current) {
            return false;
        }
        signingOutRef.current = true;
        setSigningOut(true);
        const ended = await endLandingSession();
        signingOutRef.current = false;
        setSigningOut(false);
        if (ended) {
            setState({ status: "guest" });
        }
        return ended;
    }, []);

    return { state, signingOut, signOut };
}
