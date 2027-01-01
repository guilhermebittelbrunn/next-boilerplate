import { readSignupOrigin } from "@repo/shared/utils/helpers/signupOrigin";
import { env } from "@/env";

export const readPanelSignupOrigin = () =>
    readSignupOrigin(
        [env.NEXT_PUBLIC_APP_URL, env.NEXT_PUBLIC_WEB_URL].filter(
            (url): url is string => Boolean(url)
        )
    );
