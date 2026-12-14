import { and, eq, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { equipment, reservations } from "@/lib/db/schema";
import { computeAvailableQuantity, type InventoryCommitment } from "@/lib/inventory-math";

export { computeAvailableQuantity, parseIsoDateDay, type InventoryCommitment } from "@/lib/inventory-math";

type DbExecutor = Pick<typeof db, "select">;

export async function availableQuantityForEquipment(
  executor: DbExecutor,
  equipmentId: number,
  totalQuantity: number,
  startDate: string,
  endDate: string,
  excludeReservationId?: number,
): Promise<number> {
  if (totalQuantity <= 0 || endDate < startDate) return 0;

  const rows = await executor
    .select({
      id: reservations.id,
      quantity: reservations.quantity,
      startDate: reservations.startDate,
      endDate: reservations.endDate,
      status: reservations.status,
      returnedAt: reservations.returnedAt,
    })
    .from(reservations)
    .where(
      and(
        eq(reservations.equipmentId, equipmentId),
        or(
          eq(reservations.status, "approved"),
          and(eq(reservations.status, "checked_out"), isNull(reservations.returnedAt)),
        ),
      ),
    );

  const filtered = excludeReservationId
    ? rows.filter((row) => row.id !== excludeReservationId)
    : rows;

  return computeAvailableQuantity(totalQuantity, filtered, startDate, endDate);
}

export async function availableQuantity(
  equipmentId: number,
  startDate: string,
  endDate: string,
): Promise<number> {
  if (endDate < startDate) return 0;
  const item = await db
    .select({ quantity: equipment.quantity, archived: equipment.archived })
    .from(equipment)
    .where(eq(equipment.id, equipmentId))
    .limit(1);
  if (!item[0] || item[0].archived) return 0;
  return availableQuantityForEquipment(db, equipmentId, item[0].quantity, startDate, endDate);
}

/**
 * Batch-computes availability for multiple equipment items in two queries total
 * instead of N+1 queries on catalog listing.
 */
export async function availableQuantitiesBatch(
  items: Array<{ id: number; quantity: number }>,
  startDate: string,
  endDate: string,
): Promise<Map<number, number>> {
  const result = new Map<number, number>();
  if (!items.length || endDate < startDate) {
    for (const item of items) result.set(item.id, 0);
    return result;
  }

  const ids = items.map((item) => item.id);
  const rows = await db
    .select({
      equipmentId: reservations.equipmentId,
      quantity: reservations.quantity,
      startDate: reservations.startDate,
      endDate: reservations.endDate,
      status: reservations.status,
      returnedAt: reservations.returnedAt,
    })
    .from(reservations)
    .where(
      and(
        inArray(reservations.equipmentId, ids),
        or(
          eq(reservations.status, "approved"),
          and(eq(reservations.status, "checked_out"), isNull(reservations.returnedAt)),
        ),
      ),
    );

  const byEquipment = new Map<number, InventoryCommitment[]>();
  for (const row of rows) {
    const list = byEquipment.get(row.equipmentId) ?? [];
    list.push(row);
    byEquipment.set(row.equipmentId, list);
  }

  const today = new Date().toISOString().slice(0, 10);
  for (const item of items) {
    const commitments = byEquipment.get(item.id) ?? [];
    result.set(item.id, computeAvailableQuantity(item.quantity, commitments, startDate, endDate, today));
  }
  return result;
}
