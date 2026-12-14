import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { equipment } from "@/lib/db/schema";
import { errorResponse, parsePositiveInt, requireRole } from "@/lib/http";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(180),
  categoryId: z.number().int().positive(),
  description: z.string().trim().min(10),
  usageGuidelines: z.string().trim().optional(),
  quantity: z.number().int().min(1),
  imageUrl: z.string().url().optional().or(z.literal("")),
  archived: z.boolean().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const { id } = await context.params;
    const equipmentId = parsePositiveInt(id);
    if (!equipmentId) return Response.json({ error: "Equipment not found." }, { status: 404 });

    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the equipment details." }, { status: 400 });
    }
    const existing = await db.select().from(equipment).where(eq(equipment.id, equipmentId)).limit(1);
    if (!existing[0]) return Response.json({ error: "Equipment not found." }, { status: 404 });
    await db.update(equipment).set(parsed.data).where(eq(equipment.id, equipmentId));
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const { id } = await context.params;
    const equipmentId = parsePositiveInt(id);
    if (!equipmentId) return Response.json({ error: "Equipment not found." }, { status: 404 });

    const existing = await db.select().from(equipment).where(eq(equipment.id, equipmentId)).limit(1);
    if (!existing[0]) return Response.json({ error: "Equipment not found." }, { status: 404 });
    await db.update(equipment).set({ archived: true }).where(eq(equipment.id, equipmentId));
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
