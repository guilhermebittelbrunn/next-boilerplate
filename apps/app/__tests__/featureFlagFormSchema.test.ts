import { globalTranslations } from "@repo/internationalization/translations/global";
import { FEATURE_FLAG_ACCOUNTS_MAX } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import { buildFeatureFlagFormSchema } from "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/feature-flags/(validations)/featureFlagFormSchema";

const schema = buildFeatureFlagFormSchema(globalTranslations["pt-br"]);
const accounts = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
        id: `id_${index}`,
        label: `id_${index}`,
    }));

const parse = (mode: string, saved: number, added = 0) =>
    schema.safeParse({
        mode,
        organizations: accounts(saved),
        addedUsers: accounts(added),
        pickedUserId: "",
    }).success;

describe("feature flag form schema", () => {
    it("asks for at least one account only in the selected mode", () => {
        expect(parse("selected", 0)).toBe(false);
        expect(parse("selected", 0, 1)).toBe(true);
        expect(parse("off", 0)).toBe(true);
        expect(parse("on", 0)).toBe(true);
    });

    it("caps saved and added accounts together", () => {
        expect(parse("selected", FEATURE_FLAG_ACCOUNTS_MAX)).toBe(true);
        expect(parse("selected", FEATURE_FLAG_ACCOUNTS_MAX, 1)).toBe(false);
    });
});
