import { Timestamp } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";
import {
    collections as instantCollections,
    patch as normalizeInstants,
} from "../migrations/202609162335-normalize-instants.mjs";
import { patch as fillAuditLevel } from "../migrations/202611271636-fill-audit-levels.mjs";
import { patch as fillSearchTerms } from "../migrations/202612251339-fill-search-terms.mjs";

const ISO = "2026-01-02T03:04:05.000Z";
const AT = Timestamp.fromDate(new Date(ISO));

describe("normalize instants", () => {
    it("covers the collections written before the instants were fixed", () => {
        expect(instantCollections).toEqual(["entity", "user"]);
    });

    it("turns text into Timestamps and fills a missing deletedAt", () => {
        expect(normalizeInstants({ createdAt: ISO, updatedAt: ISO })).toEqual({
            createdAt: AT,
            updatedAt: AT,
            deletedAt: null,
        });
    });

    it("leaves text that is not a date alone", () => {
        expect(
            normalizeInstants({ createdAt: "yesterday", deletedAt: null })
        ).toBeNull();
    });

    it("has nothing to write on a well formed document or a second run", () => {
        const stored = { createdAt: ISO };
        const converted = { ...stored, ...normalizeInstants(stored) };

        expect(normalizeInstants(converted)).toBeNull();
        expect(normalizeInstants({ createdAt: AT, deletedAt: AT })).toBeNull();
    });
});

describe("fill audit levels", () => {
    it("marks an event recorded before levels existed as sensitive, and nothing else", () => {
        expect(
            fillAuditLevel({ action: "user.delete", updatedAt: AT })
        ).toEqual({ level: "sensitive" });
    });

    it("leaves an event that already has a level untouched", () => {
        expect(fillAuditLevel({ level: "info" })).toBeNull();
        expect(fillAuditLevel({ level: "sensitive" })).toBeNull();
    });

    it("changes nothing on a second run", () => {
        const stored = { action: "user.update" };
        const converted = { ...stored, ...fillAuditLevel(stored) };

        expect(fillAuditLevel(converted)).toBeNull();
    });
});

describe("fill search terms", () => {
    const patch = (data: Record<string, unknown>) =>
        fillSearchTerms(data, "entity");

    it("writes only the terms of a record that has none", () => {
        expect(patch({ name: "Sá", updatedAt: AT })).toEqual({
            searchTerms: ["s", "sa"],
        });
    });

    it("has nothing to write on a second run", () => {
        const data = { name: "Sá" };

        expect(patch({ ...data, ...patch(data) })).toBeNull();
    });

    it("rewrites stale terms", () => {
        expect(patch({ name: "Bia", searchTerms: ["a", "an", "ana"] })).toEqual(
            { searchTerms: ["b", "bi", "bia"] }
        );
    });

    it("gives a record without a string field an empty list once", () => {
        expect(patch({ name: null })).toEqual({ searchTerms: [] });
        expect(patch({ name: null, searchTerms: [] })).toBeNull();
    });
});
