import { keys } from "./keys";

/**
 * Whether email can actually leave: Resend requires both a sender and a token. Kept apart
 * from the sending code, which is server-only, so a module that only needs to know whether
 * email is on (a guard, a mapper) can import it without pulling the provider in.
 */
export const isEmailEnabled = (): boolean => {
    const { RESEND_FROM, RESEND_TOKEN } = keys();
    return Boolean(RESEND_FROM && RESEND_TOKEN);
};

/** Whether the provider can report back what happened to an email after accepting it. */
export const isEmailWebhookConfigured = (): boolean =>
    isEmailEnabled() && Boolean(keys().RESEND_WEBHOOK_SECRET);
