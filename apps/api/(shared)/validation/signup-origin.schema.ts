import { parseSignupOrigin } from "@repo/shared/utils/helpers/signupOrigin";
import { z } from "zod";

/** An origin that does not parse becomes absent instead of refusing the request. */
export const signupOriginSchema = z
    .unknown()
    .transform(parseSignupOrigin)
    .optional();
