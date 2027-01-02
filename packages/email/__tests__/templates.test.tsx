import { render } from "@react-email/components";
import { locales } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailCopy } from "../copy";
import { interpolate } from "../interpolate";
import {
    actionLinkPreviewData,
    contactPreviewData,
    emailChangeNoticePreviewData,
    reengagementPreviewData,
    securityAlertPreviewData,
    verificationCodePreviewData,
    waitlistConfirmationPreviewData,
    waitlistLaunchPreviewData,
    weeklyDigestPreviewData,
    welcomePreviewData,
    withdrawalConfirmationPreviewData,
} from "../preview-data";
import { actionLinkEmail } from "../templates/action-link";
import { contactEmail } from "../templates/contact";
import { emailChangeNoticeEmail } from "../templates/email-change-notice";
import { reengagementEmail } from "../templates/reengagement";
import {
    type SecurityAlertEvent,
    securityAlertEmail,
} from "../templates/security-alert";
import { verificationCodeEmail } from "../templates/verification-code";
import { waitlistConfirmationEmail } from "../templates/waitlist-confirmation";
import { waitlistLaunchEmail } from "../templates/waitlist-launch";
import { weeklyDigestEmail } from "../templates/weekly-digest";
import { welcomeEmail } from "../templates/welcome";
import { withdrawalConfirmationEmail } from "../templates/withdrawal-confirmation";

const UNFILLED_VALUE = /\{\w+\}|undefined|null/;

const templates = [
    { template: welcomeEmail, data: welcomePreviewData },
    { template: actionLinkEmail, data: actionLinkPreviewData },
    { template: contactEmail, data: contactPreviewData },
    { template: emailChangeNoticeEmail, data: emailChangeNoticePreviewData },
    { template: verificationCodeEmail, data: verificationCodePreviewData },
    {
        template: waitlistConfirmationEmail,
        data: waitlistConfirmationPreviewData,
    },
    { template: reengagementEmail, data: reengagementPreviewData },
    { template: securityAlertEmail, data: securityAlertPreviewData },
    { template: weeklyDigestEmail, data: weeklyDigestPreviewData },
    { template: waitlistLaunchEmail, data: waitlistLaunchPreviewData },
] as const;

const renderFor = (
    entry: (typeof templates)[number],
    locale: (typeof locales)[number]
) =>
    render(
        entry.template.render({
            locale,
            data: entry.data as never,
        })
    );

/** Everything except `contact`, which is addressed to whoever runs the product. */
const userFacingTemplates = [
    templates[0],
    templates[1],
    templates[3],
    templates[4],
    templates[7],
] as const;

const accountFooter = (locale: (typeof locales)[number]) =>
    interpolate(emailCopy(locale).layout.footerNote, {
        brand: getBrand().name,
    });

describe("shared layout", () => {
    it.each(
        templates.flatMap((entry) =>
            locales.map((locale) => [entry.template.id, locale, entry] as const)
        )
    )(
        "%s in %s carries the brand and the signature",
        async (_id, locale, entry) => {
            const html = await renderFor(entry, locale);

            expect(html).toContain(getBrand().name);
            expect(html).toContain(
                interpolate(emailCopy(locale).layout.signature, {
                    brand: getBrand().name,
                })
            );
            expect(html).toContain(`lang="${locale}"`);
        }
    );

    it.each(
        userFacingTemplates.flatMap((entry) =>
            locales.map((locale) => [entry.template.id, locale, entry] as const)
        )
    )("%s in %s closes with the account footer", async (_id, locale, entry) => {
        const html = await renderFor(entry, locale);

        expect(html).toContain(accountFooter(locale));
    });

    it.each(locales)(
        "contact in %s closes as an inbox notice, never as an account notice",
        async (locale) => {
            const html = await renderFor(templates[2], locale);

            expect(html).toContain(
                interpolate(emailCopy(locale).contact.footerNote, {
                    brand: getBrand().name,
                })
            );
            expect(html).not.toContain(accountFooter(locale));
        }
    );
});

