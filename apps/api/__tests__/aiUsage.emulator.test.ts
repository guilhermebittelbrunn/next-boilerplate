import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { aiUsageRepository } = await import(
    "@/(shared)/repositories/ai-usage.repository"
);

const RUN_ID = randomUUID();
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const NOON = new Date("2026-12-23T12:00:00.000Z");
const NEXT_DAY = new Date("2026-12-24T00:00:01.000Z");
const SECONDS_TO_MIDNIGHT = 43_200;

const usedUserIds: string[] = [];

function userId(label: string): string {
    const id = `emu-ai-${label}-${RUN_ID}`;
    usedUserIds.push(id);
    return id;
}

afterAll(async () => {
    await Promise.all(
        usedUserIds.map((id) => aiUsageRepository.purgeByUserId(id))
    );
});

describe("teto diário de IA contra o emulador do Firestore", () => {
    it(
        "duas tentativas simultâneas na última vaga: só uma passa",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const id = userId(`race-${round}`);
                const attempt = () =>
                    aiUsageRepository.consume({
                        userId: id,
                        limit: 1,
                        now: NOON,
                    });

                const results = await Promise.all([attempt(), attempt()]);

                expect(
                    results.filter((result) => result.ok),
                    `rodada ${round}`
                ).toHaveLength(1);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("recusa até a meia-noite UTC e zera no dia seguinte", async () => {
        const id = userId("day");
        const input = { userId: id, limit: 1 };
        await aiUsageRepository.consume({ ...input, now: NOON });

        expect(
            await aiUsageRepository.consume({ ...input, now: NOON })
        ).toEqual({ ok: false, retryAfterSeconds: SECONDS_TO_MIDNIGHT });
        expect(
            await aiUsageRepository.consume({ ...input, now: NEXT_DAY })
        ).toEqual({ ok: true });
    });

    it("apagar quem nunca usou não falha", async () => {
        await expect(
            aiUsageRepository.purgeByUserId(userId("never"))
        ).resolves.toBeUndefined();
    });
});
