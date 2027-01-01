import { toGaMeasurementId } from "./keys";

const TAG_MANAGER_ORIGIN = "https://www.googletagmanager.com";
const GOOGLE_ANALYTICS_ORIGINS = [
    TAG_MANAGER_ORIGIN,
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
];
/** Vercel Analytics only loads from this host while developing; in production it is served same-origin. */
const VERCEL_SCRIPTS_ORIGIN = "https://va.vercel-scripts.com";

/** The origins the measurement tags load, for the content policy of each front-end. */
export function analyticsPolicySources(measurementId: string | undefined): {
    scriptSrc: string[];
    connectSrc: string[];
    imgSrc: string[];
} {
    const isGoogleOn = Boolean(toGaMeasurementId(measurementId));
    const isDevelopment = process.env.NODE_ENV === "development";

    return {
        scriptSrc: [
            ...(isGoogleOn ? [TAG_MANAGER_ORIGIN] : []),
            ...(isDevelopment ? [VERCEL_SCRIPTS_ORIGIN] : []),
        ],
        connectSrc: isGoogleOn ? GOOGLE_ANALYTICS_ORIGINS : [],
        imgSrc: isGoogleOn ? [TAG_MANAGER_ORIGIN] : [],
    };
}
