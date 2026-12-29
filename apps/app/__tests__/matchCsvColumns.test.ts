import { describe, expect, it } from "vitest";
import { matchCsvColumns } from "@/shared/lib/matchCsvColumns";

const ALIASES = {
    name: ["Nome", "Name"],
    genre: ["Gênero", "Gender"],
};

describe("matchCsvColumns", () => {
    it("ignores accents, case and extra spaces", () => {
        expect(matchCsvColumns([" GENERO ", "nome"], ALIASES)).toEqual({
            name: 1,
            genre: 0,
        });
    });

    it("takes the first of a repeated column and leaves the unknown empty", () => {
        expect(matchCsvColumns(["Name", "name", "Outra"], ALIASES)).toEqual({
            name: 0,
            genre: null,
        });
    });
});
