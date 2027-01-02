import { describe, expect, it, vi } from "vitest";
import { emailCopy } from "../copy";
import { waitlistLaunchPreviewData } from "../preview-data";
import { waitlistLaunchEmail } from "../templates/waitlist-launch";

vi.mock("server-only", () => ({}));

const { renderEmail } = await import("../index");

describe("renderEmail", () => {
    it("answers subject and HTML without any provider credential", async () => {
        const { subject, html } = await renderEmail({
            template: waitlistLaunchEmail,
            data: waitlistLaunchPreviewData,
            locale: "es",
        });

        expect(subject).toBe(
            waitlistLaunchEmail.subject(
                emailCopy("es"),
                waitlistLaunchPreviewData
            )
        );
        expect(html).toContain(waitlistLaunchPreviewData.leaveUrl);
    });
});
