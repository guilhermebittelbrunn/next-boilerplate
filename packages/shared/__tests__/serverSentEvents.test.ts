import { describe, expect, it, vi } from "vitest";
import { readServerSentData } from "../utils/helpers/serverSentEvents";

const encoder = new TextEncoder();

function streamOf(chunks: Uint8Array[], cancel?: () => void) {
    return new ReadableStream<Uint8Array>({
        start(controller) {
            for (const chunk of chunks) {
                controller.enqueue(chunk);
            }
            controller.close();
        },
        cancel,
    });
}

async function read(body: ReadableStream<Uint8Array>): Promise<string[]> {
    const events: string[] = [];
    for await (const data of readServerSentData(body)) {
        events.push(data);
    }
    return events;
}

describe("readServerSentData", () => {
    it("reads the same events wherever the stream is cut, inside a character included", async () => {
        const bytes = encoder.encode(
            'data: {"t":"ação 🎉"}\n\ndata: segundo\n\n'
        );

        for (let cut = 1; cut < bytes.length; cut += 1) {
            const events = await read(
                streamOf([bytes.slice(0, cut), bytes.slice(cut)])
            );

            expect(events, `cut at ${cut}`).toEqual([
                '{"t":"ação 🎉"}',
                "segundo",
            ]);
        }
    });

    it.each([
        ["CRLF", "data: um\r\n\r\ndata: dois\r\n\r\n", ["um", "dois"]],
        ["no space after the colon", "data:um\n\n", ["um"]],
        [
            "comments and other fields",
            ": ping\nevent: delta\ndata: um\nid: 1\n\n: ping\n\n",
            ["um"],
        ],
        [
            "an event with two data lines",
            "data: um\ndata: dois\n\n",
            ["um\ndois"],
        ],
        ["no closing blank line", "data: um", ["um"]],
    ])("handles %s", async (_label, text, expected) => {
        expect(await read(streamOf([encoder.encode(text)]))).toEqual(expected);
    });

    it("cancels the stream when the consumer stops early", async () => {
        const cancel = vi.fn();
        const body = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(encoder.encode("data: um\n\n"));
            },
            cancel,
        });

        for await (const _data of readServerSentData(body)) {
            break;
        }

        expect(cancel).toHaveBeenCalledTimes(1);
    });
});
