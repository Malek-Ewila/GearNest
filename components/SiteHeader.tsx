"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Box, CircleUserRound, LogIn, Menu, X } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function SiteHeader() {
  const { data: session } = authClient.useSession();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const staff = (session?.user as { role?: string } | undefined)?.role === "staff";
  const links = [
    { href: "/catalog", label: "Explore gear" },
    ...(session ? [{ href: staff ? "/staff" : "/dashboard", label: "Dashboard" }] : []),
  ];
  return <header className="sticky top-0 z-40 border-b border-[#e5e9e2] bg-[#f7f8f4]/95 backdrop-blur-xl">
    <div className="page-wrap flex h-[72px] items-center justify-between gap-6">
      <Link href="/" aria-label="GearNest home" className="flex shrink-0 items-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-[14px] bg-[#246548] text-[#d9ed9a]"><Box size={21} strokeWidth={2.4} /></span>
        <span className="text-[18px] font-extrabold tracking-[-.05em]">GearNest<span className="text-[#6b9c3f]">.</span></span>
      </Link>
      <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
        {links.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined} className={`text-[13px] font-semibold transition-colors hover:text-[#246548] ${path === link.href ? "text-[#246548]" : "text-[#65736a]"}`}>{link.label}</Link>)}
        {!session ? <Link href="/sign-in" className="text-[13px] font-semibold text-[#65736a] hover:text-[#246548]">Sign in</Link> : <span className="flex items-center gap-2 text-[13px] font-semibold text-[#536157]"><CircleUserRound size={16} />{session.user.name.split(" ")[0]}</span>}
      </nav>
      <div className="hidden items-center gap-3 md:flex">
        {session ? <button onClick={async () => { await authClient.signOut(); window.location.href = "/"; }} className="btn btn-secondary min-h-10 px-4">Sign out</button> : <Link href="/sign-up" className="btn btn-primary min-h-10">Join GearNest <ArrowUpRight size={15} /></Link>}
      </div>
      <button className="grid size-11 place-items-center rounded-full border border-[#dfe5dc] md:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>{open ? <X size={19} /> : <Menu size={19} />}</button>
    </div>
    {open && <div className="border-t border-[#e5e9e2] bg-white px-5 py-4 md:hidden"><nav className="page-wrap flex flex-col gap-1" aria-label="Mobile navigation">{links.map((link) => <Link onClick={() => setOpen(false)} key={link.href} href={link.href} className="flex min-h-12 items-center font-semibold">{link.label}</Link>)}{session ? <button onClick={async () => { await authClient.signOut(); window.location.href = "/"; }} className="flex min-h-12 items-center text-left font-semibold">Sign out</button> : <><Link onClick={() => setOpen(false)} href="/sign-in" className="flex min-h-12 items-center gap-2 font-semibold"><LogIn size={16} />Sign in</Link><Link onClick={() => setOpen(false)} href="/sign-up" className="btn btn-primary mt-2">Create an account</Link></>}</nav></div>}
  </header>;
}
