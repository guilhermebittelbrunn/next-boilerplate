import { UserRoleLevel } from "@repo/auth/types";
import { EntityType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    configured: { value: true },
    hasCredits: { value: true },
    actor: vi.fn(),
    profile: vi.fn(),
    membership: vi.fn(),
    find: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateWithAttachments: vi.fn(),
    promote: vi.fn(),
    discard: vi.fn(),
    discardChecked: vi.fn(),
    confirm: vi.fn(),
    signUpload: vi.fn(),
    signDownload: vi.fn(),
    planLimit: vi.fn(),
    createWithinLimit: vi.fn(),
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/plan-limit-notice", () => ({
    notifyPlanLimitQuietly: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/lib/plan-limits", () => ({
    resolvePlanLimit: () => mocks.planLimit() ?? null,
}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/credits", () => ({
    chargeCredits: async (
        _userId: string,
        _charge: unknown,
        work: () => unknown
    ) =>
        mocks.hasCredits.value
            ? { ok: true, value: await work() }
            : { ok: false },
    creditChargeOf: () => null,
    insufficientCredits: () =>
        Response.json(
            { error: { code: "CREDITS_INSUFFICIENT" } },
            { status: 402 }
        ),
}));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => mocks.actor(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) => mocks.profile(...args),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: (...args: unknown[]) =>
        mocks.membership(...args),
}));
vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        findInOrganization: mocks.find,
        create: mocks.create,
        createInOrganizationWithinLimit: mocks.createWithinLimit,
        update: mocks.update,
        updateWithAttachments: mocks.updateWithAttachments,
    },
}));
vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => mocks.configured.value,
    signUploadPolicy: mocks.signUpload,
    signDownloadUrl: mocks.signDownload,
    signReadUrl: vi.fn(),
    deleteObjectQuietly: vi.fn(),
    isStorageObjectPath: () => false,
    isOwnedBy: () => false,
    organizationOwnerSegment: (id: string) => `org-${id}`,
    ownerPrefix: (owner: string) => `uploads/${owner}/`,
    ATTACHMENT_PENDING_SUFFIX: ".pending",
}));
vi.mock("@/(shared)/lib/attachments", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/(shared)/lib/attachments")>()),
    promoteAttachments: mocks.promote,
    discardAttachments: mocks.discard,
    discardCheckedAttachments: mocks.discardChecked,
    confirmAttachment: mocks.confirm,
}));

const { POST: authorize } = await import("@/app/(routes)/attachments/route");
const { POST: confirm } = await import(
    "@/app/(routes)/attachments/[id]/confirm/route"
);
const { GET: download } = await import(
    "@/app/(routes)/entities/[id]/attachments/[attachmentId]/route"
);
const { POST: createEntity } = await import("@/app/(routes)/entities/route");
const { PUT: updateEntity } = await import(
    "@/app/(routes)/entities/[id]/route"
);

const ORG = "orgA";
const UID = "member-uid";
const ID_A = "9f1c8e30-4b7a-4c21-9f2a-3c5b0d8e1a44";
const ID_B = "11111111-2222-4333-8444-555555555555";
const BYTES_PER_KIB = 1024;
const BYTES_PER_MIB = BYTES_PER_KIB * BYTES_PER_KIB;
const MAX_MIB = 20;
const MAX_BYTES = MAX_MIB * BYTES_PER_MIB;
const MAX_FILES = 10;
const STATUS_OK = 200;
const STATUS_CREATED = 201;
const STATUS_BAD_REQUEST = 400;
const STATUS_FORBIDDEN = 403;
const STATUS_NOT_FOUND = 404;
const STATUS_TOO_LARGE = 413;
const STATUS_UNSUPPORTED = 415;
const STATUS_UNAVAILABLE = 503;
const ZERO_PAD = 12;
const FILES_ABOVE_CEILING = 2;
const DECLARED_SIZE = 10;
const PATH_RE = /^uploads\/org-orgA\/attachments\/[0-9a-f-]{36}\.raw\.pending$/;

const file = (id: string) => ({
    id,
    name: "a.pdf",
    contentType: "application/pdf",
    size: 1,
});

const record = (attachments = [file(ID_A)]) => ({
    id: "e1",
    organizationId: ORG,
    userId: "p",
    name: "n",
    description: "",
    type: EntityType.CUSTOMER,
    photo: null,
    attachments,
    enabled: true,
});

