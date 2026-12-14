import { and, asc, eq, like, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { categories, equipment } from "@/lib/db/schema";
import { availableQuantitiesBatch } from "@/lib/inventory";
import { errorResponse } from "@/lib/http";

const dateParamSchema = z.iso.date();

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const search = params.get("q")?.trim();
    const categoryId = Number(params.get("categoryId"));
    const today = new Date().toISOString().slice(0, 10);
    const from = params.get("from") || today;
    const to = params.get("to") || from;

    if (!dateParamSchema.safeParse(from).success || !dateParamSchema.safeParse(to).success) {
      return Response.json({ error: "Choose valid dates." }, { status: 400 });
    }
    if (to < from) {
      return Response.json({ error: "End date must be the same as or after the start date." }, { status: 400 });
    }

    const conditions = [eq(equipment.archived, false)];
    if (search) conditions.push(or(like(equipment.name, `%${search}%`), like(equipment.description, `%${search}%`))!);
    if (Number.isInteger(categoryId) && categoryId > 0) conditions.push(eq(equipment.categoryId, categoryId));

    const rows = await db
      .select({ item: equipment, categoryName: categories.name })
      .from(equipment)
      .innerJoin(categories, eq(equipment.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(asc(equipment.name));

    const availabilityMap = await availableQuantitiesBatch(
      rows.map(({ item }) => ({ id: item.id, quantity: item.quantity })),
      from,
      to,
    );

    const items = rows.map(({ item, categoryName }) => ({
      ...item,
      categoryName,
      available: availabilityMap.get(item.id) ?? 0,
    }));

    return Response.json({
      items,
      categories: await db.select().from(categories).orderBy(asc(categories.name)),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