describe("support line", () => {
    const SUPPORT_EMAIL = "qa-brand-config@example.com";

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each(
        userFacingTemplates.flatMap((entry) =>
            locales.map((locale) => [entry.template.id, locale, entry] as const)
        )
    )(
        "%s in %s carries the support line in its own language",
        async (_id, locale, entry) => {
            vi.stubEnv("NEXT_PUBLIC_APP_SUPPORT_EMAIL", SUPPORT_EMAIL);

            const html = await renderFor(entry, locale);

            expect(html).toContain(
                interpolate(emailCopy(locale).layout.supportNote, {
                    supportEmail: SUPPORT_EMAIL,
                })
            );
            expect(html).not.toContain("{supportEmail}");
        }
    );

    it.each(locales)(
        "contact in %s leaves the support line out",
        async (locale) => {
            vi.stubEnv("NEXT_PUBLIC_APP_SUPPORT_EMAIL", SUPPORT_EMAIL);

            const html = await renderFor(templates[2], locale);

            expect(html).not.toContain(SUPPORT_EMAIL);
        }
    );
});

describe("welcome template", () => {
    it.each(locales)(
        "renders the %s copy and no other locale",
        async (locale) => {
            const html = await renderFor(templates[0], locale);
            const copy = emailCopy(locale).welcome;

            expect(html).toContain(copy.body);
            expect(html).toContain(copy.cta);
            for (const other of locales.filter((item) => item !== locale)) {
                expect(html).not.toContain(emailCopy(other).welcome.body);
            }
        }
    );

    it("resolves the subject from the dictionary", () => {
        expect(welcomeEmail.subject(emailCopy("en"), welcomePreviewData)).toBe(
            interpolate(emailCopy("en").welcome.subject, {
                brand: getBrand().name,
            })
        );
    });
});

describe("action-link template", () => {
    it.each(locales)(
        "renders the %s copy and no other locale",
        async (locale) => {
            const html = await renderFor(templates[1], locale);
            const copy = emailCopy(locale).actionLink;
            const actionCopy = copy.actions[actionLinkPreviewData.action];

            expect(html).toContain(actionCopy.body);
            expect(html).toContain(copy.ignoreNote);
            for (const other of locales.filter((item) => item !== locale)) {
                expect(html).not.toContain(
                    emailCopy(other).actionLink.actions[
                        actionLinkPreviewData.action
                    ].body
                );
            }
        }
    );

    it("shows the url as a link and as readable text", async () => {
        const html = await renderFor(templates[1], "pt-br");
        const { url } = actionLinkPreviewData;

        expect(html).toContain(`href="${url}"`);
        expect(html.replace(`href="${url}"`, "")).toContain(url);
        expect(html).toContain(emailCopy("pt-br").layout.fallbackUrlLabel);
    });

    it.each(
        (
            [
                "resetPassword",
                "verifyEmail",
                "changeEmail",
                "organizationInvitation",
            ] as const
        ).flatMap((action) =>
            locales.map((locale) => [action, locale] as const)
        )
    )("renders the %s action in %s", async (action, locale) => {
        const data = { ...actionLinkPreviewData, action };
        const html = await render(actionLinkEmail.render({ locale, data }));
        const actionCopy = emailCopy(locale).actionLink.actions[action];

        expect(html).toContain(actionCopy.body);
        expect(html).toContain(actionCopy.cta);
        expect(html).toContain(`href="${data.url}"`);
        expect(actionLinkEmail.subject(emailCopy(locale), data)).toBe(
            interpolate(actionCopy.subject, { brand: getBrand().name })
        );
    });

    it.each(locales)(
        "does not tell an invitee they already have an account, in %s",
        async (locale) => {
            const data = {
                ...actionLinkPreviewData,
                action: "userInvitation" as const,
            };
            const html = await render(actionLinkEmail.render({ locale, data }));
            const copy = emailCopy(locale);
            const brand = getBrand().name;

            expect(html).toContain(copy.actionLink.actions.userInvitation.body);
            expect(html).toContain(
                interpolate(copy.actionLink.inviteeFooterNote, { brand })
            );
            expect(html).not.toContain(
                interpolate(copy.layout.footerNote, { brand })
            );
        }
    );

    it("resolves the subject of the requested action", () => {
        expect(
            actionLinkEmail.subject(emailCopy("es"), actionLinkPreviewData)
        ).toBe(
            interpolate(
                emailCopy("es").actionLink.actions.confirmAccess.subject,
                { brand: getBrand().name }
            )
        );
    });
});