const ids = (count: number) =>
    Array.from(
        { length: count },
        (_, index) =>
            `00000000-0000-4000-8000-${String(index).padStart(ZERO_PAD, "0")}`
    );

function request(
    method: string,
    body?: unknown,
    { impersonating = false } = {}
): NextRequest {
    const headers = new Headers({
        [AUTH_REQUEST_HEADER.USER_ID]: UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: impersonating
            ? UserRoleLevel.ADMIN
            : UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: impersonating ? "someone" : UID,
    });
    return {
        method,
        url: "http://localhost:3002/x",
        headers,
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) });

const answer = async (response: Response) => [
    response.status,
    ((await response.json()) as { error?: { code: string } }).error?.code,
];

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(vi.fn());
    mocks.configured.value = true;
    mocks.hasCredits.value = true;
    mocks.actor.mockResolvedValue({ uid: UID });
    mocks.profile.mockImplementation((uid: string) =>
        Promise.resolve({
            id: `p-${uid}`,
            reference_id: uid,
            type: UserType.COMMON,
        })
    );
    mocks.membership.mockResolvedValue({
        organizationId: ORG,
        role: "member",
    });
    mocks.find.mockResolvedValue(record());
    mocks.promote.mockImplementation((_org: string, add: string[]) =>
        Promise.resolve({
            ok: true,
            value: { attachments: add.map(file), createdIds: add },
        })
    );
    mocks.create.mockImplementation((data) =>
        Promise.resolve({ id: "e1", ...data })
    );
    mocks.updateWithAttachments.mockResolvedValue({
        status: "updated",
        removed: [],
    });
    mocks.signUpload.mockResolvedValue({
        url: "u",
        fields: {},
        expiresAt: "e",
    });
    mocks.signDownload.mockResolvedValue({ url: "u", expiresAt: "e" });
});

describe("POST /attachments", () => {
    const ask = (body: unknown) => authorize(request("POST", body));

    it("signs a path under the caller's organization with the policy ceiling", async () => {
        const response = await ask({
            contentType: "application/pdf",
            size: DECLARED_SIZE,
        });

        expect(response.status).toBe(STATUS_CREATED);
        const [path, options] = mocks.signUpload.mock.calls[0] ?? [];
        expect(path).toMatch(PATH_RE);
        expect(options).toEqual({
            contentType: "application/pdf",
            maxBytes: MAX_BYTES,
        });
    });

    it.each([
        [
            { contentType: "application/msword", size: 1 },
            STATUS_UNSUPPORTED,
            "ATTACHMENT_TYPE_NOT_ALLOWED",
        ],
        [
            { contentType: "application/pdf", size: MAX_BYTES + 1 },
            STATUS_TOO_LARGE,
            "ATTACHMENT_TOO_LARGE",
        ],
        [
            { contentType: "application/pdf", size: 0 },
            STATUS_BAD_REQUEST,
            "VALIDATION_FAILED",
        ],
    ])("refuses %j", async (body, status, code) => {
        expect(await answer(await ask(body))).toEqual([status, code]);
        expect(mocks.signUpload).not.toHaveBeenCalled();
    });

    it("answers STATUS_UNAVAILABLE without a bucket", async () => {
        mocks.configured.value = false;

        expect(await answer(await ask({}))).toEqual([
            STATUS_UNAVAILABLE,
            "STORAGE_NOT_CONFIGURED",
        ]);
    });
});

describe("POST /attachments/[id]/confirm", () => {
    it("never turns a malformed id into a path", async () => {
        const response = await confirm(
            request("POST", { name: "a.pdf" }),
            params({ id: "../x" })
        );

        expect(await answer(response)).toEqual([
            STATUS_NOT_FOUND,
            "ATTACHMENT_NOT_FOUND",
        ]);
        expect(mocks.confirm).not.toHaveBeenCalled();
    });

    it("checks under the guard's organization", async () => {
        mocks.confirm.mockResolvedValue({ ok: true, value: file(ID_A) });

        const response = await confirm(
            request("POST", { name: "a.pdf" }),
            params({ id: ID_A })
        );

        expect(response.status).toBe(STATUS_OK);
        expect(mocks.confirm).toHaveBeenCalledWith(ORG, ID_A, "a.pdf");
    });
});

