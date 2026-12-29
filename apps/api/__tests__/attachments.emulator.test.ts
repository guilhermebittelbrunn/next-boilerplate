import { randomUUID } from "node:crypto";
import type { AttachmentDTO } from "@repo/sdk/src/types";
import { EntityType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));

const {
    confirmAttachment,
    discardAttachments,
    newAttachmentUpload,
    promoteAttachments,
} = await import("@/(shared)/lib/attachments");
const {
    deleteObjectsByPrefix,
    listObjectPaths,
    organizationOwnerSegment,
    ownerPrefix,
    readObject,
    findObject,
    signUploadPolicy,
} = await import("@/(shared)/lib/storage");
const { entityRepository } = await import(
    "@/(shared)/repositories/entity.repository"
);

const ORGANIZATION_ID = `emu-att-${randomUUID()}`;
const PREFIX = ownerPrefix(organizationOwnerSegment(ORGANIZATION_ID));
const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;
const MAX_MIB = 20;
const OVER_PLATFORM_LIMIT_MIB = 5;
const MAX_BYTES = MAX_MIB * BYTES_PER_MIB;
const OVER_PLATFORM_BODY_LIMIT = OVER_PLATFORM_LIMIT_MIB * BYTES_PER_MIB;
const MAX_FILES = 10;
const STATUS_NO_CONTENT = 204;

const PDF = Buffer.concat([
    Buffer.from("%PDF-1.7\n"),
    Buffer.alloc(OVER_PLATFORM_BODY_LIMIT, " "),
]);

const GPS_MARKER = "GPS-23.5505,-46.6333";
const exif = Buffer.from(`Exif\0\0${GPS_MARKER}`, "latin1");
const exifLength = Buffer.alloc(2);
exifLength.writeUInt16BE(exif.length + Uint16Array.BYTES_PER_ELEMENT);
const JPEG_WITH_GPS = Buffer.concat([
    Buffer.from("ffd8ffe1", "hex"),
    exifLength,
    exif,
    Buffer.from("ffda0008010100003f0000ffd9", "hex"),
]);

async function upload(bytes: Buffer, contentType: string): Promise<string> {
    const { id, path } = newAttachmentUpload(ORGANIZATION_ID);
    const ticket = await signUploadPolicy(path, {
        contentType,
        maxBytes: MAX_BYTES,
    });
    const form = new FormData();
    for (const [name, value] of Object.entries(ticket.fields)) {
        form.append(name, value);
    }
    form.append(
        "file",
        new Blob([new Uint8Array(bytes)], { type: contentType })
    );
    const response = await fetch(ticket.url, { method: "POST", body: form });
    if (response.status !== STATUS_NO_CONTENT) {
        throw new Error(`the bucket answered ${response.status}`);
    }
    return id;
}

async function confirmed(bytes: Buffer, contentType: string, name: string) {
    const id = await upload(bytes, contentType);
    const result = await confirmAttachment(ORGANIZATION_ID, id, name);
    if (!result.ok) {
        throw new Error(`refused with ${result.response.status}`);
    }
    return result.value;
}

const bytesOf = async (path: string) => {
    const info = await findObject(path);
    return readObject(path, { generation: info?.generation as string });
};

const definitive = (id: string) => `${PREFIX}attachments/${id}`;

const item = (id: string): AttachmentDTO => ({
    id,
    name: `${id}.pdf`,
    contentType: "application/pdf",
    size: 1,
});

const createRecord = (attachments: AttachmentDTO[]) =>
    entityRepository.create({
        organizationId: ORGANIZATION_ID,
        userId: "emu-user",
        name: "attachments",
        description: "",
        type: EntityType.CUSTOMER,
        photo: null,
        attachments,
        genre: null,
        birthdate: null,
        enabled: true,
    });

afterAll(async () => {
    await deleteObjectsByPrefix(PREFIX);
    await entityRepository.purgeByOrganization(ORGANIZATION_ID);
});

