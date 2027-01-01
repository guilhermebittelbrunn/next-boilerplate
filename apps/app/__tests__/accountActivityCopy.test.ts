import { globalTranslations } from "@repo/internationalization/translations/global";
import { AuditAction } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import { activityPhrase } from "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/accountActivityCopy";

const LOCALES = ["pt-br", "en", "es"] as const;

function activityCopyOf(locale: (typeof LOCALES)[number]) {
    return globalTranslations[locale].apps.app.pages.common.account.security
        .activity;
}

describe("activityPhrase", () => {
    it.each(LOCALES)(
        "has a %s phrase for every action the holder can take",
        (locale) => {
            const activityCopy = activityCopyOf(locale);

            for (const action of Object.values(AuditAction)) {
                expect(activityCopy.actions[action]).toBeTruthy();
            }
        }
    );

    it("reads the holder's own action from the first-person phrases", () => {
        const activityCopy = activityCopyOf("pt-br");

        expect(
            activityPhrase(activityCopy, {
                action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
                actorRole: "self",
            })
        ).toBe(activityCopy.actions[AuditAction.ACCOUNT_PASSWORD_CHANGE]);
    });

    it("tells the holder an administrator gave support, without naming anyone", () => {
        const activityCopy = activityCopyOf("pt-br");

        expect(
            activityPhrase(activityCopy, {
                action: AuditAction.IMPERSONATION_SESSION,
                actorRole: "operator",
            })
        ).toBe(activityCopy.byOthers[AuditAction.IMPERSONATION_SESSION]);
    });

    it("uses the third-person phrase when someone else acted on the holder", () => {
        const activityCopy = activityCopyOf("en");

        expect(
            activityPhrase(activityCopy, {
                action: AuditAction.ORGANIZATION_MEMBER_REMOVE,
                actorRole: "operator",
            })
        ).toBe("You were removed from the team");
    });

    it("phrases a role change for whoever made it and whoever received it", () => {
        const activityCopy = activityCopyOf("en");
        const action = AuditAction.ORGANIZATION_ADMIN_GRANT;

        expect(
            activityPhrase(activityCopy, { action, actorRole: "self" })
        ).toBe("You made someone an organization admin");
        expect(
            activityPhrase(activityCopy, { action, actorRole: "operator" })
        ).toBe("You became an organization admin");
    });

    it("falls back to a neutral phrase for an operator action without its own copy", () => {
        const activityCopy = activityCopyOf("pt-br");

        expect(
            activityPhrase(activityCopy, {
                action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
                actorRole: "operator",
            })
        ).toBe(activityCopy.byOthersFallback);
    });

    it("does not show a raw key for an action this build does not know", () => {
        const activityCopy = activityCopyOf("es");

        expect(
            activityPhrase(activityCopy, {
                action: "account.future" as AuditAction,
                actorRole: "self",
            })
        ).toBe(activityCopy.unknownAction);
    });
});
