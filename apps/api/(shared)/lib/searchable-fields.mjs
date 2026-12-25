/**
 * Which fields of each collection the list search reads. A collection listed here also
 * needs its `array-contains` composite index in `firestore.indexes.json`.
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const SEARCHABLE_FIELDS = { entity: ["name"] };
