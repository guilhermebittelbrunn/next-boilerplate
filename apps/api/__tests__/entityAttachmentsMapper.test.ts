import { describe, expect, it } from "vitest";
import { entityMapper } from "@/(shared)/mappers/entity.mapper";

const ITEM = {
    id: "a",
    name: "a.pdf",
    contentType: "application/pdf",
    size: 3,
};

describe("entity mapper · attachments", () => {
    it.each([undefined, null, "x", {}])(
        "reads %j as an empty list",
        (attachments) => {
            expect(
                entityMapper.toDTO({ id: "1", attachments }).attachments
            ).toEqual([]);
        }
    );

    it("drops an item without an identity", () => {
        const dto = entityMapper.toDTO({
            id: "1",
            attachments: [ITEM, { name: "no-id" }, null],
        });

        expect(dto.attachments).toEqual([ITEM]);
    });

    it("persists the list", () => {
        expect(entityMapper.toPersistence({ attachments: [ITEM] })).toEqual({
            attachments: [ITEM],
        });
    });
});
