/**
 * Keeps the order and closes a batch at whichever limit comes first. Bytes are those of
 * each item as JSON; an item larger than the cap still goes, alone.
 */
export function splitIntoBatches<Item>(
    items: Item[],
    { maxItems, maxBytes }: { maxItems: number; maxBytes: number }
): Item[][] {
    const encoder = new TextEncoder();
    const batches: Item[][] = [];
    let batch: Item[] = [];
    let bytes = 0;

    for (const item of items) {
        // One more byte for the comma between items.
        const size = encoder.encode(JSON.stringify(item)).length + 1;
        if (
            batch.length > 0 &&
            (batch.length >= maxItems || bytes + size > maxBytes)
        ) {
            batches.push(batch);
            batch = [];
            bytes = 0;
        }
        batch.push(item);
        bytes += size;
    }

    if (batch.length > 0) {
        batches.push(batch);
    }
    return batches;
}
