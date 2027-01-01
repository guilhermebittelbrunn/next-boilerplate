import { sendEmail } from "@repo/email";
import { actionLinkEmail } from "@repo/email/templates/action-link";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { env } from "@/env";

export type InvitationDeliveryInput = {
    to: string;
    token: string;
    inviterEmail: string | null;
    locale: Locale;
    /** Page of the app that opens the link. */
    path: "invite" | "invite/account";
    action: "organizationInvitation" | "userInvitation";
};

/**
 * The title names whoever invited by their address, not their display name: the name is
 * free text chosen at sign-up and would land in an email sent from the fork's domain.
 */
export async function deliverInvitation(
    input: InvitationDeliveryInput
): Promise<{ delivery: "sent" | "failed"; messageId: string | null }> {
    const base = env.NEXT_PUBLIC_APP_URL;
    if (!base) {
        return { delivery: "failed", messageId: null };
    }

    const result = await sendEmail({
        template: actionLinkEmail,
        to: input.to,
        locale: input.locale,
        data: {
            name: input.inviterEmail ?? getBrand().name,
            url: `${base}/${input.locale}/${input.path}?token=${encodeURIComponent(input.token)}`,
            action: input.action,
        },
    });

    return result.sent
        ? { delivery: "sent", messageId: result.id }
        : { delivery: "failed", messageId: null };
}
