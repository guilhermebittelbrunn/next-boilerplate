import {
    isSupportedLocale,
    resolveLocale,
} from "@repo/internationalization/utils";
import type { WaitlistEntryDTO, WaitlistSource } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import type { FirestoreDocumentRow } from "../repositories/base.repository";
import Mapper from "./Mapper";

const isWaitlistSource = (value: unknown): value is WaitlistSource =>
    value === "home" || value === "pricing";

/** The token hash never leaves the repository: it is the only thing a leave link proves. */
class WaitlistEntryMapper extends Mapper<
    FirestoreDocumentRow,
    WaitlistEntryDTO
> {
    toDTO(row: FirestoreDocumentRow): WaitlistEntryDTO {
        return {
            email: String(row.email ?? ""),
            // A record keeps the language of the sign-up, published today or not.
            locale: isSupportedLocale(row.locale)
                ? row.locale
                : resolveLocale(null),
            source: isWaitlistSource(row.source) ? row.source : "home",
            consentVersion: String(row.consentVersion ?? ""),
            createdAt: normalizeFirestoreInstant(row.createdAt),
        };
    }

    toPersistence(
        input: AllOptional<WaitlistEntryDTO>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof WaitlistEntryDTO)[] = [
            "email",
            "locale",
            "source",
            "consentVersion",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const waitlistEntryMapper = new WaitlistEntryMapper();
