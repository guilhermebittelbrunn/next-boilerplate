import { JobType } from "@repo/sdk/src/types";
import { runWaitlistConfirmation } from "../waitlist-confirmation";
import { runWelcomeEmail } from "../welcome-email";
import { runPurchaseWithdrawal } from "../withdrawals";
import type { JobHandler } from "./types";

/** A new kind of job is a member of `JobType`, its payload and one entry here. */
export const jobHandlers: { [T in JobType]: JobHandler<T> } = {
    [JobType.WELCOME_EMAIL]: runWelcomeEmail,
    [JobType.WAITLIST_CONFIRMATION]: runWaitlistConfirmation,
    [JobType.PURCHASE_WITHDRAWAL]: runPurchaseWithdrawal,
};
