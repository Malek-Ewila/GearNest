import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { categories, equipment } from "@/lib/db/schema";
import { errorResponse, requireRole } from "@/lib/http";

const itemSchema = z.object({
  name: z.string().trim().min(2).max(180), categoryId: z.number().int().positive(),
  description: z.string().trim().min(10), usageGuidelines: z.string().trim().optional(),
  quantity: z.number().int().min(1), imageUrl: z.string().url().optional().or(z.literal("")),
});

export async function GET(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const rows = await db.select({ item: equipment, categoryName: categories.name }).from(equipment)
      .innerJoin(categories, eq(equipment.categoryId, categories.id)).orderBy(asc(equipment.name));
    return Response.json({ items: rows });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const parsed = itemSchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the equipment details." }, { status: 400 });
    const category = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, parsed.data.categoryId)).limit(1);
    if (!category[0]) return Response.json({ error: "Choose a valid category." }, { status: 400 });
    const [created] = await db.insert(equipment).values(parsed.data).$returningId();
    return Response.json({ id: created.id }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}