describe("email-change-notice template", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it.each(locales)(
        "renders the %s copy with the new address and no other locale",
        async (locale) => {
            const html = await renderFor(templates[3], locale);
            const copy = emailCopy(locale).emailChangeNotice;

            expect(html).toContain(
                interpolate(copy.body, {
                    newEmail: emailChangeNoticePreviewData.newEmail,
                })
            );
            expect(html).toContain(copy.advice);
            expect(html).toContain(
                interpolate(copy.title, {
                    name: emailChangeNoticePreviewData.name,
                })
            );
            for (const other of locales.filter((item) => item !== locale)) {
                expect(html).not.toContain(
                    emailCopy(other).emailChangeNotice.advice
                );
            }
        }
    );

    it("carries no link, so the notice cannot be used to confirm the change", async () => {
        const html = await renderFor(templates[3], "pt-br");

        expect(html).not.toContain("href=");
    });

    it.each(locales)(
        "resolves the %s subject from the dictionary",
        (locale) => {
            expect(
                emailChangeNoticeEmail.subject(
                    emailCopy(locale),
                    emailChangeNoticePreviewData
                )
            ).toBe(
                interpolate(emailCopy(locale).emailChangeNotice.subject, {
                    brand: getBrand().name,
                })
            );
        }
    );

    it("leaves the support line out when the brand has no support address", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_SUPPORT_EMAIL", "");

        const html = await renderFor(templates[3], "en");

        expect(html).not.toContain(
            emailCopy("en").layout.supportNote.split("{")[0]
        );
    });
});

describe("verification-code template", () => {
    it.each(locales)(
        "renders the %s copy with the code and its validity, and no other locale",
        async (locale) => {
            const html = await renderFor(templates[4], locale);
            const copy = emailCopy(locale).verificationCode;

            expect(html).toContain(verificationCodePreviewData.code);
            expect(html).toContain(copy.body);
            expect(html).toContain(copy.ignoreNote);
            expect(html).toContain(
                interpolate(copy.expiry, {
                    minutes: verificationCodePreviewData.expiresInMinutes,
                })
            );
            for (const other of locales.filter((item) => item !== locale)) {
                expect(html).not.toContain(
                    emailCopy(other).verificationCode.body
                );
            }
        }
    );

    it("carries no link: the code is typed, never clicked", async () => {
        const html = await renderFor(templates[4], "pt-br");

        expect(html).not.toContain("href=");
    });

    it.each(locales)(
        "resolves the %s subject from the dictionary, without the code",
        (locale) => {
            const subject = verificationCodeEmail.subject(
                emailCopy(locale),
                verificationCodePreviewData
            );

            expect(subject).toBe(
                interpolate(emailCopy(locale).verificationCode.subject, {
                    brand: getBrand().name,
                })
            );
            expect(subject).not.toContain(verificationCodePreviewData.code);
        }
    );
});

describe("contact template", () => {
    it.each(locales)(
        "renders the %s copy and no other locale",
        async (locale) => {
            const html = await renderFor(templates[2], locale);
            const copy = emailCopy(locale).contact;

            expect(html).toContain(
                interpolate(copy.intro, {
                    name: contactPreviewData.name,
                    email: contactPreviewData.email,
                })
            );
            expect(html).toContain(copy.messageLabel);
            for (const other of locales.filter((item) => item !== locale)) {
                expect(html).not.toContain(
                    emailCopy(other).contact.messageLabel
                );
            }
        }
    );

    it("carries the visitor message", async () => {
        const html = await renderFor(templates[2], "pt-br");
        expect(html).toContain("interested in your services");
    });

    it("resolves the subject from the dictionary", () => {
        expect(contactEmail.subject(emailCopy("es"), contactPreviewData)).toBe(
            emailCopy("es").contact.subject
        );
    });

    it("renders panel feedback with its own subject, type, page and escaped text", async () => {
        const data = {
            ...contactPreviewData,
            message: "<script>x</script>",
            feedback: { type: "problem" as const, page: "/entities" },
        };
        const copy = emailCopy("pt-br").contact;
        const html = await render(
            contactEmail.render({ locale: "pt-br", data })
        );

        expect(contactEmail.subject(emailCopy("pt-br"), data)).toBe(
            copy.feedback.subject
        );
        expect(html).toContain(copy.feedback.types.problem);
        expect(html).toContain("/entities");
        expect(html).not.toContain("<script>x");
    });
});

