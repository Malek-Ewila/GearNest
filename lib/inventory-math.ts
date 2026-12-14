export interface InventoryCommitment {
  quantity: number;
  startDate: string;
  endDate: string;
  status: string;
  returnedAt?: Date | string | null;
}

const MS_PER_DAY = 86_400_000;

export function parseIsoDateDay(isoDate: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) throw new Error(`Invalid ISO date: ${isoDate}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/**
 * Computes the minimum available quantity across every day in [rangeStart, rangeEnd]
 * using a sweep-line over active commitments.
 */
export function computeAvailableQuantity(
  totalQuantity: number,
  commitments: InventoryCommitment[],
  rangeStart: string,
  rangeEnd: string,
  today: string = new Date().toISOString().slice(0, 10),
): number {
  if (totalQuantity <= 0 || rangeEnd < rangeStart) return 0;

  const rStart = parseIsoDateDay(rangeStart);
  const rEnd = parseIsoDateDay(rangeEnd);
  const todayDay = parseIsoDateDay(today);

  const deltas = new Map<number, number>();
  const addDelta = (day: number, delta: number) => {
    deltas.set(day, (deltas.get(day) ?? 0) + delta);
  };

  for (const row of commitments) {
    if (row.quantity <= 0) continue;

    let cStart: number;
    let cEnd: number;

    if (row.status === "approved") {
      cStart = parseIsoDateDay(row.startDate);
      cEnd = parseIsoDateDay(row.endDate);
    } else if (row.status === "checked_out" && !row.returnedAt) {
      const startDay = parseIsoDateDay(row.startDate);
      const endDay = parseIsoDateDay(row.endDate);
      cStart = Math.min(startDay, todayDay);
      // Overdue unreturned gear has an unknown return date, so it blocks through the queried window.
      cEnd = endDay < todayDay ? Math.max(rEnd, todayDay) : endDay;
    } else {
      continue;
    }

    if (cEnd < rStart || cStart > rEnd) continue;

    const clampedStart = Math.max(cStart, rStart);
    const clampedEnd = Math.min(cEnd, rEnd);
    addDelta(clampedStart, row.quantity);
    if (clampedEnd < rEnd) {
      addDelta(clampedEnd + 1, -row.quantity);
    }
  }

  const sortedDays = Array.from(deltas.keys()).sort((a, b) => a - b);
  let active = 0;
  let peakCommitted = 0;
  for (const day of sortedDays) {
    active += deltas.get(day) ?? 0;
    if (active > peakCommitted) peakCommitted = active;
  }

  return Math.max(0, totalQuantity - peakCommitted);
}