describe("GET /entities/[id]/attachments/[attachmentId]", () => {
    const get = (attachmentId: string) =>
        download(request("GET"), params({ id: "e1", attachmentId }));

    it("signs a download of the definitive object under the original name", async () => {
        const response = await get(ID_A);

        expect(response.status).toBe(STATUS_OK);
        expect(mocks.signDownload).toHaveBeenCalledWith(
            `uploads/org-${ORG}/attachments/${ID_A}`,
            {
                contentType: "application/pdf",
                disposition: expect.stringContaining('filename="a.pdf"'),
            }
        );
    });

    it("answers STATUS_NOT_FOUND for an id the record does not hold", async () => {
        expect(await answer(await get(ID_B))).toEqual([
            STATUS_NOT_FOUND,
            "ATTACHMENT_NOT_FOUND",
        ]);
    });

    it("answers STATUS_NOT_FOUND for a record of another organization or a deleted one", async () => {
        mocks.find.mockResolvedValue(null);

        expect(await answer(await get(ID_A))).toEqual([
            STATUS_NOT_FOUND,
            "ENTITY_NOT_FOUND",
        ]);
    });
});

describe("POST /entities with attachments", () => {
    const body = (add: string[]) => ({
        name: "n",
        description: "",
        type: EntityType.CUSTOMER,
        attachments: { add },
    });
    const post = (add: string[]) => createEntity(request("POST", body(add)));

    it("stores the promoted files and then drops the checked ones", async () => {
        const response = await post([ID_A, ID_A]);

        expect(response.status).toBe(STATUS_CREATED);
        expect(mocks.create.mock.calls[0]?.[0].attachments).toEqual([
            file(ID_A),
        ]);
        expect(mocks.discardChecked).toHaveBeenCalledWith(ORG, [ID_A]);
        expect(mocks.discard).not.toHaveBeenCalled();
    });

    it("refuses more files than the policy allows before copying any", async () => {
        expect(await answer(await post(ids(MAX_FILES + 1)))).toEqual([
            STATUS_BAD_REQUEST,
            "ATTACHMENT_LIMIT_REACHED",
        ]);
        expect(mocks.promote).not.toHaveBeenCalled();
    });

    it("deletes only what it created when the write is refused", async () => {
        mocks.planLimit.mockReturnValueOnce(1);
        mocks.createWithinLimit.mockResolvedValue(null);

        const response = await post([ID_A]);

        expect(response.status).toBe(STATUS_FORBIDDEN);
        expect(mocks.discard).toHaveBeenCalledWith(ORG, [ID_A]);
        expect(mocks.discardChecked).not.toHaveBeenCalled();
    });

    it("deletes what it created when the balance does not cover the record", async () => {
        mocks.hasCredits.value = false;

        const response = await post([ID_A]);

        expect(response.ok).toBe(false);
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.discard).toHaveBeenCalledWith(ORG, [ID_A]);
        expect(mocks.discardChecked).not.toHaveBeenCalled();
    });

    it("deletes nothing when the outcome of the write is unknown", async () => {
        mocks.create.mockRejectedValue(new Error("timeout"));

        await expect(post([ID_A])).rejects.toThrow("timeout");
        expect(mocks.discard).not.toHaveBeenCalled();
        expect(mocks.discardChecked).not.toHaveBeenCalled();
    });
});

