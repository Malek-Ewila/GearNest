import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";
import { currentUser } from "@/lib/http";
import { safeNextPath } from "@/lib/redirects";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const user = await currentUser(await headers());
  if (user) {
    const { next } = await searchParams;
    redirect(safeNextPath(typeof next === "string" ? next : null, user.role === "staff" ? "/staff" : "/dashboard"));
  }

  return (
    <Suspense>
      <AuthForm mode="sign-up" />
    </Suspense>
  );
}
