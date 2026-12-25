import { describe, expect, it, vi } from "vitest";
import JobActions from "../src/actions/job/action";
import type { Client } from "../src/client/index";

const request = vi.fn().mockResolvedValue({ data: { data: { id: "job-1" } } });
const actions = new JobActions({ request } as unknown as Client);

describe("JobActions", () => {
    it("asks for one page of failed jobs", async () => {
        await actions.listFailed({ limit: 20, cursor: "c1" });

        expect(request).toHaveBeenLastCalledWith({
            url: "/jobs/failed",
            method: "GET",
            params: { limit: 20, cursor: "c1" },
        });
    });

    it("posts the retry of one job", async () => {
        await expect(actions.retry("job-1")).resolves.toEqual({ id: "job-1" });

        expect(request).toHaveBeenLastCalledWith({
            url: "/jobs/job-1/retry",
            method: "POST",
        });
    });
});
