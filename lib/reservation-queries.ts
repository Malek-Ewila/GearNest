import { asc, inArray, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { reservationEvents, users } from "@/lib/db/schema";

export interface ReservationEventView {
  id: number;
  reservationId: number;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: Date;
  actorName: string;
  actorRole: string;
}

/**
 * Fetches chronological status history events grouped by reservationId.
 */
export async function getReservationEventsMap(reservationIds: number[]): Promise<Map<number, ReservationEventView[]>> {
  const map = new Map<number, ReservationEventView[]>();
  if (!reservationIds.length) return map;

  const rows = await db
    .select({
      id: reservationEvents.id,
      reservationId: reservationEvents.reservationId,
      fromStatus: reservationEvents.fromStatus,
      toStatus: reservationEvents.toStatus,
      note: reservationEvents.note,
      createdAt: reservationEvents.createdAt,
      actorName: users.name,
      actorRole: users.role,
    })
    .from(reservationEvents)
    .innerJoin(users, eq(reservationEvents.changedBy, users.id))
    .where(inArray(reservationEvents.reservationId, reservationIds))
    .orderBy(asc(reservationEvents.createdAt), asc(reservationEvents.id));

  for (const row of rows) {
    const list = map.get(row.reservationId) ?? [];
    list.push(row);
    map.set(row.reservationId, list);
  }
  return map;
}
