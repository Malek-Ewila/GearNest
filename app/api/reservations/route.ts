import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { categories, equipment, reservationEvents, reservations } from "@/lib/db/schema";
import { currentUser, errorResponse, fail } from "@/lib/http";
import { getReservationEventsMap } from "@/lib/reservation-queries";

const requestSchema = z
  .object({
    equipmentId: z.number().int().positive(),
    quantity: z.number().int().positive(),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date must be the same as or after the start date.",
    path: ["endDate"],
  })
  .refine((data) => data.startDate >= new Date().toISOString().slice(0, 10), {
    message: "Choose today or a future date.",
    path: ["startDate"],
  });

export async function GET(request: Request) {
  try {
    const user = await currentUser(request.headers);
    if (!user) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
    const rows = await db
      .select({ reservation: reservations, equipmentName: equipment.name, categoryName: categories.name })
      .from(reservations)
      .innerJoin(equipment, eq(reservations.equipmentId, equipment.id))
      .innerJoin(categories, eq(equipment.categoryId, categories.id))
      .where(eq(reservations.memberId, user.id))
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

export async function POST(request: Request) {
  try {
    const user = await currentUser(request.headers);
    if (!user) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
    const input = requestSchema.safeParse(await request.json());
    if (!input.success) {
      return Response.json({ error: input.error.issues[0]?.message ?? "Check the reservation details." }, { status: 400 });
    }
    const item = await db.select().from(equipment).where(eq(equipment.id, input.data.equipmentId)).limit(1);
    if (!item[0] || item[0].archived) fail(404, "Equipment not found.");
    if (input.data.quantity > item[0].quantity) {
      fail(400, "Requested quantity exceeds the total equipment quantity.");
    }
    const [created] = await db
      .insert(reservations)
      .values({ ...input.data, memberId: user.id })
      .$returningId();
    await db.insert(reservationEvents).values({
      reservationId: created.id,
      changedBy: user.id,
      fromStatus: null,
      toStatus: "pending",
      note: "Request submitted.",
    });
    return Response.json({ id: created.id, status: "pending" }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
