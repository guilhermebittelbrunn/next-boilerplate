import axios from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }));

vi.mock("axios", async (importOriginal) => {
    const actual = await importOriginal<typeof import("axios")>();
    const create = actual.default.create.bind(actual.default);
    return {
        ...actual,
        default: Object.assign(actual.default, {
            create: (config?: object) => {
                const instance = create(config);
                // The bucket client is the one built without a base URL.
                if (!config) {
                    instance.post = postMock as typeof instance.post;
                }
                return instance;
            },
        }),
    };
});

const { Client } = await import("../src/client/index");
const { AttachmentUploadError } = await import(
    "../src/actions/attachment/action"
);

const TICKET = {
    id: "att-1",
    url: "https://storage.googleapis.com/bucket/",
    fields: { key: "k", "Content-Type": "application/pdf", policy: "p" },
    expiresAt: "2026-01-01T00:00:00.000Z",
};
const STORED = {
    id: "att-1",
    name: "a.pdf",
    contentType: "application/pdf",
    size: 4,
};
const FILE = new File(["%PDF"], "a.pdf", { type: "application/pdf" });

const client = new Client({
    url: "http://localhost:3002",
    project: "app",
    context: "common",
});
client.restClient.defaults.headers.common.Authorization = "Bearer secret";
const request = vi.spyOn(client, "request");

const upload = () =>
    client.attachment.upload(FILE, { contentType: "application/pdf" });

beforeEach(() => {
    postMock.mockReset().mockResolvedValue({ status: 204 });
    request.mockReset().mockImplementation((config) =>
        Promise.resolve({
            data: {
                data: config.url === "/attachments" ? TICKET : STORED,
            },
        } as never)
    );
});

afterEach(() => {
    vi.clearAllTimers();
});

describe("AttachmentActions.upload", () => {
    it("authorizes, posts to the bucket and confirms", async () => {
        await expect(upload()).resolves.toEqual(STORED);

        expect(request.mock.calls.map(([config]) => config.url)).toEqual([
            "/attachments",
            "/attachments/att-1/confirm",
        ]);
        expect(postMock.mock.calls[0]?.[0]).toBe(TICKET.url);
    });

    it("sends every ticket field with the file last, and no API header", async () => {
        await upload();

        const [, form, config] = postMock.mock.calls[0] ?? [];
        expect([...(form as FormData).keys()]).toEqual([
            "key",
            "Content-Type",
            "policy",
            "file",
        ]);
        expect(config.headers).toBeUndefined();
    });

    it.each([
        ["network", {}],
        ["refused", { response: { status: 403 } }],
    ])("reports a bucket failure as %s", async (reason, extra) => {
        postMock.mockRejectedValue(
            Object.assign(new axios.AxiosError("failed"), extra)
        );

        await expect(upload()).rejects.toMatchObject({ reason });
        await expect(upload()).rejects.toBeInstanceOf(AttachmentUploadError);
        expect(request).toHaveBeenCalledTimes(2);
    });
});
