import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

/** A click meant to stop can land just after the end, when it would pay for a new answer. */
const RESTART_GUARD_MS = 500;

export type AiGenerationStatus =
    | "idle"
    | "waiting"
    | "streaming"
    | "done"
    | "stopped"
    | "failed";

type AiGenerationState = {
    status: AiGenerationStatus;
    text: string;
    truncated: boolean;
    error: unknown;
};

const IDLE: AiGenerationState = {
    status: "idle",
    text: "",
    truncated: false,
    error: null,
};

export function useAiGeneration() {
    const queryClient = useQueryClient();
    const [state, setState] = useState(IDLE);
    // The generation in flight. Whatever arrives from any other one is ignored.
    const activeRef = useRef<AbortController | null>(null);
    const endedAtRef = useRef(0);

    useEffect(() => () => activeRef.current?.abort(), []);

    const start = useCallback(
        async (prompt: string) => {
            const justEnded =
                Date.now() - endedAtRef.current < RESTART_GUARD_MS;
            if (activeRef.current || justEnded) {
                return;
            }
            const controller = new AbortController();
            activeRef.current = controller;
            const isCurrent = () => activeRef.current === controller;
            setState({ ...IDLE, status: "waiting" });

            try {
                const { truncated } = await apiClient.ai.generate(
                    { prompt },
                    {
                        signal: controller.signal,
                        onText: (text) => {
                            if (isCurrent()) {
                                setState((current) => ({
                                    ...current,
                                    status: "streaming",
                                    text: current.text + text,
                                }));
                            }
                        },
                    }
                );
                if (isCurrent()) {
                    setState((current) => ({
                        ...current,
                        status: "done",
                        truncated,
                    }));
                }
            } catch (error) {
                if (isCurrent()) {
                    setState((current) => ({
                        ...current,
                        status: "failed",
                        error,
                    }));
                }
            } finally {
                if (isCurrent()) {
                    activeRef.current = null;
                    endedAtRef.current = Date.now();
                }
                // Also covers the credit statement, whose key is nested under this one.
                queryClient.invalidateQueries({
                    queryKey: queryKeys.payments.credits(),
                });
            }
        },
        [queryClient]
    );

    const stop = useCallback(() => {
        const controller = activeRef.current;
        if (!controller) {
            return;
        }
        activeRef.current = null;
        controller.abort();
        setState((current) =>
            current.text ? { ...current, status: "stopped" } : IDLE
        );
    }, []);

    return { ...state, start, stop };
}
