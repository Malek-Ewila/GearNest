import { z } from "zod";
import { changeReservationStatus, type StaffReservationAction } from "@/lib/reservations";
import { errorResponse, parsePositiveInt, requireRole } from "@/lib/http";

const actionSchema = z.object({
  action: z.enum(["approve", "reject", "checkout", "return"]),
  note: z.string().trim().max(500).optional(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const { id } = await context.params;
    const reservationId = parsePositiveInt(id);
    if (!reservationId) return Response.json({ error: "Reservation not found." }, { status: 404 });

    const parsed = actionSchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: "Choose a valid reservation action." }, { status: 400 });

    const item = await changeReservationStatus(
      reservationId,
      authz.user.id,
      parsed.data.action as StaffReservationAction,
      parsed.data.note,
    );
    return Response.json({ item });
  } catch (error) {
    return errorResponse(error, "Could not update the reservation.");
  }
}
