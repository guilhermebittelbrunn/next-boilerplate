import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { sessionRepository } = await import(
    "@/(shared)/repositories/session.repository"
);

const UID = `emu-new-device-${randomUUID()}`;
const KEY = "1790500000";
const firstContact = () =>
    sessionRepository.createSeen({
        uid: UID,
        sessionKey: KEY,
        at: new Date(),
        device: { browser: "Chrome", os: "Windows", deviceType: "desktop" },
        revokedAt: null,
        newDeviceCheckRequired: true,
    });
const claim = () => sessionRepository.claimNewDeviceCheck(UID, KEY, new Date());

afterAll(async () => {
    await sessionRepository.purgeAllByUid(UID);
});

describe("new device claim against the Firestore emulator", () => {
    it("has one winner, and a late first contact does not reopen it", async () => {
        await firstContact();

        const outcomes = await Promise.all([claim(), claim()]);
        await firstContact();

        expect(outcomes.sort()).toEqual([false, true]);
        expect(await claim()).toBe(false);
    });
});
