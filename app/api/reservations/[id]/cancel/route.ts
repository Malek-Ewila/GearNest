import { currentUser, errorResponse, parsePositiveInt } from "@/lib/http";
import { changeReservationStatus } from "@/lib/reservations";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await currentUser(request.headers);
    if (!user) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await context.params;
    const reservationId = parsePositiveInt(id);
    if (!reservationId) return Response.json({ error: "Reservation not found." }, { status: 404 });

    const item = await changeReservationStatus(reservationId, user.id, "cancel");
    return Response.json({ item });
  } catch (error) {
    return errorResponse(error, "Could not cancel the reservation.");
  }
}
