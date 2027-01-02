import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import { jobMapper } from "@/(shared)/mappers/job.mapper";

const CREATED = new Date("2026-12-19T18:20:02.000Z");
const FAILED = new Date("2026-12-23T13:04:11.000Z");

const row = {
    id: "job-1",
    type: "waitlistConfirmation",
    attempts: 5,
    lastErrorCode: "PROVIDER_ERROR",
    payload: { entryId: "secret-entry" },
    subjectId: "secret-entry",
    leaseId: "secret-lease",
    failedAt: Timestamp.fromDate(FAILED),
    createdAt: Timestamp.fromDate(CREATED),
};

describe("jobMapper", () => {
    it("answers ISO dates and keeps the payload, subject and lease out", () => {
        expect(jobMapper.toDTO(row)).toEqual({
            id: "job-1",
            type: "waitlistConfirmation",
            attempts: 5,
            errorCode: "PROVIDER_ERROR",
            failedAt: FAILED.toISOString(),
            createdAt: CREATED.toISOString(),
        });
    });

    it("reads an unknown error code as UNEXPECTED", () => {
        expect(
            jobMapper.toDTO({ ...row, lastErrorCode: "SOMETHING_NEW" })
                .errorCode
        ).toBe("UNEXPECTED");
    });
});
