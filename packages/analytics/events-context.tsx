"use client";

import { createContext, useContext } from "react";
import type { AnalyticsEventParams } from "./events";

export type TrackAnalyticsEvent = (
    name: string,
    params?: AnalyticsEventParams
) => boolean;

function ignoreEvent(): boolean {
    // Outside the provider there is no consent to honour, so nothing is measured.
    return false;
}

export const AnalyticsEventsContext =
    createContext<TrackAnalyticsEvent>(ignoreEvent);

export function useAnalyticsEvent(): TrackAnalyticsEvent {
    return useContext(AnalyticsEventsContext);
}

export const AnalyticsMeasuringContext = createContext(false);

/** True only with a Google Analytics tag configured and the visitor's analytics consent. */
export function useAnalyticsMeasuring(): boolean {
    return useContext(AnalyticsMeasuringContext);
}
