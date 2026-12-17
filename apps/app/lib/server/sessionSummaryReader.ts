import { createSessionSummaryReader } from "@repo/sdk/src/client/sessionSummary";

/** Imported only by route handlers: it runs on the front-end server. */
export const sessionSummaryReader = createSessionSummaryReader(
    process.env.NEXT_PUBLIC_API_URL,
    "app"
);