describe("with a configured brand", () => {
    const BRAND = "QA Brand";
    const SUPPORT = "qa-brand-config@example.com";

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    const configureBrand = () => {
        vi.stubEnv("NEXT_PUBLIC_APP_NAME", BRAND);
        vi.stubEnv("NEXT_PUBLIC_APP_SUPPORT_EMAIL", SUPPORT);
    };

    it("puts the configured name in the subjects", () => {
        configureBrand();

        expect(welcomeEmail.subject(emailCopy("en"), welcomePreviewData)).toBe(
            interpolate(emailCopy("en").welcome.subject, { brand: BRAND })
        );
        expect(
            actionLinkEmail.subject(emailCopy("pt-br"), actionLinkPreviewData)
        ).toBe(
            interpolate(
                emailCopy("pt-br").actionLink.actions.confirmAccess.subject,
                { brand: BRAND }
            )
        );
    });

    it.each(
        userFacingTemplates.flatMap((entry) =>
            locales.map((locale) => [entry.template.id, locale, entry] as const)
        )
    )(
        "%s in %s signs with the name and offers the support line",
        async (_id, locale, entry) => {
            configureBrand();

            const html = await renderFor(entry, locale);

            expect(html).toContain(
                interpolate(emailCopy(locale).layout.signature, {
                    brand: BRAND,
                })
            );
            expect(html).toContain(
                interpolate(emailCopy(locale).layout.supportNote, {
                    supportEmail: SUPPORT,
                })
            );
        }
    );

    it.each(locales)(
        "contact in %s, addressed to the owner, has no support line",
        async (locale) => {
            configureBrand();

            const html = await renderFor(templates[2], locale);

            expect(html).toContain(BRAND);
            expect(html).not.toContain(SUPPORT);
        }
    );
});

describe("waitlist-confirmation template", () => {
    const entry = templates[5];

    it.each(locales)(
        "in %s carries the leave link and explains the email by the sign-up",
        async (locale) => {
            const html = await renderFor(entry, locale);
            const copy = emailCopy(locale).waitlistConfirmation;

            expect(html).toContain(waitlistConfirmationPreviewData.leaveUrl);
            expect(html).toContain(copy.cta);
            expect(html).toContain(
                interpolate(copy.footerNote, { brand: getBrand().name })
            );
            expect(html).not.toContain(accountFooter(locale));
        }
    );

    it("resolves the subject from the dictionary", () => {
        expect(
            waitlistConfirmationEmail.subject(emailCopy("en"), entry.data)
        ).toBe(
            interpolate(emailCopy("en").waitlistConfirmation.subject, {
                brand: getBrand().name,
            })
        );
    });
});

describe("waitlist launch template", () => {
    const entry = templates[9];

    it.each(locales)(
        "in %s carries both links and the reason for the email",
        async (locale) => {
            const html = await renderFor(entry, locale);
            const copy = emailCopy(locale).waitlistLaunch;
            const brand = getBrand().name;

            expect(html).toContain(waitlistLaunchPreviewData.signUpUrl);
            expect(html).toContain(waitlistLaunchPreviewData.leaveUrl);
            expect(html).toContain(copy.cta);
            expect(html).toContain(copy.leaveLink);
            expect(html).toContain(interpolate(copy.footerNote, { brand }));
        }
    );
});

