import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { errorResponse, parsePositiveInt, requireRole } from "@/lib/http";

const schema = z.object({ name: z.string().trim().min(2).max(120) });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const { id } = await context.params;
    const categoryId = parsePositiveInt(id);
    if (!categoryId) return Response.json({ error: "Category not found." }, { status: 404 });

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) {
      return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the category details." }, { status: 400 });
    }
    const existing = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, categoryId)).limit(1);
    if (!existing[0]) return Response.json({ error: "Category not found." }, { status: 404 });

    const duplicate = await db
      .select({ id: categories.id })
      .from(categories)
      .where(and(eq(categories.name, parsed.data.name), ne(categories.id, categoryId)))
      .limit(1);
    if (duplicate[0]) return Response.json({ error: "A category with that name already exists." }, { status: 409 });

    await db.update(categories).set(parsed.data).where(eq(categories.id, categoryId));
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
