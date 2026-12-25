import type { globalTranslations } from "@repo/internationalization/translations/global";
import {
    FEATURE_FLAG_ACCOUNTS_MAX,
    FEATURE_FLAG_MODES,
    type FeatureFlagDTO,
    type UpdateFeatureFlagRequest,
} from "@repo/sdk/src/types";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

const accountSchema = z.object({ id: z.string(), label: z.string() });

export function buildFeatureFlagFormSchema(dictionary: Dictionary) {
    const messages = dictionary.apps.app.pages.admin.featureFlags.validations;

    return z
        .object({
            mode: z.enum(FEATURE_FLAG_MODES),
            /** Accounts already saved, by organization id. */
            organizations: z.array(accountSchema),
            /** People picked now, by profile id; the API turns them into accounts. */
            addedUsers: z.array(accountSchema),
            /** Chosen in the picker but not added: never sent, and refuses the save. */
            pickedUserId: z.string(),
        })
        .superRefine((values, ctx) => {
            if (values.mode !== "selected") {
                return;
            }
            const total =
                values.organizations.length + values.addedUsers.length;
            const message =
                (values.pickedUserId && messages.pickPending) ||
                (total === 0 && messages.accountsRequired) ||
                (total > FEATURE_FLAG_ACCOUNTS_MAX &&
                    messages.accountsMax.replace(
                        "{max}",
                        String(FEATURE_FLAG_ACCOUNTS_MAX)
                    ));
            if (message) {
                ctx.addIssue({
                    code: "custom",
                    message,
                    path: ["organizations"],
                });
            }
        });
}

export type FeatureFlagFormValues = z.infer<
    ReturnType<typeof buildFeatureFlagFormSchema>
>;

export function toFeatureFlagFormValues(
    flag: FeatureFlagDTO,
    archivedLabel: string
): FeatureFlagFormValues {
    return {
        mode: flag.mode,
        organizations: flag.organizations.map(({ id, ownerLabel }) => ({
            id,
            label: ownerLabel ?? archivedLabel.replace("{id}", id),
        })),
        addedUsers: [],
        pickedUserId: "",
    };
}

export function toFeatureFlagRequest(
    values: FeatureFlagFormValues
): UpdateFeatureFlagRequest {
    if (values.mode !== "selected") {
        return { mode: values.mode };
    }
    return {
        mode: values.mode,
        organizationIds: values.organizations.map(({ id }) => id),
        addUserIds: values.addedUsers.map(({ id }) => id),
    };
}
