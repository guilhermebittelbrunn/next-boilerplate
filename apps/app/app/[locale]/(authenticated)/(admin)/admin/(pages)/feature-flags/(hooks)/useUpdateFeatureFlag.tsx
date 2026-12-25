"use client";

import type {
    FeatureFlagDTO,
    FeatureFlagKey,
    UpdateFeatureFlagRequest,
} from "@repo/sdk/src/types";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function useUpdateFeatureFlag(key: FeatureFlagKey) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: (body: UpdateFeatureFlagRequest) =>
            apiClient.featureFlag.update(key, body),
        // A list read still in flight would land after the save and restore the old value.
        onMutate: () =>
            queryClient.cancelQueries({
                queryKey: queryKeys.featureFlags.list(),
            }),
        onSuccess: (saved) => {
            queryClient.setQueryData<FeatureFlagDTO[]>(
                queryKeys.featureFlags.list(),
                (flags) =>
                    flags?.map((flag) =>
                        flag.key === saved.key ? saved : flag
                    )
            );
        },
    });
}
