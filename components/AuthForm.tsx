"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Box, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isSignUp = mode === "sign-up";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const result = isSignUp
      ? await authClient.signUp.email({ name, email, password, callbackURL: "/dashboard" })
      : await authClient.signIn.email({ email, password, callbackURL: next || "/dashboard" });
    if (result.error) { setError(result.error.message ?? "We couldn’t complete that request."); setBusy(false); return; }
    const user = result.data?.user as { role?: string } | undefined;
    window.location.assign(isSignUp ? "/dashboard" : next || (user?.role === "staff" ? "/staff" : "/dashboard"));
  }

  return <main className="grid min-h-[calc(100vh-145px)] items-center py-10">
    <div className="page-wrap grid max-w-[1000px] items-stretch gap-6 lg:grid-cols-[.95fr_1.05fr]">
      <section className="relative hidden min-h-[570px] overflow-hidden rounded-[30px] bg-[#214c36] p-9 text-white lg:flex lg:flex-col lg:justify-between"><div className="absolute -right-32 -top-20 size-[370px] rounded-full border border-white/10" /><div className="absolute -right-12 top-16 size-[230px] rounded-full border border-white/10" /><Link href="/" className="relative flex items-center gap-2 text-[15px] font-extrabold"><Box size={20} className="text-[#d9ed9a]" />GearNest</Link><div className="relative"><span className="grid size-14 place-items-center rounded-[18px] bg-white/10 text-[#d9ed9a]"><LockKeyhole size={24} /></span><h1 className="mt-6 max-w-[380px] text-[42px] font-semibold leading-[1.02] tracking-[-.07em]">{isSignUp ? "A better way to borrow starts here." : "Welcome back to the workshop."}</h1><p className="mt-4 max-w-[360px] text-[13px] leading-6 text-white/65">{isSignUp ? "Find the gear, make the thing, and pass it along." : "Your projects and reservations are right where you left them."}</p></div><p className="relative text-[11px] text-white/50">Shared tools. Stronger community.</p></section>
      <section className="card flex items-center p-6 sm:p-10"><div className="mx-auto w-full max-w-[390px]"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-[14px] font-extrabold tracking-[-.04em] lg:hidden"><Box size={19} className="text-[#246548]" />GearNest</Link><p className="eyebrow">{isSignUp ? "Make room for your next idea" : "Pick up where you left off"}</p><h2 className="mt-2 text-[34px] font-semibold tracking-[-.07em]">{isSignUp ? "Join GearNest." : "Good to see you."}</h2><p className="mt-2 text-[13px] text-[#78837a]">{isSignUp ? "Create your member account in just a moment." : "Sign in to manage your gear and reservations."}</p>
        <form onSubmit={submit} className="mt-8 grid gap-4">{isSignUp && <label className="field">Your name<span className="relative"><UserRound size={16} className="absolute left-3.5 top-[15px] text-[#869188]" /><input className="!pl-10" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" required minLength={2} /></span></label>}<label className="field">Email address<span className="relative"><Mail size={16} className="absolute left-3.5 top-[15px] text-[#869188]" /><input className="!pl-10" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></span></label><label className="field">Password<span className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-[15px] text-[#869188]" /><input className="!pl-10" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignUp ? "At least 8 characters" : "Your password"} required minLength={8} /></span></label>{error && <div className="error-box" role="alert">{error}</div>}<button className="btn btn-primary mt-2 w-full" disabled={busy}>{busy ? <><LoaderCircle size={16} className="animate-spin" /> One moment…</> : <>{isSignUp ? "Create member account" : "Sign in"}<ArrowRight size={15} /></>}</button></form>
        <p className="mt-6 text-center text-[12px] text-[#7a857d]">{isSignUp ? "Already a member?" : "New to GearNest?"} <Link href={isSignUp ? "/sign-in" : "/sign-up"} className="font-bold text-[#246548] hover:underline">{isSignUp ? "Sign in" : "Create an account"}</Link></p>
      </div></section>
    </div>
  </main>;
}
