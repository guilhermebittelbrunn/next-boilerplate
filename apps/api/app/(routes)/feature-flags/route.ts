import { FEATURE_FLAG_KEYS } from "@repo/sdk/src/types";
import { describeFeatureFlag } from "@/(shared)/lib/feature-flag-accounts";
import { featureFlagRepository } from "@/(shared)/repositories/feature-flag.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

/** Reads past the cache and lets a failure surface: a default must not pass for a saved value. */
export const GET = requireAdminApi(async () => {
    const records = await featureFlagRepository.findAll();
    const data = await Promise.all(
        FEATURE_FLAG_KEYS.map((key) =>
            describeFeatureFlag(
                key,
                records.find((record) => record.id === key)
            )
        )
    );
    return Response.json({ data });
});
