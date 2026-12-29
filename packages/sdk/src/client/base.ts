/** biome-ignore-all lint/suspicious/noExplicitAny: Axios interceptor typing */

import type { IAuthContextProps } from "@repo/auth/types";
import { HTTP_STATUS } from "@repo/shared/utils";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import axios, {
    type AxiosInstance,
    type AxiosRequestConfig,
    type AxiosResponse,
} from "axios";
export type Project = "app" | "web" | "api";
export type Context = "common" | "admin";

export type Config = {
    project: Project;
    url: string;
    context: Context;
};

/**
 * With a streamed response type the body of a refusal arrives as a stream too, which
 * would hide `error.code` from every caller.
 */
async function restoreJsonErrorBody(error: unknown): Promise<void> {
    if (!axios.isAxiosError(error)) {
        return;
    }
    const { response } = error;
    if (!(response && response.data instanceof ReadableStream)) {
        return;
    }
    try {
        response.data = await new globalThis.Response(response.data).json();
    } catch {
        response.data = undefined;
    }
}

export default class BaseClient {
    config: Config;

    restClient: AxiosInstance;

    constructor(config: Config) {
        this.config = config;
        this.restClient = axios.create({ baseURL: this.config.url });
    }

    setAuthRequestContext(props: IAuthContextProps): void {
        this.setOptionalHeader(
            AUTH_REQUEST_HEADER.USER_ID,
            props.userId ?? undefined
        );
        this.setOptionalHeader(
            AUTH_REQUEST_HEADER.REQUEST_USER_ID,
            props.requestUserId ?? undefined
        );
        this.setOptionalHeader(
            AUTH_REQUEST_HEADER.USER_ROLE,
            props.userRole ?? undefined
        );
        this.setOptionalHeader(
            AUTH_REQUEST_HEADER.REQUEST_ROLE,
            props.requestRole ?? undefined
        );
        this.setOptionalHeader(
            AUTH_REQUEST_HEADER.USER_TIMEZONE,
            props.userTimezone ?? undefined
        );
        if (props.requestRole) {
            this.setHeader("x-role", props.requestRole);
        }
    }

    clearAuthRequestContext(): void {
        for (const header of Object.values(AUTH_REQUEST_HEADER)) {
            this.removeHeader(header);
        }
        this.removeHeader("x-role");
    }

    private setOptionalHeader(key: string, value: string | undefined): void {
        if (value === undefined || value === "") {
            this.removeHeader(key);
        } else {
            this.setHeader(key, value);
        }
    }

    /**
     * The axios error is propagated untouched: only the caller knows the active locale,
     * and it is the caller that turns `error.code` into copy. Formatting here would fix
     * the language at import time and hide the response from whoever needs it.
     */
    request<T>(config: AxiosRequestConfig): Promise<AxiosResponse<T>> {
        return this.restClient.request<T>(config);
    }

    /**
     * Same client, headers and errors as `request`, with the body handed over as it
     * arrives. A response interceptor still sees a refusal body as a stream: the JSON is
     * only restored for the caller of this method.
     */
    async requestStream(
        config: AxiosRequestConfig
    ): Promise<AxiosResponse<ReadableStream<Uint8Array>>> {
        try {
            return await this.restClient.request<ReadableStream<Uint8Array>>({
                ...config,
                adapter: "fetch",
                responseType: "stream",
                // The fetch adapter adds a User-Agent, which the API's CORS refuses.
                headers: { ...config.headers, "User-Agent": false },
            });
        } catch (error) {
            await restoreJsonErrorBody(error);
            throw error;
        }
    }

    setInterceptorError(callback: (error: FormattedError) => void) {
        this.restClient.interceptors.response.use(
            (response: AxiosResponse) => response,
            (error: any) => {
                if (error.response?.status === HTTP_STATUS.UNAUTHORIZED) {
                    callback(new FormattedError(error));
                }
                return Promise.reject(error);
            }
        );
    }

    get requestRole(): string {
        const requestRoleHeader =
            this.restClient.defaults.headers.common["x-role"];

        return requestRoleHeader as string;
    }

    setHeader(key: string, value: string): void {
        this.restClient.defaults.headers.common[key] = value;
    }

    setHeaders(headers: Record<string, string>): void {
        for (const header in headers) {
            if (Object.hasOwn(headers, header)) {
                this.setHeader(header, headers[header]);
            }
        }
    }

    setAuthorizationHeader(token: string): void {
        this.setHeader("Authorization", `Bearer ${token}`);
    }

    removeHeader(key: string): void {
        delete this.restClient.defaults.headers.common[key];
    }
}