describe("attachment upload against the storage emulator", () => {
    it("verifies a PDF larger than the platform body limit and promotes it", async () => {
        const attachment = await confirmed(PDF, "application/pdf", "laudo.pdf");

        expect(attachment).toMatchObject({
            name: "laudo.pdf",
            contentType: "application/pdf",
            size: PDF.length,
        });
        const promoted = await promoteAttachments(ORGANIZATION_ID, [
            attachment.id,
        ]);
        expect(promoted).toMatchObject({
            ok: true,
            value: { createdIds: [attachment.id] },
        });
        // `toEqual` walks megabytes byte by byte and stalls the emulator socket.
        expect((await bytesOf(definitive(attachment.id))).equals(PDF)).toBe(
            true
        );

        await discardAttachments(ORGANIZATION_ID, [attachment.id]);
        expect(await findObject(definitive(attachment.id))).toBeNull();
    });

    it("writes a photo back without its location", async () => {
        const attachment = await confirmed(
            JPEG_WITH_GPS,
            "image/jpeg",
            "fachada.jpg"
        );

        const stored = await bytesOf(
            `${definitive(attachment.id)}.checked.pending`
        );
        expect(stored.includes(GPS_MARKER)).toBe(false);
        expect(stored.length).toBe(attachment.size);
    });

    it("is swept with the organization prefix, pending objects included", async () => {
        const id = await upload(PDF, "application/pdf");
        expect(await listObjectPaths(PREFIX)).toContain(
            `${definitive(id)}.raw.pending`
        );

        await deleteObjectsByPrefix(PREFIX);

        expect(await listObjectPaths(PREFIX)).toEqual([]);
    });
});

describe("updateWithAttachments under concurrency", () => {
    const update = (id: string, add: AttachmentDTO[], removeIds: string[]) =>
        entityRepository.updateWithAttachments({
            id,
            organizationId: ORGANIZATION_ID,
            fields: {},
            add,
            removeIds,
            maxFiles: MAX_FILES,
        });

    const storedIds = async (id: string) =>
        (await entityRepository.findById(id))?.attachments
            .map((attachment) => attachment.id)
            .sort();

    it("keeps a removal and an addition made at the same time", async () => {
        const record = await createRecord([item("a"), item("b")]);

        await Promise.all([
            update(record.id, [], ["a"]),
            update(record.id, [item("c")], []),
        ]);

        expect(await storedIds(record.id)).toEqual(["b", "c"]);
    });

    it("never lets two additions pass the ceiling", async () => {
        const nine = Array.from({ length: MAX_FILES - 1 }, (_, index) =>
            item(`n${index}`)
        );
        const record = await createRecord(nine);

        const results = await Promise.all([
            update(record.id, [item("x")], []),
            update(record.id, [item("y")], []),
        ]);

        expect(results.map((result) => result.status).sort()).toEqual([
            "limit-reached",
            "updated",
        ]);
        expect(await storedIds(record.id)).toHaveLength(MAX_FILES);
    });
});

describe("updateWithAttachments outside the caller's reach", () => {
    const attempt = (id: string, organizationId: string) =>
        entityRepository.updateWithAttachments({
            id,
            organizationId,
            fields: {},
            add: [item("intruder")],
            removeIds: ["a"],
            maxFiles: MAX_FILES,
        });

    const idsOf = async (id: string) =>
        (await entityRepository.findByIdIncludingDeleted(id))?.attachments.map(
            (attachment) => attachment.id
        );

    it("leaves a record of another organization untouched", async () => {
        const record = await createRecord([item("a")]);

        const result = await attempt(record.id, `${ORGANIZATION_ID}-other`);

        expect(result).toEqual({ status: "not-found" });
        expect(await idsOf(record.id)).toEqual(["a"]);
    });

    it("leaves a deleted record untouched", async () => {
        const record = await createRecord([item("a")]);
        await entityRepository.delete(record.id);

        const result = await attempt(record.id, ORGANIZATION_ID);

        expect(result).toEqual({ status: "not-found" });
        expect(await idsOf(record.id)).toEqual(["a"]);
    });
});
