import type { WaitlistSource } from "@repo/sdk/src/types";
import { configuredApiUrl } from "@/shared/lib/apiUrl";
import { isPrelaunchMode } from "@/shared/lib/prelaunch";
import { WaitlistFormClient } from "./waitlist-form-client";

type WaitlistFormProps = {
    readonly source: WaitlistSource;
    readonly className?: string;
};

export const WaitlistForm = ({ source, className }: WaitlistFormProps) => (
    <WaitlistFormClient
        available={isPrelaunchMode() && Boolean(configuredApiUrl())}
        className={className}
        source={source}
    />
);
