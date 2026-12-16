"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Box, LoaderCircle, LockKeyhole, Mail, UserRound } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { safeNextPath } from "@/lib/redirects";

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0" focusable="false">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.07 5.07 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.83Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.97 10.97 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84A6.58 6.58 0 0 1 12 5.38Z" />
    </svg>
  );
}

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() =>
    searchParams.get("error") ? "Google sign-in was cancelled or couldn’t be completed. Please try again." : "",
  );
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const isSignUp = mode === "sign-up";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const result = isSignUp
      ? await authClient.signUp.email({ name, email, password, callbackURL: "/dashboard" })
      : await authClient.signIn.email({ email, password, rememberMe: true, callbackURL: safeNextPath(next, "/dashboard") });
    if (result.error) { setError(result.error.message ?? "We couldn’t complete that request."); setBusy(false); return; }
    const user = result.data?.user as { role?: string } | undefined;
    window.location.assign(isSignUp ? "/dashboard" : safeNextPath(next, user?.role === "staff" ? "/staff" : "/dashboard"));
  }

  async function signInWithGoogle() {
    setGoogleBusy(true); setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: safeNextPath(next, "/dashboard"),
        errorCallbackURL: isSignUp ? "/sign-up" : "/sign-in",
      });
      if (result.error) {
        setError(result.error.message ?? "Google sign-in is unavailable right now. Please use email instead.");
        setGoogleBusy(false);
      }
    } catch {
      setError("Google sign-in is unavailable right now. Please use email instead.");
      setGoogleBusy(false);
    }
  }

  return <main className="grid min-h-[calc(100vh-145px)] items-center py-10">
    <div className="page-wrap grid max-w-[1000px] items-stretch gap-6 lg:grid-cols-[.95fr_1.05fr]">
      <section className="relative hidden min-h-[570px] overflow-hidden rounded-[30px] bg-hero-deep p-9 text-hero-ink lg:flex lg:flex-col lg:justify-between"><div className="absolute -right-32 -top-20 size-[370px] rounded-full border border-hero-ink/10" /><div className="absolute -right-12 top-16 size-[230px] rounded-full border border-hero-ink/10" /><Link href="/" className="relative flex items-center gap-2 text-[15px] font-extrabold"><Box size={20} className="text-lime" />GearNest</Link><div className="relative"><span className="grid size-14 place-items-center rounded-[18px] bg-hero-ink/10 text-lime"><LockKeyhole size={24} /></span><h1 className="mt-6 max-w-[380px] text-[42px] font-semibold leading-[1.02] tracking-[-.07em]">{isSignUp ? "A better way to borrow starts here." : "Welcome back to the workshop."}</h1><p className="mt-4 max-w-[360px] text-[13px] leading-6 text-hero-ink/65">{isSignUp ? "Find the gear, make the thing, and pass it along." : "Your projects and reservations are right where you left them."}</p></div><p className="relative text-[11px] text-hero-ink/75">Shared tools. Stronger community.</p></section>
      <section className="card flex items-center p-6 sm:p-10"><div className="mx-auto w-full max-w-[390px]"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-[14px] font-extrabold tracking-[-.04em] lg:hidden"><Box size={19} className="text-brand-text" />GearNest</Link><p className="eyebrow">{isSignUp ? "Make room for your next idea" : "Pick up where you left off"}</p><h2 className="mt-2 text-[34px] font-semibold tracking-[-.07em]">{isSignUp ? "Join GearNest." : "Good to see you."}</h2><p className="mt-2 text-[13px] text-muted">{isSignUp ? "Create your member account in just a moment." : "Sign in to manage your gear and reservations."}</p>
        <button type="button" onClick={signInWithGoogle} disabled={busy || googleBusy} className="btn btn-secondary mt-8 w-full">
          {googleBusy ? <LoaderCircle size={16} className="animate-spin" /> : <GoogleIcon />}
          {googleBusy ? "Connecting to Google…" : "Continue with Google"}
        </button>
        <div className="my-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[.14em] text-subtle">
          <span className="h-px flex-1 bg-line" />
          or use email
          <span className="h-px flex-1 bg-line" />
        </div>
        <form onSubmit={submit} className="grid gap-4">{isSignUp && <label className="field">Your name<span className="relative"><UserRound size={16} className="absolute left-3.5 top-[15px] text-subtle" /><input className="!pl-10" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" required minLength={2} /></span></label>}<label className="field">Email address<span className="relative"><Mail size={16} className="absolute left-3.5 top-[15px] text-subtle" /><input className="!pl-10" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></span></label><label className="field">Password<span className="relative"><LockKeyhole size={16} className="absolute left-3.5 top-[15px] text-subtle" /><input className="!pl-10" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignUp ? "At least 8 characters" : "Your password"} required minLength={8} /></span></label>{error && <div className="error-box" role="alert">{error}</div>}<button className="btn btn-primary mt-2 w-full" disabled={busy || googleBusy}>{busy ? <><LoaderCircle size={16} className="animate-spin" /> One moment…</> : <>{isSignUp ? "Create member account" : "Sign in"}<ArrowRight size={15} /></>}</button></form>
        <p className="mt-6 text-center text-[12px] text-muted">{isSignUp ? "Already a member?" : "New to GearNest?"} <Link href={isSignUp ? "/sign-in" : "/sign-up"} className="font-bold text-brand-text hover:underline">{isSignUp ? "Sign in" : "Create an account"}</Link></p>
      </div></section>
    </div>
  </main>;
}
