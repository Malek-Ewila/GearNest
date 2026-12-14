import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { equipment, reservationEvents, reservations } from "@/lib/db/schema";
import { fail } from "@/lib/http";
import { availableQuantityForEquipment } from "@/lib/inventory";

export type StaffReservationAction = "approve" | "reject" | "checkout" | "return";
export type ReservationAction = StaffReservationAction | "cancel";

const ACTION_RULES: Record<
  ReservationAction,
  { requiredStatus: string; nextStatus: "approved" | "rejected" | "cancelled" | "checked_out" | "returned"; errorMessage: string }
> = {
  approve: {
    requiredStatus: "pending",
    nextStatus: "approved",
    errorMessage: "Only pending requests can be approved.",
  },
  reject: {
    requiredStatus: "pending",
    nextStatus: "rejected",
    errorMessage: "Only pending requests can be declined.",
  },
  cancel: {
    requiredStatus: "pending",
    nextStatus: "cancelled",
    errorMessage: "Only pending requests can be cancelled.",
  },
  checkout: {
    requiredStatus: "approved",
    nextStatus: "checked_out",
    errorMessage: "Only approved reservations can be checked out.",
  },
  return: {
    requiredStatus: "checked_out",
    nextStatus: "returned",
    errorMessage: "Equipment must be checked out before it can be returned.",
  },
};

export async function changeReservationStatus(
  id: number,
  actorId: string,
  action: ReservationAction,
  note?: string,
) {
  const cleanNote = note?.trim() ? note.trim() : null;

  return db.transaction(async (tx) => {
    const reservationRows = await tx
      .select()
      .from(reservations)
      .where(eq(reservations.id, id))
      .for("update")
      .limit(1);
    const reservation = reservationRows[0];
    if (!reservation) fail(404, "Reservation not found.");

    if (action === "cancel" && reservation.memberId !== actorId) {
      fail(403, "You can only cancel your own reservation requests.");
    }

    const rule = ACTION_RULES[action];

    if (action === "approve") {
      const lockedEquipment = await tx
        .select()
        .from(equipment)
        .where(eq(equipment.id, reservation.equipmentId))
        .for("update");
      const item = lockedEquipment[0];
      if (!item || item.archived) fail(409, "This equipment is no longer available.");
      if (reservation.status !== rule.requiredStatus) fail(409, rule.errorMessage);

      const remaining = await availableQuantityForEquipment(
        tx,
        reservation.equipmentId,
        item.quantity,
        reservation.startDate,
        reservation.endDate,
        id,
      );
      if (remaining < reservation.quantity) {
        fail(
          409,
          `Not enough equipment is available for these dates. Available quantity: ${Math.max(remaining, 0)}.`,
        );
      }
    } else if (reservation.status !== rule.requiredStatus) {
      fail(409, rule.errorMessage);
    }

    const now = new Date();
    await tx
      .update(reservations)
      .set({
        status: rule.nextStatus,
        ...(action === "checkout" ? { checkedOutAt: now } : {}),
        ...(action === "return" ? { returnedAt: now } : {}),
      })
      .where(eq(reservations.id, id));

    const eventNote =
      cleanNote ??
      (action === "return" && reservation.endDate < now.toISOString().slice(0, 10)
        ? "Returned after the due date."
        : action === "cancel"
          ? "Cancelled by member."
          : null);

    await tx.insert(reservationEvents).values({
      reservationId: id,
      changedBy: actorId,
      fromStatus: reservation.status,
      toStatus: rule.nextStatus,
      note: eventNote,
    });

    return { ...reservation, status: rule.nextStatus };
  });
}
