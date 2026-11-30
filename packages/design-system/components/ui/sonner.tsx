"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { Toaster as Sonner, type ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
  // next-themes keeps the stored preference in resolvedTheme even when a page forces a theme,
  // and Sonner only styles "light" and "dark".
  const { forcedTheme, resolvedTheme } = useTheme();
  const activeTheme = forcedTheme ?? resolvedTheme;

  return (
    <Sonner
      className="toaster group"
      closeButton
      icons={{
        success: <CircleCheckIcon className="size-4 text-success" />,
        info: <InfoIcon className="size-4 text-primary" />,
        warning: <TriangleAlertIcon className="size-4 text-warning" />,
        error: <OctagonXIcon className="size-4 text-destructive" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      position="bottom-right"
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      theme={activeTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        classNames: {
          toast: "!shadow-popover !gap-2.5 font-sans",
          title: "!font-medium",
          description: "!text-muted-foreground",
          // Sonner injects its button styles unlayered, and those beat any layered utility
          // regardless of specificity, so each declaration that competes with them is `!`.
          // The ring is full `--ring`: at /40 it reaches only ~2:1 against the popover.
          actionButton:
            "pressable transition-[transform,box-shadow]! duration-(--duration-press)! ease-(--ease-out)! focus-visible:ring-[3px]! focus-visible:ring-ring",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
