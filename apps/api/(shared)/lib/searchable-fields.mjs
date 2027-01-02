/**
 * Which fields of each collection the list search reads. A collection listed here also
 * needs its `array-contains` composite index in `firestore.indexes.json`, and records
 * stored before that only get their terms from `migrate --rerun` of the search terms migration.
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const SEARCHABLE_FIELDS = { entity: ["name"] };
