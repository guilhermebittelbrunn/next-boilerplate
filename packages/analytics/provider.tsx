"use client";

import { GoogleAnalytics } from "@next/third-parties/google";
import { CookieConsent } from "@repo/design-system/components/ui/cookie-consent";
import { getCookie, setCookie } from "@repo/shared/utils";
import { Analytics as VercelAnalytics } from "@vercel/analytics/react";
import { useSearchParams } from "next/navigation";
import {
    type ReactNode,
    Suspense,
    useCallback,
    useMemo,
    useState,
    useSyncExternalStore,
} from "react";
import {
    buildConsentModeBootstrapScript,
    buildConsentModeDefaultsScript,
    CONSENT_COOKIE_NAME,
    CONSENT_COOKIE_TTL_SECONDS,
    type ConsentConfig,
    type ConsentDecision,
    type ConsentSnapshot,
    parseConsent,
    serializeConsent,
} from "./consent";
import {
    CookieConsentContext,
    type CookieConsentControls,
} from "./consent-context";
import { type GtagEventCommand, sendAnalyticsEvent } from "./events";
import {
    AnalyticsEventsContext,
    AnalyticsMeasuringContext,
    type TrackAnalyticsEvent,
} from "./events-context";

type AnalyticsProviderProps = {
    readonly children: ReactNode;
    /**
     * Sem `snapshot` (página estática), o cookie é lido no navegador depois da hidratação;
     * até lá nem banner nem medição aparecem.
     */
    readonly consent: ConsentConfig & { snapshot?: ConsentSnapshot };
    readonly locale: string;
    readonly privacyPolicyHref?: string | null;
};

const DENIED_ADVERTISING_SIGNALS = {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
} as const;

/** Also matches the parameter nested inside an encoded `?redirect=`. */
const CREDENTIAL_IN_QUERY = /(?:^|[?&]|%3F|%26)(?:token|oobCode)(?:=|%3D)/i;

function MeasurementTags({
    gaMeasurementId,
}: {
    readonly gaMeasurementId: string | null | undefined;
}) {
    const searchParams = useSearchParams();
    // Both tags report the full address, and these parameters open an account by themselves.
    if (CREDENTIAL_IN_QUERY.test(searchParams?.toString() ?? "")) {
        return null;
    }
    return (
        <>
            <VercelAnalytics />
            {gaMeasurementId && <GoogleAnalytics gaId={gaMeasurementId} />}
        </>
    );
}

type ConsentSignals = Record<string, "granted" | "denied">;

type GtagConsentCommand = (
    command: "consent",
    action: "default" | "update",
    signals: ConsentSignals
) => void;

type WindowWithGtag = Window & {
    gtag?: GtagConsentCommand & GtagEventCommand;
};

const ConsentModeDefaults = ({ script }: { readonly script: string }) => (
    // biome-ignore lint/security/noDangerouslySetInnerHtml: o gtag só respeita os sinais padrão se eles forem empilhados no dataLayer antes do carregamento da tag.
    <script dangerouslySetInnerHTML={{ __html: script }} />
);

function ignoreCookieChanges() {
    return function stopIgnoring(): void {
        // O cookie só muda pela decisão tomada neste provider, que já atualiza o estado.
    };
}
const readConsentCookie = () => getCookie(CONSENT_COOKIE_NAME) ?? "";
const consentCookieUnknown = () => null;

function pushConsentUpdate(decision: ConsentDecision) {
    (window as WindowWithGtag).gtag?.("consent", "update", {
        ...DENIED_ADVERTISING_SIGNALS,
        analytics_storage: decision.analytics ? "granted" : "denied",
    });
}

export const AnalyticsProvider = ({
    children,
    consent,
    locale,
    privacyPolicyHref = null,
}: AnalyticsProviderProps) => {
    const { consentable, cookieDomain, gaMeasurementId, secure } = consent;
    const [answered, setAnswered] = useState<ConsentSnapshot | null>(
        consent.snapshot ?? null
    );
    const consentCookie = useSyncExternalStore(
        ignoreCookieChanges,
        readConsentCookie,
        consentCookieUnknown
    );
    const snapshot =
        answered ??
        (consentCookie === null ? null : parseConsent(consentCookie));
    const [preferencesOpen, setPreferencesOpen] = useState(false);
    // Derivado do estado servido, não do estado vivo: o script inline só roda no parse
    // do documento, e reescrevê-lo depois de uma decisão não o executaria de novo.
    const consentModeDefaults = useMemo(
        () =>
            consent.snapshot
                ? buildConsentModeDefaultsScript(consent.snapshot)
                : buildConsentModeBootstrapScript(),
        [consent.snapshot]
    );

    const decide = useCallback(
        (decision: ConsentDecision) => {
            setCookie(
                CONSENT_COOKIE_NAME,
                serializeConsent(decision),
                CONSENT_COOKIE_TTL_SECONDS,
                { domain: cookieDomain ?? undefined, secure }
            );
            pushConsentUpdate(decision);
            setAnswered({ decided: true, ...decision });
            setPreferencesOpen(false);
        },
        [cookieDomain, secure]
    );

    const controls = useMemo<CookieConsentControls>(
        () => ({
            available: consentable,
            openPreferences: () => setPreferencesOpen(true),
        }),
        [consentable]
    );

    const measuring = Boolean(snapshot?.decided && snapshot.analytics);
    const trackEvent = useCallback<TrackAnalyticsEvent>(
        (name, params) =>
            sendAnalyticsEvent(
                window as WindowWithGtag,
                { measuring, gaMeasurementId },
                name,
                params
            ),
        [measuring, gaMeasurementId]
    );

    if (!consentable) {
        return (
            <CookieConsentContext.Provider value={controls}>
                {children}
            </CookieConsentContext.Provider>
        );
    }

    return (
        <CookieConsentContext.Provider value={controls}>
            <AnalyticsEventsContext.Provider value={trackEvent}>
                <AnalyticsMeasuringContext.Provider
                    value={Boolean(measuring && gaMeasurementId)}
                >
                    {children}
                </AnalyticsMeasuringContext.Provider>
            </AnalyticsEventsContext.Provider>
            <ConsentModeDefaults script={consentModeDefaults} />
            {/* `useSearchParams` without a boundary breaks the build of static pages. */}
            {measuring && (
                <Suspense fallback={null}>
                    <MeasurementTags gaMeasurementId={gaMeasurementId} />
                </Suspense>
            )}
            <CookieConsent
                analyticsGranted={snapshot?.analytics ?? false}
                bannerOpen={snapshot !== null && !snapshot.decided}
                locale={locale}
                onAcceptAll={() => decide({ analytics: true })}
                onPreferencesOpenChange={setPreferencesOpen}
                onRejectAll={() => decide({ analytics: false })}
                onSave={decide}
                preferencesOpen={preferencesOpen}
                privacyPolicyHref={privacyPolicyHref}
            />
        </CookieConsentContext.Provider>
    );
};
