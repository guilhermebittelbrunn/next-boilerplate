import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastMock = vi.hoisted(() => ({
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: toastMock }));

const { useAlert } = await import("@repo/design-system/hooks/useAlert");

const ACTION_ALERT_DURATION_MS = 8000;

beforeEach(() => {
    for (const mock of Object.values(toastMock)) {
        mock.mockReset();
    }
});

describe("useAlert", () => {
    it("opens a plain toast when no options are given", () => {
        const { result } = renderHook(() => useAlert());

        result.current.successAlert("Saved");

        expect(toastMock.success).toHaveBeenCalledWith("Saved");
        expect(toastMock.success.mock.calls[0]).toHaveLength(1);
    });

    it("keeps an alert with an action on screen for 8 seconds", () => {
        const { result } = renderHook(() => useAlert());
        const action = { label: "Undo", onClick: vi.fn() };

        result.current.successAlert("Removed", { action });

        expect(toastMock.success).toHaveBeenCalledWith("Removed", {
            action,
            duration: ACTION_ALERT_DURATION_MS,
        });
    });

    it("lets an explicit duration win over the action default", () => {
        const { result } = renderHook(() => useAlert());
        const action = { label: "Undo", onClick: vi.fn() };

        result.current.successAlert("Removed", { action, duration: 15_000 });

        expect(toastMock.success).toHaveBeenCalledWith("Removed", {
            action,
            duration: 15_000,
        });
    });

    it("leaves Sonner's own duration when there is no action", () => {
        const { result } = renderHook(() => useAlert());

        result.current.infoAlert("Heads up", {});

        expect(toastMock.info).toHaveBeenCalledWith("Heads up", {
            action: undefined,
            duration: undefined,
        });
    });

    it.each([
        ["infoAlert", "info"],
        ["warningAlert", "warning"],
        ["errorAlert", "error"],
    ] as const)("routes %s to toast.%s with the action", (alert, kind) => {
        const { result } = renderHook(() => useAlert());
        const action = { label: "Retry", onClick: vi.fn() };

        result.current[alert]("Message", { action });

        expect(toastMock[kind]).toHaveBeenCalledWith("Message", {
            action,
            duration: ACTION_ALERT_DURATION_MS,
        });
    });
});
