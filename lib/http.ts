import { auth } from "@/lib/auth";

export type AppRole = "member" | "staff";

export async function currentUser(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;
  return session.user as typeof session.user & { role: AppRole };
}

export async function requireRole(headers: Headers, role?: AppRole) {
  const user = await currentUser(headers);
  if (!user) return { response: Response.json({ error: "Please sign in to continue." }, { status: 401 }) } as const;
  if (role && user.role !== role) return { response: Response.json({ error: "You do not have access to this action." }, { status: 403 }) } as const;
  return { user } as const;
}

export function errorResponse(error: unknown, fallback = "Something went wrong.") {
  if (error instanceof Error && error.message.startsWith("APP:")) {
    const [status, ...message] = error.message.slice(4).split(":");
    return Response.json({ error: message.join(":") }, { status: Number(status) || 400 });
  }
  console.error(error);
  return Response.json({ error: fallback }, { status: 500 });
}

export function fail(status: number, message: string): never {
  throw new Error(`APP:${status}:${message}`);
}

export function parsePositiveInt(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
