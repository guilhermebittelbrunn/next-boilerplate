import { AttachmentUploadError } from "@repo/sdk/src/actions/attachment/action";
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { uploadMock, linkMock, errorAlertMock } = vi.hoisted(() => ({
    uploadMock: vi.fn(),
    linkMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        attachment: { upload: uploadMock },
        entity: { attachmentLink: linkMock },
    },
}));

vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({ locale: "en" }),
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock }),
}));

const { useAttachments } = await import("@/shared/hooks/useAttachments");

const COPY = { blocked: "Blocked copy", refused: "Refused copy" };
const FILE = new File(["%PDF"], "a.pdf", { type: "application/pdf" });

const options = () => ({
    contentType: "application/pdf",
    signal: new AbortController().signal,
    onProgress: vi.fn(),
});

const render = () => renderHook(() => useAttachments(COPY)).result.current;

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(vi.fn());
});

afterEach(cleanup);

describe("useAttachments", () => {
    it.each([
        ["network", COPY.blocked],
        ["refused", COPY.refused],
    ] as const)("words a %s failure of the bucket", async (reason, message) => {
        uploadMock.mockRejectedValue(new AttachmentUploadError(reason));

        await expect(
            render().uploadAttachment(FILE, options())
        ).rejects.toThrow(message);
    });

    it("points whoever maintains the fork at the bucket CORS", async () => {
        uploadMock.mockRejectedValue(new AttachmentUploadError("network"));

        await render().uploadAttachment(FILE, options()).catch(vi.fn());

        expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining("CORS")
        );
    });

    it("leaves a cancelled upload untranslated", async () => {
        const cancelled = new Error("canceled");
        uploadMock.mockRejectedValue(cancelled);
        const controller = new AbortController();
        controller.abort();

        await expect(
            render().uploadAttachment(FILE, {
                ...options(),
                signal: controller.signal,
            })
        ).rejects.toBe(cancelled);
    });

    it("downloads through a link click, which keeps a dirty form", async () => {
        linkMock.mockResolvedValue({ url: "https://bucket.example/a" });
        const click = vi
            .spyOn(HTMLAnchorElement.prototype, "click")
            .mockImplementation(vi.fn());

        await render().downloadAttachment("entity-1", { id: "att-1" });

        expect(linkMock).toHaveBeenCalledWith("entity-1", "att-1");
        expect(click).toHaveBeenCalledOnce();
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("alerts when the link cannot be had", async () => {
        linkMock.mockRejectedValue(new Error("nope"));

        await render().downloadAttachment("entity-1", { id: "att-1" });

        expect(errorAlertMock).toHaveBeenCalledOnce();
    });
});
