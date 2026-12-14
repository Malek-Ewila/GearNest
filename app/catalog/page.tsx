import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const metadata: Metadata = { title: "Explore the collection" };

export default function CatalogPage() {
  return <main className="min-h-[70vh]">
    <section className="border-b border-[#e6eae3] bg-[#edf1e9] py-12 sm:py-16"><div className="page-wrap"><p className="eyebrow">The GearNest collection</p><div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-[40px] font-semibold tracking-[-.07em] sm:text-[52px]">Find your next tool.</h1><p className="mt-2 max-w-xl text-[14px] leading-6 text-[#6c796f]">Browse equipment that’s ready to help your next project come to life.</p></div><span className="text-[11px] font-bold uppercase tracking-[.1em] text-[#758279]">Borrow · Make · Return</span></div></div></section>
    <section className="page-wrap py-9 sm:py-12"><CatalogBrowser /></section>
  </main>;
}
