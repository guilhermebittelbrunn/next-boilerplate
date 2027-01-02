import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({
    findObject: vi.fn(),
    readObject: vi.fn(),
    createObject: vi.fn(),
    copyObject: vi.fn(),
    deleteObjectQuietly: vi.fn(),
}));

vi.mock("@/(shared)/lib/storage", () => ({
    ...storage,
    ATTACHMENT_PENDING_SUFFIX: ".pending",
    ownerPrefix: (owner: string) => `uploads/${owner}/`,
    organizationOwnerSegment: (id: string) => `org-${id}`,
}));

const { confirmAttachment, promoteAttachments } = await import(
    "@/(shared)/lib/attachments"
);

const ORG = "orgA";
const ID = "9f1c8e30-4b7a-4c21-9f2a-3c5b0d8e1a44";
const OTHER_ID = "11111111-2222-4333-8444-555555555555";
const BASE = `uploads/org-${ORG}/attachments/${ID}`;
const RAW = `${BASE}.raw.pending`;
const CHECKED = `${BASE}.checked.pending`;
const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;
const MAX_MIB = 20;
const OVER_LIMIT = MAX_MIB * BYTES_PER_MIB + 1;
const STATUS_BAD_REQUEST = 400;
const STATUS_NOT_FOUND = 404;
const STATUS_TOO_LARGE = 413;
const STATUS_UNSUPPORTED = 415;
const STATUS_UNAVAILABLE = 503;
const OBJECT_SIZE = 100;
const STORED_SIZE = 9;
const TRUNCATED_PNG_BYTES = 20;

const PDF = Buffer.from("%PDF-1.7\n%....");
const EXE = Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00");
const PNG = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64"
);

const info = (contentType: string, size = OBJECT_SIZE, name = "a.pdf") => ({
    generation: "7",
    size,
    contentType,
    metadata: { name: encodeURIComponent(name) },
});

/** The raw object is there; the checked one appears once something writes it. */
function upload(bytes: Buffer, contentType: string, size = bytes.length) {
    let checked: unknown = null;
    storage.findObject.mockImplementation((path: string) =>
        Promise.resolve(path === RAW ? info(contentType, size) : checked)
    );
    storage.readObject.mockImplementation(
        (_path: string, { end }: { end?: number }) =>
            Promise.resolve(
                end === undefined ? bytes : bytes.subarray(0, end + 1)
            )
    );
    storage.createObject.mockImplementation((_path, body: Buffer) => {
        checked = info(contentType, body.length, "photo.png");
        return Promise.resolve(true);
    });
    storage.copyObject.mockImplementation(() => {
        checked = info(contentType, size, "contrato.pdf");
        return Promise.resolve(true);
    });
}

const codeOf = async (result: { ok: boolean; response?: Response }) => {
    const response = result.response as Response;
    const { error } = (await response.json()) as { error: { code: string } };
    return [response.status, error.code];
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "warn").mockImplementation(vi.fn());
});

