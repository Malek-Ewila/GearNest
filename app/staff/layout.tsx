import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/http";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser(await headers());
  if (!user) redirect("/sign-in");
  if (user.role !== "staff") redirect("/dashboard");
  return children;
}
