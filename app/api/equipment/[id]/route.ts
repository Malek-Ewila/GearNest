import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories, equipment } from "@/lib/db/schema";
import { availableQuantity } from "@/lib/inventory";
import { errorResponse, parsePositiveInt } from "@/lib/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const equipmentId = parsePositiveInt(id);
    if (!equipmentId) return Response.json({ error: "Equipment not found." }, { status: 404 });

    const result = await db
      .select({ item: equipment, categoryName: categories.name })
      .from(equipment)
      .innerJoin(categories, eq(equipment.categoryId, categories.id))
      .where(eq(equipment.id, equipmentId))
      .limit(1);

    if (!result[0] || result[0].item.archived) {
      return Response.json({ error: "Equipment not found." }, { status: 404 });
    }
    const { item, categoryName } = result[0];
    const today = new Date().toISOString().slice(0, 10);
    return Response.json({
      item: {
        ...item,
        categoryName,
        available: await availableQuantity(item.id, today, today),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
