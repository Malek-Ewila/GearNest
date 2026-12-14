import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Create an account" };
export default function SignUpPage() { return <Suspense><AuthForm mode="sign-up" /></Suspense>; }
