import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { schemas } from "../codebase.mjs";
import { diagnose } from "../diagnose.mjs";
import { PLATFORM_VARIABLES, VARIABLES } from "../rules.mjs";
import { APPS, exampleEnvs, exampleFile } from "./examples.mjs";

const DECLARATION = /^[A-Z][A-Z0-9_]*(?==)/gm;

const known = new Set(
    APPS.flatMap((app) => [
        ...(readFileSync(exampleFile(app), "utf8").match(DECLARATION) ?? []),
        ...schemas[app].flatMap((shape) => Object.keys(shape)),
    ])
);

describe("the variable table", () => {
    it("classifies every name of the examples and the schemas", () => {
        const unknown = [...known].filter(
            (name) => !(name in VARIABLES || PLATFORM_VARIABLES.has(name))
        );

        assert.deepEqual(
            unknown,
            [],
            `add to scripts/env-doctor/rules.mjs: ${unknown.join(", ")}`
        );
    });

    it("keeps no name the repo no longer has", () => {
        const stale = Object.keys(VARIABLES).filter((name) => !known.has(name));

        assert.deepEqual(stale, []);
    });
});

describe("the example files", () => {
    const errors = (options) =>
        diagnose(exampleEnvs(), options).filter(
            (issue) => issue.level === "erro"
        );

    it("have no error in development", () => {
        assert.deepEqual(errors(), []);
    });

    it("are refused in production", () => {
        assert.notEqual(errors({ production: true }).length, 0);
    });
});
