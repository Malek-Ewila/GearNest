import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, CalendarDays, Compass, HeartHandshake, Leaf, MoveUpRight, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { FeaturedEquipment } from "@/components/FeaturedEquipment";

const steps = [
  { number: "01", title: "Find your next tool", text: "Browse a growing collection of things ready to help your next idea take shape.", icon: Compass },
  { number: "02", title: "Pick your dates", text: "Send a request for the gear and dates that work for your project.", icon: CalendarDays },
  { number: "03", title: "Make something good", text: "Pick it up, get creating, and bring it back for the next maker.", icon: HeartHandshake },
];

export default function HomePage() {
  return <main>
    <section className="relative overflow-hidden bg-hero">
      <div className="absolute -right-36 -top-40 size-[560px] rounded-full border border-line-brand" /><div className="absolute -right-14 -top-16 size-[390px] rounded-full border border-line-brand" />
      <div className="page-wrap relative grid min-h-[600px] items-center gap-10 py-16 lg:grid-cols-[1.08fr_.92fr] lg:py-20">
        <div className="max-w-[600px]">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-line-brand bg-surface/60 px-4 py-2 text-[11px] font-bold uppercase tracking-[.1em] text-brand-text"><span className="size-1.5 rounded-full bg-brand" /> The neighborhood workshop, reimagined</div>
          <h1 className="text-[clamp(3.25rem,7vw,6.1rem)] font-semibold leading-[.94] tracking-[-.075em] text-ink">Borrow more.<br /><span className="text-brand-text">Build more.</span></h1>
          <p className="mt-7 max-w-[480px] text-[16px] leading-7 text-muted">A good project needs the right tools. Find what you need in your community’s shared collection, then pass it on when you’re done.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/catalog" className="btn btn-primary min-h-[50px] px-6">Explore the collection <ArrowRight size={16} /></Link><Link href="/sign-up" className="btn btn-secondary min-h-[50px] bg-surface/70 px-6">How it works <ArrowUpRight size={15} /></Link></div>
          <div className="mt-9 flex items-center gap-4"><div className="flex -space-x-2"><span className="grid size-8 place-items-center rounded-full border-2 border-hero bg-art-tile-green text-[10px] font-bold">M</span><span className="grid size-8 place-items-center rounded-full border-2 border-hero bg-art-tile-warm text-[10px] font-bold">A</span><span className="grid size-8 place-items-center rounded-full border-2 border-hero bg-tint-blue text-[10px] font-bold">J</span><span className="grid size-8 place-items-center rounded-full border-2 border-hero bg-art-tile-lime text-[10px] font-bold">+</span></div><p className="text-[11px] font-semibold text-muted">Good things happen when we share.</p></div>
        </div>
        <div className="relative mx-auto w-full max-w-[500px]">
          <div className="absolute -left-7 top-12 z-10 hidden rounded-2xl border border-surface/70 bg-surface/85 p-4 shadow-xl backdrop-blur sm:block"><div className="flex items-center gap-2 text-[11px] font-bold text-brand-text"><BadgeCheck size={15} /> Ready for your next project</div><p className="mt-1 text-[10px] text-muted">Good gear, cared for together.</p></div>
          <div className="relative aspect-[.96] overflow-hidden rounded-[36px] bg-art-hero p-7 sm:p-9">
            <div className="absolute -right-16 -top-12 size-[280px] rounded-full bg-art-hero-ring" /><div className="absolute -bottom-20 -left-12 size-[260px] rounded-full bg-art-hero-warm" />
            <div className="relative grid h-full grid-cols-2 grid-rows-2 gap-3">
              <div className="relative col-span-2 grid place-items-center overflow-hidden rounded-[26px] bg-art-card"><div className="absolute h-[73%] aspect-square rounded-[38%] bg-art-card-soft" /><div className="relative grid size-[150px] place-items-center rounded-[34px] bg-art-tool text-lime shadow-2xl sm:size-[180px]"><Wrench size={76} strokeWidth={1.1} /></div><span className="absolute bottom-4 left-5 rounded-full bg-surface/80 px-3 py-1.5 text-[10px] font-bold text-ink">The workshop kit</span></div>
              <div className="grid place-items-center rounded-[26px] bg-art-tile-green"><div className="grid size-20 place-items-center rounded-[25px] bg-art-tile-cream text-art-muted shadow-sm"><Leaf size={39} strokeWidth={1.3} /></div></div>
              <div className="relative overflow-hidden rounded-[26px] bg-art-tile-warm p-4"><div className="absolute -right-8 -top-7 size-24 rounded-full bg-art-tile-warm-strong" /><p className="relative mt-auto pt-16 text-[11px] font-bold text-art-ink">Made to be<br />passed around.</p><MoveUpRight size={16} className="absolute bottom-4 right-4 text-art-ink" /></div>
            </div>
          </div>
          <div className="absolute -bottom-5 right-4 rounded-2xl bg-lime px-4 py-3 shadow-lg sm:right-[-12px]"><div className="flex items-center gap-2 text-[11px] font-extrabold text-on-lime"><ShieldCheck size={15} /> Shared with care</div></div>
        </div>
      </div>
    </section>
    <section className="page-wrap grid grid-cols-2 gap-3 py-7 sm:grid-cols-4 sm:gap-5">
      {[{ value: "One place", label: "for the gear you need" }, { value: "Easy requests", label: "for your project dates" }, { value: "Clear updates", label: "from request to return" }, { value: "Better together", label: "with shared resources" }].map((stat) => <div key={stat.value} className="rounded-2xl border border-line bg-surface/70 px-4 py-4 sm:px-5"><p className="text-[14px] font-extrabold tracking-[-.04em] text-brand-text">{stat.value}</p><p className="mt-1 text-[11px] text-muted">{stat.label}</p></div>)}
    </section>
    <section className="section-space bg-surface"><div className="page-wrap">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">A collection with purpose</p><h2 className="mt-3 text-[34px] font-semibold tracking-[-.06em] sm:text-[42px]">Find the right thing.</h2><p className="mt-2 text-[14px] text-muted">Useful gear, ready for a new idea.</p></div><Link href="/catalog" className="btn btn-secondary">See everything <ArrowRight size={15} /></Link></div>
      <FeaturedEquipment />
    </div></section>
    <section id="how-it-works" className="section-space scroll-mt-20"><div className="page-wrap">
      <div className="mx-auto mb-11 max-w-xl text-center"><p className="eyebrow">Easy from start to finish</p><h2 className="mt-3 text-[34px] font-semibold tracking-[-.06em] sm:text-[42px]">Good gear. Good neighbors.</h2><p className="mt-3 text-[14px] leading-6 text-muted">Skip the back-and-forth. Everything you need to borrow well lives in one place.</p></div>
      <div className="grid gap-5 md:grid-cols-3">{steps.map(({ number, title, text, icon: Icon }) => <div key={number} className="card relative p-6 sm:p-7"><span className="absolute right-6 top-6 text-[11px] font-bold text-subtle">{number}</span><div className="mb-7 grid size-12 place-items-center rounded-[16px] bg-tint-green text-brand-text"><Icon size={22} /></div><h3 className="text-[19px] font-bold tracking-[-.04em]">{title}</h3><p className="mt-2 max-w-[290px] text-[13px] leading-6 text-muted">{text}</p></div>)}</div>
    </div></section>
    <section className="page-wrap pb-16"><div className="relative overflow-hidden rounded-[30px] bg-hero-deep px-7 py-11 text-center text-hero-ink sm:px-12 sm:py-14"><div className="absolute -right-16 -top-28 size-[300px] rounded-full border border-hero-ink/10" /><div className="absolute -left-10 -bottom-44 size-[320px] rounded-full border border-hero-ink/10" /><div className="relative"><Sparkles size={20} className="mx-auto text-lime" /><h2 className="mt-4 text-[32px] font-semibold tracking-[-.06em] sm:text-[42px]">Your next idea starts here.</h2><p className="mx-auto mt-3 max-w-lg text-[13px] leading-6 text-hero-ink/70">Join a community that believes the best tools are the ones we share.</p><Link href="/catalog" className="btn mt-6 bg-lime text-on-lime hover:bg-lime-strong">Browse the collection <ArrowRight size={15} /></Link></div></div></section>
  </main>;
}
