"use client";

import { getDictionary } from "@repo/internationalization/client";
import { getBrand } from "@repo/next-config/brand";

/** Renders nothing for a fork with no support address. */
export function WithdrawalSupportLink() {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;
    const { supportEmail } = getBrand();

    if (!supportEmail) {
        return null;
    }

    return (
        <a
            className="pressable w-fit rounded-sm font-medium text-primary text-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
            href={`mailto:${supportEmail}`}
        >
            {copy.support}
        </a>
    );
}
