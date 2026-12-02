// Pure helper for Firestore write batches (limit 500 writes; we stay at 450, architecture §3).

/** Max writes per `writeBatch` in the member-delete cascade (REQ-012, BR-08). */
export const BATCH_LIMIT = 450;

/** Splits `items` into consecutive chunks of at most `size`. Returns [] for an empty input. */
export function chunk<T>(items: readonly T[], size: number = BATCH_LIMIT): T[][] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("chunk size must be a positive integer");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
