"use client";

import { toast } from "sonner";

type NotificationType = "success" | "info" | "warning" | "error";

export type AlertOptions = {
    action?: { label: string; onClick: () => void };
    duration?: number;
};

// An alert that carries an action has to stay long enough for a keyboard user to reach the
// button before it closes (WCAG 2.2.1); Sonner's own default is 4 s.
const ACTION_ALERT_DURATION_MS = 8000;

const openNotification = (
    type: NotificationType,
    message: string,
    options?: AlertOptions
) => {
    if (!options) {
        toast[type](message);
        return;
    }

    toast[type](message, {
        action: options.action,
        duration:
            options.duration ??
            (options.action ? ACTION_ALERT_DURATION_MS : undefined),
    });
};

export const useAlert = () => {
    const successAlert = (message: string, options?: AlertOptions) => {
        openNotification("success", message, options);
    };

    const infoAlert = (message: string, options?: AlertOptions) => {
        openNotification("info", message, options);
    };

    const warningAlert = (message: string, options?: AlertOptions) => {
        openNotification("warning", message, options);
    };

    const errorAlert = (message: string, options?: AlertOptions) => {
        openNotification("error", message, options);
    };

    return { successAlert, infoAlert, warningAlert, errorAlert };
};

export default useAlert;
