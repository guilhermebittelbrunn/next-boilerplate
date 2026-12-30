import { createHash, randomUUID } from "node:crypto";
import { UserType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { userInvitationRepository } = await import(
    "@/(shared)/repositories/user-invitation.repository"
);

const RUN_ID = randomUUID();
const DAY_MS = 86_400_000;
const SECOND_MS = 1000;
const RESEND_COOLDOWN_MS = 60_000;
const RACERS = 5;
const usedIds = new Set<string>();

const sha256 = (value: string) =>
    createHash("sha256").update(value).digest("hex");

const collection = () => getFirestoreAdmin().collection("userInvitation");

const addressOf = (label: string) => `emu-${label}-${RUN_ID}@example.com`;

async function issue(
    label: string,
    options: { now?: Date; expiresAt?: Date; resendNotBefore?: Date } = {}
) {
    const email = addressOf(label);
    const id = sha256(`user:${email}`);
    usedIds.add(id);
    const tokenHash = sha256(randomUUID());
    const now = options.now ?? new Date();
    const outcome = await userInvitationRepository.issue({
        id,
        email,
        displayName: "Pessoa de Teste",
        type: UserType.COMMON,
        tokenHash,
        now,
        expiresAt: options.expiresAt ?? new Date(now.getTime() + DAY_MS),
        resendNotBefore:
            options.resendNotBefore ??
            new Date(now.getTime() - RESEND_COOLDOWN_MS),
    });
    return { id, email, tokenHash, outcome };
}

const consume = (tokenHash: string) =>
    userInvitationRepository.consumeByTokenHash(tokenHash, new Date());

afterAll(async () => {
    await Promise.all([...usedIds].map((id) => collection().doc(id).delete()));
});

describe("userInvitation no Firestore", () => {
    it("entrega o convite a um só de vários aceites simultâneos e o apaga", async () => {
        const { id, tokenHash } = await issue("race");

        const results = await Promise.all(
            Array.from({ length: RACERS }, () => consume(tokenHash))
        );

        expect(results.filter(Boolean)).toHaveLength(1);
        expect((await collection().doc(id).get()).exists).toBe(false);
        expect(await consume(tokenHash)).toBeNull();
    });

    it("grava as datas como Timestamp para a política de TTL", async () => {
        const { id } = await issue("ttl");

        const data = (await collection().doc(id).get()).data();

        expect(typeof data?.expiresAt?.toDate).toBe("function");
        expect(typeof data?.lastSentAt?.toDate).toBe("function");
    });

    it("não consome convite vencido", async () => {
        const { tokenHash } = await issue("expired", {
            expiresAt: new Date(Date.now() - SECOND_MS),
        });

        expect(await consume(tokenHash)).toBeNull();
    });

    it("recusa o reenvio dentro da espera e mantém o link anterior", async () => {
        const first = await issue("cooldown");
        const second = await issue("cooldown");

        expect(second.outcome.status).toBe("recently-sent");
        expect(await consume(second.tokenHash)).toBeNull();
        expect(await consume(first.tokenHash)).not.toBeNull();
    });

    it("reemitir invalida o hash anterior", async () => {
        const first = await issue("reissue");
        const second = await issue("reissue", { resendNotBefore: new Date() });

        expect(second.outcome.status).toBe("issued");
        expect(await consume(first.tokenHash)).toBeNull();
        expect(await consume(second.tokenHash)).not.toBeNull();
    });

    it("cancelar vale na hora e só uma vez", async () => {
        const { id, tokenHash } = await issue("cancel");

        expect(await userInvitationRepository.cancel(id)).toBe(true);
        expect(await consume(tokenHash)).toBeNull();
        expect(await userInvitationRepository.cancel(id)).toBe(false);
    });

    it("cancelar contra aceitar tem um único vencedor", async () => {
        const { id, tokenHash } = await issue("cancel-race");

        const [cancelled, consumed] = await Promise.all([
            userInvitationRepository.cancel(id),
            consume(tokenHash),
        ]);

        expect(Number(cancelled) + Number(consumed !== null)).toBe(1);
        expect((await collection().doc(id).get()).exists).toBe(false);
    });

    it("devolve o convite consumido com o mesmo link e datas em Timestamp", async () => {
        const { id, tokenHash } = await issue("reinstate");
        const spent = await consume(tokenHash);
        if (!spent) {
            throw new Error("invitation was not consumed");
        }

        await userInvitationRepository.reinstate(spent);

        const data = (await collection().doc(id).get()).data();
        expect(typeof data?.expiresAt?.toDate).toBe("function");
        expect(await consume(tokenHash)).not.toBeNull();
    });

    it("a devolução não sobrescreve um convite mais novo", async () => {
        const first = await issue("stale-reinstate");
        const spent = await consume(first.tokenHash);
        if (!spent) {
            throw new Error("invitation was not consumed");
        }
        const second = await issue("stale-reinstate");

        await userInvitationRepository.reinstate(spent);

        expect(await consume(first.tokenHash)).toBeNull();
        expect(await consume(second.tokenHash)).not.toBeNull();
    });

    it("a exclusão por e-mail remove o convite daquele endereço", async () => {
        const { email, tokenHash } = await issue("purge");

        expect(await userInvitationRepository.purgeByEmail(email)).toBe(1);
        expect(await consume(tokenHash)).toBeNull();
    });
});
