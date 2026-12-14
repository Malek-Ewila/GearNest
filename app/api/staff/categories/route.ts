import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { categories, equipment } from "@/lib/db/schema";
import { errorResponse, requireRole } from "@/lib/http";

const categorySchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().optional() });

export async function GET(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try { return Response.json({ items: await db.select().from(categories).orderBy(asc(categories.name)) }); }
  catch (error) { return errorResponse(error); }
}

export async function POST(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const parsed = categorySchema.safeParse(await request.json());
    if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check the category name." }, { status: 400 });
    const existing = await db.select({ id: categories.id }).from(categories).where(eq(categories.name, parsed.data.name)).limit(1);
    if (existing[0]) return Response.json({ error: "A category with that name already exists." }, { status: 409 });
    const [created] = await db.insert(categories).values(parsed.data).$returningId();
    return Response.json({ id: created.id }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request) {
  const authz = await requireRole(request.headers, "staff");
  if ("response" in authz) return authz.response;
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Choose a valid category." }, { status: 400 });
    const references = await db.select({ id: equipment.id }).from(equipment).where(eq(equipment.categoryId, id)).limit(1);
    if (references[0]) return Response.json({ error: "This category still has equipment assigned to it." }, { status: 409 });
    await db.delete(categories).where(eq(categories.id, id));
    return Response.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}