describe("reengagement template", () => {
    const entry = templates[6];

    it.each(locales)(
        "in %s carries the way back, the unsubscribe link and the reason for the email",
        async (locale) => {
            const html = await renderFor(entry, locale);
            const copy = emailCopy(locale).reengagement;
            const brand = getBrand().name;

            expect(html).toContain(reengagementPreviewData.appUrl);
            expect(html).toContain(
                reengagementPreviewData.unsubscribeUrl.replaceAll("&", "&amp;")
            );
            expect(html).toContain(copy.unsubscribeLink);
            expect(html).toContain(interpolate(copy.cta, { brand }));
            expect(html).toContain(interpolate(copy.footerNote, { brand }));
            expect(html).not.toContain(accountFooter(locale));
        }
    );

    it("resolves the subject from the dictionary", () => {
        expect(reengagementEmail.subject(emailCopy("en"), entry.data)).toBe(
            interpolate(emailCopy("en").reengagement.subject, {
                brand: getBrand().name,
            })
        );
    });
});

describe("security-alert template", () => {
    const events: SecurityAlertEvent[] = [
        { kind: "passwordChanged" },
        { kind: "passwordSet" },
        { kind: "passwordReset" },
        { kind: "signInMethodLinked", providerId: "google.com" },
        { kind: "signInMethodUnlinked", providerId: "password" },
        { kind: "secondFactorEnabled" },
        { kind: "secondFactorDisabled" },
        { kind: "recoveryCodeUsed" },
        { kind: "newDevice", browser: "Firefox", os: "Linux" },
        { kind: "newDevice", browser: "Firefox", os: null },
    ];

    it.each(
        events.flatMap((event) =>
            locales.map((locale) => [event.kind, locale, event] as const)
        )
    )("renders %s in %s", async (_kind, locale, event) => {
        const data = { ...securityAlertPreviewData, event };
        const html = await render(securityAlertEmail.render({ locale, data }));
        const copy = emailCopy(locale).securityAlert;

        expect(html).toContain(copy.advice);
        expect(html).not.toMatch(UNFILLED_VALUE);
        expect(securityAlertEmail.subject(emailCopy(locale), data)).toBe(
            interpolate(copy.events[event.kind].subject, {
                brand: getBrand().name,
            })
        );
    });

    it("names the method, and shows an unknown provider as it came", async () => {
        const bodyFor = (providerId: string) =>
            render(
                securityAlertEmail.render({
                    locale: "pt-br",
                    data: {
                        ...securityAlertPreviewData,
                        event: { kind: "signInMethodLinked", providerId },
                    },
                }),
                { plainText: true }
            );

        expect(await bodyFor("password")).toContain("Senha");
        expect(await bodyFor("apple.com")).toContain("apple.com");
    });

    it("lets a long address break inside the title", async () => {
        const name = "maria.oliveira.qa@example.com";
        const data = { ...securityAlertPreviewData, name };
        const html = await render(
            securityAlertEmail.render({ locale: "pt-br", data })
        );
        const title = new RegExp(
            `style="[^"]*word-break:break-word[^"]*">[^<]*${name}`
        );

        expect(html).toMatch(title);
    });

    it("writes the time in UTC", async () => {
        const html = await renderFor(templates[7], "en");

        expect(html).toContain("6:42");
        expect(html).toContain("(UTC)");
    });

    it("carries the account and recovery links, and none without an app URL", async () => {
        const html = await renderFor(templates[7], "pt-br");
        const { accountUrl, resetPasswordUrl } = securityAlertPreviewData;

        expect(html).toContain(`href="${accountUrl}"`);
        expect(html).toContain(`href="${resetPasswordUrl}"`);

        const bare = await render(
            securityAlertEmail.render({
                locale: "pt-br",
                data: {
                    ...securityAlertPreviewData,
                    accountUrl: undefined,
                    resetPasswordUrl: undefined,
                },
            })
        );
        expect(bare).not.toContain("href=");
    });
});

describe("withdrawal confirmation", () => {
    it.each(
        locales.flatMap((locale) => [
            [locale, "brl"],
            [locale, "jpy"],
        ])
    )("renders in %s with %s and no product name", async (locale, currency) => {
        const data = {
            ...withdrawalConfirmationPreviewData,
            kind: "subscription" as const,
            productName: null,
            currency,
        };
        const html = await render(
            withdrawalConfirmationEmail.render({ locale, data }),
            { plainText: true }
        );

        expect(html).toContain(
            emailCopy(locale).withdrawalConfirmation.unnamedProduct
        );
        expect(html).not.toMatch(UNFILLED_VALUE);
    });
});
