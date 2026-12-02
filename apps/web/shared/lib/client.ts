import { Client } from "@repo/sdk/src/client/index";
import { AxiosError } from "axios";
import { configuredApiUrl } from "@/shared/lib/apiUrl";

const API_URL_NOT_CONFIGURED_CODE = "ERR_API_URL_NOT_CONFIGURED";
const API_URL_NOT_CONFIGURED_MESSAGE =
    "NEXT_PUBLIC_API_URL is not set, so the landing cannot reach the API. Set it in apps/web/.env.local.";

const apiUrl = configuredApiUrl();

export const apiClient = new Client({
    url: apiUrl,
    project: "web",
    context: "common",
});

// Without a base URL axios resolves the path against the page itself, so the call would hit
// the landing's own server and come back as HTML or a 404 instead of failing.
if (!apiUrl) {
    let reported = false;
    apiClient.restClient.interceptors.request.use(() => {
        if (!reported) {
            reported = true;
            console.error(API_URL_NOT_CONFIGURED_MESSAGE);
        }
        throw new AxiosError(
            API_URL_NOT_CONFIGURED_MESSAGE,
            API_URL_NOT_CONFIGURED_CODE
        );
    });
}