describe("PUT /entities/[id] with attachments", () => {
    const put = (body: unknown) =>
        updateEntity(request("PUT", body), params({ id: "e1" }));

    it("applies the delta in the transaction, never through update", async () => {
        mocks.updateWithAttachments.mockResolvedValue({
            status: "updated",
            removed: [file(ID_A)],
        });

        const response = await put({
            name: "new",
            attachments: { add: [ID_B], remove: [ID_A] },
        });

        expect(response.status).toBe(STATUS_OK);
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.updateWithAttachments).toHaveBeenCalledWith(
            expect.objectContaining({
                fields: { name: "new" },
                removeIds: [ID_A],
                add: [file(ID_B)],
            })
        );
        expect(mocks.discard).toHaveBeenCalledWith(ORG, [ID_A]);
        expect(mocks.discardChecked).toHaveBeenCalledWith(ORG, [ID_B]);
    });

    it("lets a removal win and leaves alone what the record already has", async () => {
        await put({ attachments: { add: [ID_A, ID_B], remove: [ID_B] } });

        expect(mocks.promote).toHaveBeenCalledWith(ORG, []);
    });

    it("keeps the plain update when there is no change of files", async () => {
        await put({ name: "new", attachments: {} });

        expect(mocks.update).toHaveBeenCalledWith({ id: "e1", name: "new" });
    });

    it("refuses a body that changes nothing", async () => {
        expect(await answer(await put({ attachments: { add: [] } }))).toEqual([
            STATUS_BAD_REQUEST,
            "VALIDATION_FAILED",
        ]);
    });

    it("refuses an id that is not one the API issues", async () => {
        expect(
            await answer(await put({ attachments: { add: ["../x"] } }))
        ).toEqual([STATUS_BAD_REQUEST, "VALIDATION_FAILED"]);
    });

    it("refuses going past the ceiling before copying", async () => {
        const response = await put({ attachments: { add: ids(MAX_FILES) } });

        expect(await answer(response)).toEqual([
            STATUS_BAD_REQUEST,
            "ATTACHMENT_LIMIT_REACHED",
        ]);
        expect(mocks.promote).not.toHaveBeenCalled();
    });

    it("still saves a record left above a lowered ceiling", async () => {
        mocks.find.mockResolvedValue(
            record(ids(MAX_FILES + FILES_ABOVE_CEILING).map(file))
        );

        const response = await put({
            attachments: { remove: [ids(1)[0]] },
        });

        expect(response.status).toBe(STATUS_OK);
    });

    it.each([
        ["limit-reached", STATUS_BAD_REQUEST, "ATTACHMENT_LIMIT_REACHED"],
        ["not-found", STATUS_NOT_FOUND, "ENTITY_NOT_FOUND"],
    ])("deletes what it created on %s", async (status, http, code) => {
        mocks.updateWithAttachments.mockResolvedValue({ status });

        const response = await put({ attachments: { add: [ID_B] } });

        expect(await answer(response)).toEqual([http, code]);
        expect(mocks.discard).toHaveBeenCalledWith(ORG, [ID_B]);
        expect(mocks.discardChecked).not.toHaveBeenCalled();
    });

    it("refuses an older version and keeps the files the record holds", async () => {
        const unlinkedId = ids(MAX_FILES).at(-1) as string;
        mocks.updateWithAttachments.mockResolvedValue({
            status: "changed",
            linkedIds: [ID_B],
        });

        const response = await put({
            expectedUpdatedAt: "v1",
            attachments: { add: [ID_B, unlinkedId] },
        });

        expect(await answer(response)).toEqual([
            HTTP_STATUS.CONFLICT,
            "RECORD_CHANGED",
        ]);
        expect(mocks.discard).toHaveBeenCalledWith(ORG, [unlinkedId]);
        expect(mocks.discardChecked).not.toHaveBeenCalled();
    });

    it("hands the version to the transaction, outside the written fields", async () => {
        await put({
            name: "new",
            expectedUpdatedAt: "v1",
            attachments: { add: [ID_B] },
        });

        expect(mocks.updateWithAttachments).toHaveBeenCalledWith(
            expect.objectContaining({
                fields: { name: "new" },
                expectedUpdatedAt: "v1",
            })
        );
    });

    it("answers STATUS_UNAVAILABLE without a bucket", async () => {
        mocks.configured.value = false;

        expect(
            await answer(await put({ attachments: { add: [ID_B] } }))
        ).toEqual([STATUS_UNAVAILABLE, "STORAGE_NOT_CONFIGURED"]);
    });
});

describe("impersonation", () => {
    beforeEach(() => {
        mocks.profile.mockImplementation((uid: string) =>
            Promise.resolve({
                id: `p-${uid}`,
                reference_id: uid,
                type: uid === UID ? UserType.ADMIN : UserType.COMMON,
            })
        );
    });

    it("refuses authorizing an upload", async () => {
        const response = await authorize(
            request(
                "POST",
                { contentType: "application/pdf", size: 1 },
                { impersonating: true }
            )
        );

        expect(await answer(response)).toEqual([
            STATUS_FORBIDDEN,
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY",
        ]);
    });

    it("still allows a download", async () => {
        const response = await download(
            request("GET", undefined, { impersonating: true }),
            params({ id: "e1", attachmentId: ID_A })
        );

        expect(response.status).toBe(STATUS_OK);
    });
});
