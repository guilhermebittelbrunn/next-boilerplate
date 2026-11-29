import { describe, expect, it } from "vitest";
import {
    decodeSecondFactorKey,
    secondFactorKeyState,
} from "@/(shared)/lib/second-factor-key-format";

const KEY_BYTES = 32;
const VALID = Buffer.alloc(KEY_BYTES, 1).toString("base64");

describe("secondFactorKeyState", () => {
    it.each([
        [undefined, "absent"],
        ["", "absent"],
        ["   ", "absent"],
        [VALID, "valid"],
        [`  ${VALID}\n`, "valid"],
        [Buffer.alloc(KEY_BYTES - 1, 1).toString("base64"), "malformed"],
        [Buffer.alloc(KEY_BYTES + 1, 1).toString("base64"), "malformed"],
        ["fora do alfabeto!", "malformed"],
    ])("%j é %s", (raw, state) => {
        expect(secondFactorKeyState(raw)).toBe(state);
    });
});

describe("decodeSecondFactorKey", () => {
    it("devolve os 32 bytes da chave válida, sem os espaços em volta", () => {
        expect(decodeSecondFactorKey(` ${VALID} `)).toEqual(
            Buffer.alloc(KEY_BYTES, 1)
        );
    });

    it("devolve null para o que não é chave", () => {
        expect(decodeSecondFactorKey(undefined)).toBeNull();
        expect(decodeSecondFactorKey("abc")).toBeNull();
    });
});
