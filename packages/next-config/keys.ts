import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const keys = () =>
    createEnv({
        server: {
            ANALYZE: z.string().optional(),

            // Added by Vercel
            NEXT_RUNTIME: z.enum(["nodejs", "edge"]).optional(),

            // Vercel environment variables
            VERCEL: z.string().optional(),
            VERCEL_ENV: z
                .enum(["development", "preview", "production"])
                .optional(),
            VERCEL_URL: z.string().optional(),
            VERCEL_REGION: z.string().optional(),
            VERCEL_PROJECT_PRODUCTION_URL: z.string().optional(),
        },
        client: {
            NEXT_PUBLIC_APP_URL: z.url().optional(),
            NEXT_PUBLIC_WEB_URL: z.url().optional(),
            NEXT_PUBLIC_API_URL: z.url().optional(),
            NEXT_PUBLIC_DOCS_URL: z.url().optional(),
            /** Default locale (e.g. pt-br). Used when URL has no locale; all dictionary consumers respect this. */
            NEXT_PUBLIC_DEFAULT_LOCALE: z.string().optional(),
            /** Comma-separated languages the product offers. Empty offers all of them. */
            NEXT_PUBLIC_LAUNCH_LOCALES: z.string().optional(),
            /**
             * How the two front-ends share the address bar. `split`: landing and panel on
             * their own domains. `single`: the landing domain also serves the panel,
             * rewriting its paths to the app deployment. Defaults to `split`. See
             * `getAppLayout()`.
             */
            NEXT_PUBLIC_APP_LAYOUT: z.enum(["split", "single"]).optional(),
            /**
             * Billing switch. `subscription` turns plans and checkout on; `simple` hides
             * them. Navigation does not depend on it. Defaults to `subscription`. See
             * `getProductMode()`.
             */
            NEXT_PUBLIC_PRODUCT_MODE: z
                .enum(["subscription", "simple"])
                .optional(),
            /**
             * Address the legal pages publish as the privacy channel. Empty, they link
             * the contact form instead, which only delivers once the fork sets
             * `NEXT_PUBLIC_APP_SUPPORT_EMAIL` and the email provider.
             */
            NEXT_PUBLIC_PRIVACY_CONTACT: z.string().optional(),
            /**
             * Brand and SEO identity. Plain strings on purpose: the example env files
             * publish them empty, and `getBrand()` validates the format and falls back.
             */
            NEXT_PUBLIC_APP_NAME: z.string().optional(),
            NEXT_PUBLIC_APP_LOGO_URL: z.string().optional(),
            NEXT_PUBLIC_APP_SUPPORT_EMAIL: z.string().optional(),
            NEXT_PUBLIC_APP_AUTHOR: z.string().optional(),
            NEXT_PUBLIC_APP_AUTHOR_URL: z.string().optional(),
            NEXT_PUBLIC_TWITTER_HANDLE: z.string().optional(),
            /** Company and DPO identity on the legal pages. See `getLegalDetails()`. */
            NEXT_PUBLIC_COMPANY_LEGAL_NAME: z.string().optional(),
            NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE: z.string().optional(),
            NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER: z.string().optional(),
            NEXT_PUBLIC_COMPANY_ADDRESS: z.string().optional(),
            NEXT_PUBLIC_DPO_NAME: z.string().optional(),
            NEXT_PUBLIC_DPO_CONTACT: z.string().optional(),
            NEXT_PUBLIC_PRIVACY_UPDATED_AT: z.string().optional(),
            NEXT_PUBLIC_TERMS_UPDATED_AT: z.string().optional(),
        },
        runtimeEnv: {
            ANALYZE: process.env.ANALYZE,
            NEXT_RUNTIME: process.env.NEXT_RUNTIME,
            VERCEL: process.env.VERCEL,
            VERCEL_ENV: process.env.VERCEL_ENV,
            VERCEL_URL: process.env.VERCEL_URL,
            VERCEL_REGION: process.env.VERCEL_REGION,
            VERCEL_PROJECT_PRODUCTION_URL:
                process.env.VERCEL_PROJECT_PRODUCTION_URL,
            NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
            NEXT_PUBLIC_WEB_URL: process.env.NEXT_PUBLIC_WEB_URL,
            NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
            NEXT_PUBLIC_DOCS_URL: process.env.NEXT_PUBLIC_DOCS_URL,
            NEXT_PUBLIC_DEFAULT_LOCALE: process.env.NEXT_PUBLIC_DEFAULT_LOCALE,
            NEXT_PUBLIC_LAUNCH_LOCALES: process.env.NEXT_PUBLIC_LAUNCH_LOCALES,
            NEXT_PUBLIC_APP_LAYOUT:
                process.env.NEXT_PUBLIC_APP_LAYOUT || undefined,
            NEXT_PUBLIC_PRODUCT_MODE: process.env.NEXT_PUBLIC_PRODUCT_MODE,
            NEXT_PUBLIC_PRIVACY_CONTACT:
                process.env.NEXT_PUBLIC_PRIVACY_CONTACT,
            NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
            NEXT_PUBLIC_APP_LOGO_URL: process.env.NEXT_PUBLIC_APP_LOGO_URL,
            NEXT_PUBLIC_APP_SUPPORT_EMAIL:
                process.env.NEXT_PUBLIC_APP_SUPPORT_EMAIL,
            NEXT_PUBLIC_APP_AUTHOR: process.env.NEXT_PUBLIC_APP_AUTHOR,
            NEXT_PUBLIC_APP_AUTHOR_URL: process.env.NEXT_PUBLIC_APP_AUTHOR_URL,
            NEXT_PUBLIC_TWITTER_HANDLE: process.env.NEXT_PUBLIC_TWITTER_HANDLE,
            NEXT_PUBLIC_COMPANY_LEGAL_NAME:
                process.env.NEXT_PUBLIC_COMPANY_LEGAL_NAME,
            NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE:
                process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE,
            NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER:
                process.env.NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER,
            NEXT_PUBLIC_COMPANY_ADDRESS:
                process.env.NEXT_PUBLIC_COMPANY_ADDRESS,
            NEXT_PUBLIC_DPO_NAME: process.env.NEXT_PUBLIC_DPO_NAME,
            NEXT_PUBLIC_DPO_CONTACT: process.env.NEXT_PUBLIC_DPO_CONTACT,
            NEXT_PUBLIC_PRIVACY_UPDATED_AT:
                process.env.NEXT_PUBLIC_PRIVACY_UPDATED_AT,
            NEXT_PUBLIC_TERMS_UPDATED_AT:
                process.env.NEXT_PUBLIC_TERMS_UPDATED_AT,
        },
        skipValidation: true,
    });
