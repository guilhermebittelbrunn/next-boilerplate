import type { AccountDataExportDTO } from "@repo/sdk/src/types";

export type RegisteredRecords = Omit<
    AccountDataExportDTO["records"],
    "entities" | "truncated"
>;
export type RegisteredRecordKey = keyof RegisteredRecords;

type RecordSource<Items> = {
    purgeByOrganization: (organizationId: string) => Promise<number>;
    findAllByUserId: (
        userId: string,
        limit: number
    ) => Promise<{ items: Items; truncated: boolean }>;
};

/**
 * The key set follows the export contract, so a collection declared there and missing
 * here does not compile. `entity` is handled apart because it also holds records from
 * before organizations existed.
 */
const sources: {
    [Key in RegisteredRecordKey]: RecordSource<RegisteredRecords[Key]>;
} = {};

export function registeredRecordSources() {
    return Object.entries(sources).map(([key, source]) => ({
        key: key as RegisteredRecordKey,
        source: source as RecordSource<unknown[]>,
    }));
}
