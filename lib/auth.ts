import "server-only";
import { db } from "@/lib/db";
import { createAuth } from "@/lib/auth-core";

export const auth = createAuth(db);
