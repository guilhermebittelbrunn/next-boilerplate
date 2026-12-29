import {
    defaultFeatureDecision,
    FEATURE_FLAG_KEYS,
    type FeatureFlagDecisionsDTO,
    type FeatureFlagKey,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { NextRequest } from "next/server";
import type { FeatureFlagRecord } from "../mappers/feature-flag.mapper";
import { featureFlagRepository } from "../repositories/feature-flag.repository";

const MS_PER_SECOND = 1000;
const CACHE_TTL_SECONDS = 15;
export const FEATURE_FLAG_CACHE_TTL_MS = CACHE_TTL_SECONDS * MS_PER_SECOND;

type StoredFlags = Map<string, FeatureFlagRecord>;
type CachedFlags = { stored: Promise<StoredFlags>; expiresAt: number };

let cachedFlags: CachedFlags | null = null;

/** A failed read answers as if nothing were stored, so every key takes its default. */
async function readStoredFlags(): Promise<StoredFlags> {
    try {
        const records = await featureFlagRepository.findAll();
        return new Map(records.map((record) => [record.id, record]));
    } catch (error) {
        logEvent("feature-flag", "read-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
        return new Map();
    }
}

function storedFlagsCached(): Promise<StoredFlags> {
    const now = Date.now();
    if (!cachedFlags || cachedFlags.expiresAt <= now) {
        cachedFlags = {
            stored: readStoredFlags(),
            expiresAt: now + FEATURE_FLAG_CACHE_TTL_MS,
        };
    }
    return cachedFlags.stored;
}

function decide(
    key: FeatureFlagKey,
    record: FeatureFlagRecord | undefined,
    organizationId: string
): boolean {
    if (!record?.mode) {
        return defaultFeatureDecision(key);
    }
    if (record.mode === "selected") {
        return record.organizationIds.includes(organizationId);
    }
    return record.mode === "on";
}

export async function isFeatureEnabled(
    key: FeatureFlagKey,
    organizationId: string
): Promise<boolean> {
    const stored = await storedFlagsCached();
    return decide(key, stored.get(key), organizationId);
}

export async function featureDecisionsFor(
    organizationId: string
): Promise<FeatureFlagDecisionsDTO> {
    const stored = await storedFlagsCached();
    return Object.fromEntries(
        FEATURE_FLAG_KEYS.map((key) => [
            key,
            decide(key, stored.get(key), organizationId),
        ])
    ) as FeatureFlagDecisionsDTO;
}

/** Goes inside `requireOrganizationApi`, which resolves the account being asked about. */
export function whenFeatureEnabled<
    TContext extends { organization: { organizationId: string } },
>(
    key: FeatureFlagKey,
    handler: (req: NextRequest, ctx: TContext) => Promise<Response>
): (req: NextRequest, ctx: TContext) => Promise<Response> {
    return async (req, ctx) =>
        (await isFeatureEnabled(key, ctx.organization.organizationId))
            ? handler(req, ctx)
            : Response.json(
                  { error: { code: "FEATURE_DISABLED" } },
                  { status: HTTP_STATUS.FORBIDDEN }
              );
}

/** Also called after a save, so the instance that wrote answers with the new value. */
export function resetFeatureFlagCache(): void {
    cachedFlags = null;
}
