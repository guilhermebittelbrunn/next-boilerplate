import {
    DEFAULT_SIGNUP_ORIGIN_PERIOD,
    SIGNUP_ORIGIN_PERIODS,
    type SignupOriginPeriod,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";

export function parseSignupOriginsQuery(
    params: URLSearchParams
): { ok: true; days: SignupOriginPeriod } | { ok: false; response: Response } {
    const raw = params.get("days");
    if (raw === null) {
        return { ok: true, days: DEFAULT_SIGNUP_ORIGIN_PERIOD };
    }
    const days = SIGNUP_ORIGIN_PERIODS.find((period) => String(period) === raw);
    return days
        ? { ok: true, days }
        : {
              ok: false,
              response: Response.json(
                  { error: { code: "VALIDATION_FAILED" } },
                  { status: HTTP_STATUS.BAD_REQUEST }
              ),
          };
}
