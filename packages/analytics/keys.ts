import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const toGaMeasurementId = (value: unknown): string | undefined => {
    const id = typeof value === "string" ? value.trim() : "";
    return id.startsWith("G-") ? id : undefined;
};

export const keys = () =>
    createEnv({
        client: {
            NEXT_PUBLIC_GA_MEASUREMENT_ID: z.preprocess(
                toGaMeasurementId,
                z.string().optional()
            ),
        },
        runtimeEnv: {
            NEXT_PUBLIC_GA_MEASUREMENT_ID:
                process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
        },
    });