describe("confirmAttachment", () => {
    it("copies a PDF without reading past its signature", async () => {
        upload(PDF, "application/pdf");

        const result = await confirmAttachment(ORG, ID, "contrato.pdf");

        expect(result).toEqual({
            ok: true,
            value: {
                id: ID,
                name: "contrato.pdf",
                contentType: "application/pdf",
                size: PDF.length,
            },
        });
        expect(storage.readObject).toHaveBeenCalledTimes(1);
        expect(storage.copyObject).toHaveBeenCalledWith(RAW, CHECKED, {
            generation: "7",
            contentType: "application/pdf",
            metadata: { name: "contrato.pdf" },
        });
        expect(storage.deleteObjectQuietly).toHaveBeenCalledWith(RAW);
    });

    it("writes an image back cleaned, pinned to one generation", async () => {
        upload(PNG, "image/png");

        const result = await confirmAttachment(ORG, ID, "photo.png");

        expect(result.ok).toBe(true);
        expect(storage.createObject).toHaveBeenCalledOnce();
        expect(storage.readObject).toHaveBeenLastCalledWith(RAW, {
            generation: "7",
        });
    });

    it.each([
        ["an executable named .pdf", EXE, "application/pdf"],
        ["a PNG declared as JPEG", PNG, "image/jpeg"],
        [
            "an unreadable image",
            PNG.subarray(0, TRUNCATED_PNG_BYTES),
            "image/png",
        ],
    ])("refuses and deletes %s", async (_label, bytes, declared) => {
        upload(bytes, declared);

        const result = await confirmAttachment(ORG, ID, "a.pdf");

        expect(await codeOf(result)).toEqual([
            STATUS_UNSUPPORTED,
            "ATTACHMENT_TYPE_NOT_ALLOWED",
        ]);
        expect(storage.deleteObjectQuietly).toHaveBeenCalledWith(RAW);
        expect(storage.createObject).not.toHaveBeenCalled();
        expect(storage.copyObject).not.toHaveBeenCalled();
    });

    it.each([
        [OVER_LIMIT, STATUS_TOO_LARGE, "ATTACHMENT_TOO_LARGE"],
        [0, STATUS_UNSUPPORTED, "ATTACHMENT_TYPE_NOT_ALLOWED"],
    ])("refuses an object of %i bytes unread", async (size, status, code) => {
        upload(PDF, "application/pdf", size);

        const result = await confirmAttachment(ORG, ID, "a.pdf");

        expect(await codeOf(result)).toEqual([status, code]);
        expect(storage.readObject).not.toHaveBeenCalled();
        expect(storage.deleteObjectQuietly).toHaveBeenCalledWith(RAW);
    });

    it("answers the same file again once the raw object is gone", async () => {
        storage.findObject.mockImplementation((path: string) =>
            Promise.resolve(
                path === CHECKED ? info("application/pdf", STORED_SIZE) : null
            )
        );

        const result = await confirmAttachment(ORG, ID, "other.pdf");

        expect(result).toMatchObject({
            ok: true,
            value: { name: "a.pdf", size: STORED_SIZE },
        });
    });

    it("answers STATUS_NOT_FOUND for an id nothing was sent to", async () => {
        storage.findObject.mockResolvedValue(null);

        const result = await confirmAttachment(ORG, ID, "a.pdf");

        expect(await codeOf(result)).toEqual([
            STATUS_NOT_FOUND,
            "ATTACHMENT_NOT_FOUND",
        ]);
    });

    it("keeps the raw object when the name cannot be used", async () => {
        upload(PDF, "application/pdf");

        const result = await confirmAttachment(ORG, ID, "\n");

        expect(await codeOf(result)).toEqual([
            STATUS_BAD_REQUEST,
            "VALIDATION_FAILED",
        ]);
        expect(storage.deleteObjectQuietly).not.toHaveBeenCalled();
    });

    it("answers STATUS_UNAVAILABLE when the bucket fails", async () => {
        storage.findObject.mockRejectedValue(new Error("bucket down"));

        const result = await confirmAttachment(ORG, ID, "a.pdf");

        expect(await codeOf(result)).toEqual([
            STATUS_UNAVAILABLE,
            "ATTACHMENT_UPLOAD_FAILED",
        ]);
    });
});

describe("promoteAttachments", () => {
    it("copies nothing when one upload is missing", async () => {
        storage.findObject.mockImplementation((path: string) =>
            Promise.resolve(path === CHECKED ? info("application/pdf") : null)
        );

        const result = await promoteAttachments(ORG, [ID, OTHER_ID]);

        expect(await codeOf(result)).toEqual([
            STATUS_BAD_REQUEST,
            "ATTACHMENT_INVALID",
        ]);
        expect(storage.copyObject).not.toHaveBeenCalled();
    });

    it("reports as created only what this call wrote", async () => {
        storage.findObject.mockResolvedValue(info("application/pdf"));
        storage.copyObject
            .mockResolvedValueOnce(true)
            .mockResolvedValueOnce(false);

        const result = await promoteAttachments(ORG, [ID, OTHER_ID]);

        expect(result).toMatchObject({
            ok: true,
            value: { createdIds: [ID] },
        });
    });

    it("deletes what it created when a later copy fails", async () => {
        storage.findObject.mockResolvedValue(info("application/pdf"));
        storage.copyObject
            .mockResolvedValueOnce(true)
            .mockRejectedValueOnce(new Error("bucket down"));

        const result = await promoteAttachments(ORG, [ID, OTHER_ID]);

        expect(await codeOf(result)).toEqual([
            STATUS_UNAVAILABLE,
            "ATTACHMENT_UPLOAD_FAILED",
        ]);
        expect(storage.deleteObjectQuietly).toHaveBeenCalledWith(BASE);
        expect(storage.deleteObjectQuietly).toHaveBeenCalledOnce();
    });

    it("refuses to list a file whose copy vanished before it could be read", async () => {
        storage.findObject.mockImplementation((path: string) =>
            Promise.resolve(path === CHECKED ? info("application/pdf") : null)
        );
        storage.copyObject.mockResolvedValue(false);

        const result = await promoteAttachments(ORG, [ID]);

        expect(await codeOf(result)).toEqual([
            STATUS_UNAVAILABLE,
            "ATTACHMENT_UPLOAD_FAILED",
        ]);
        expect(storage.deleteObjectQuietly).not.toHaveBeenCalled();
    });
});
