"use client";

import type { ComponentProps } from "react";
import { Toaster } from "../components/ui/sonner";
import { TooltipProvider } from "../components/ui/tooltip";
import { ThemeProvider } from "./theme";

/** Theme, tooltips and toasts, without the Firebase session: for pages that need no account. */
export const DesignSystemBaseProvider = ({
    children,
    ...properties
}: ComponentProps<typeof ThemeProvider>) => (
    <ThemeProvider {...properties}>
        <TooltipProvider delayDuration={400} skipDelayDuration={300}>
            {children}
        </TooltipProvider>
        <Toaster />
    </ThemeProvider>
);
