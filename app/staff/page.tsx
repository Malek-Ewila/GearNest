"use client";

import Link from "next/link";
import { AlertTriangle, ArrowRight, Boxes, CalendarCheck2, ChartNoAxesColumnIncreasing, Clock3, Package, RefreshCw, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";

type Overview = { stats: { equipment: number; pending: number; checkedOut: number; overdue: number }; popular: { name: string; uses: number }[] };

const statCards = [
  { label: "Equipment in collection", key: "equipment", icon: Boxes, tint: "bg-tint-green text-brand-text" },
  { label: "Requests to review", key: "pending", icon: Clock3, tint: "bg-tint-yellow text-warning" },
  { label: "Currently checked out", key: "checkedOut", icon: Package, tint: "bg-tint-blue text-info" },
  { label: "Overdue returns", key: "overdue", icon: AlertTriangle, tint: "bg-danger-surface text-danger" },
] as const;

export default function StaffDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const load = () => { fetch("/api/staff/overview").then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setOverview(d); }).catch((err) => setError(err.message ?? "Could not load the overview.")).finally(() => setLoading(false)); };
  const refresh = () => { setLoading(true); load(); };
  useEffect(load, []);
  const stats = overview?.stats;
  return <main className="page-wrap min-h-[70vh] py-10 sm:py-14">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Staff workspace</p><h1 className="mt-2 text-[38px] font-semibold tracking-[-.07em] sm:text-[46px]">A quick overview.</h1><p className="mt-2 text-[13px] text-muted">Everything happening across your shared collection.</p></div><button className="btn btn-secondary" onClick={refresh}><RefreshCw size={15} /> Refresh</button></div>
    {error && <div className="error-box mt-6" role="alert">{error}{error.includes("access") && <Link href="/sign-in" className="ml-2 font-bold underline">Sign in as staff</Link>}</div>}
    <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{statCards.map(({ label, key, icon: Icon, tint }) => <article className="card p-5" key={label}><div className="flex items-start justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.09em] text-subtle">{label}</p><p className="mt-3 text-[34px] font-semibold tracking-[-.07em]">{loading ? "—" : stats?.[key]}</p></div><span className={`grid size-11 place-items-center rounded-[15px] ${tint}`}><Icon size={20} /></span></div></article>)}</div>
    <div className="mt-7 grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
      <section className="card p-5 sm:p-6"><div className="flex items-start justify-between"><div><p className="eyebrow">Get things moving</p><h2 className="mt-1 text-[21px] font-bold tracking-[-.05em]">Staff actions</h2></div><Settings2 size={20} className="text-subtle" /></div><div className="mt-5 grid gap-3 sm:grid-cols-2"><Link href="/staff/reservations" className="group flex items-center justify-between rounded-2xl border border-line p-4 transition hover:border-line-brand hover:bg-surface-raised"><span className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-[13px] bg-tint-yellow text-warning"><CalendarCheck2 size={18} /></span><span><span className="block text-[13px] font-bold">Review requests</span><span className="mt-1 block text-[10px] text-subtle">Approve, decline, check out & return</span></span></span><ArrowRight size={16} className="text-subtle transition group-hover:translate-x-1" /></Link><Link href="/staff/equipment" className="group flex items-center justify-between rounded-2xl border border-line p-4 transition hover:border-line-brand hover:bg-surface-raised"><span className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-[13px] bg-tint-green text-brand-text"><Boxes size={18} /></span><span><span className="block text-[13px] font-bold">Manage equipment</span><span className="mt-1 block text-[10px] text-subtle">Edit gear and organize categories</span></span></span><ArrowRight size={16} className="text-subtle transition group-hover:translate-x-1" /></Link></div></section>
      <section className="card p-5 sm:p-6"><div className="flex items-start justify-between"><div><p className="eyebrow">From the collection</p><h2 className="mt-1 text-[21px] font-bold tracking-[-.05em]">Most borrowed</h2></div><ChartNoAxesColumnIncreasing size={20} className="text-subtle" /></div>{overview?.popular.length ? <div className="mt-5 grid gap-3">{overview.popular.map((item, i) => <div key={item.name} className="flex items-center justify-between gap-4"><span className="flex min-w-0 items-center gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-tint-green text-[10px] font-bold text-brand-text">0{i + 1}</span><span className="truncate text-[12px] font-semibold">{item.name}</span></span><span className="shrink-0 text-[11px] text-subtle">{item.uses} uses</span></div>)}</div> : <div className="mt-5 flex min-h-28 items-center justify-center rounded-xl bg-surface-muted text-center text-[12px] text-subtle">Usage trends will appear<br />once gear is returned.</div>}</section>
    </div>
    <div className="mt-5 flex items-start gap-3 rounded-2xl border border-line bg-surface-raised p-4 text-[11px] leading-5 text-muted"><Clock3 size={15} className="mt-0.5 shrink-0 text-brand-text" /><p><strong className="text-ink">Overdue returns</strong> are reservations still checked out after the scheduled end date. Their gear stays unavailable until it’s recorded as returned.</p></div>
  </main>;
}
