import { and, count, eq, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { equipment, reservations } from "@/lib/db/schema";
import { errorResponse, requireRole } from "@/lib/http";

export async function GET(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [equipmentCount, pendingCount, checkedOutCount, overdueCount, activeItems] = await Promise.all([
      db.select({ value: count() }).from(equipment).where(eq(equipment.archived, false)),
      db.select({ value: count() }).from(reservations).where(eq(reservations.status, "pending")),
      db.select({ value: count() }).from(reservations).where(eq(reservations.status, "checked_out")),
      db.select({ value: count() }).from(reservations).where(and(eq(reservations.status, "checked_out"), lt(reservations.endDate, today))),
      db.select({ equipmentId: reservations.equipmentId, quantity: count() }).from(reservations).where(eq(reservations.status, "returned")).groupBy(reservations.equipmentId),
    ]);
    const itemIds = activeItems.map((row) => row.equipmentId);
    const names = itemIds.length ? await db.select({ id: equipment.id, name: equipment.name }).from(equipment) : [];
    const nameById = new Map(names.map((row) => [row.id, row.name]));
    return Response.json({
      stats: { equipment: equipmentCount[0]?.value ?? 0, pending: pendingCount[0]?.value ?? 0, checkedOut: checkedOutCount[0]?.value ?? 0, overdue: overdueCount[0]?.value ?? 0 },
      popular: activeItems.map((row) => ({ name: nameById.get(row.equipmentId) ?? "Equipment", uses: row.quantity })).sort((a, b) => b.uses - a.uses).slice(0, 5),
    });
  } catch (error) { return errorResponse(error); }
}
