import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories, equipment, reservations, users } from "@/lib/db/schema";
import { errorResponse, requireRole } from "@/lib/http";
import { getReservationEventsMap } from "@/lib/reservation-queries";

export async function GET(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const rows = await db
      .select({
        reservation: reservations,
        equipmentName: equipment.name,
        categoryName: categories.name,
        memberName: users.name,
        memberEmail: users.email,
      })
      .from(reservations)
      .innerJoin(equipment, eq(reservations.equipmentId, equipment.id))
      .innerJoin(categories, eq(equipment.categoryId, categories.id))
      .innerJoin(users, eq(reservations.memberId, users.id))
      .orderBy(desc(reservations.createdAt), desc(reservations.id));

    const eventsMap = await getReservationEventsMap(rows.map((row) => row.reservation.id));
    return Response.json({
      items: rows.map((row) => ({
        ...row,
        events: eventsMap.get(row.reservation.id) ?? [],
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
