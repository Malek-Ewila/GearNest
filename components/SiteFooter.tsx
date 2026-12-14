import Link from "next/link";
import { Box, Heart } from "lucide-react";

export function SiteFooter() {
  return <footer className="mt-12 border-t border-[#e5e9e2] bg-[#f1f3ed]">
    <div className="page-wrap flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between">
      <Link href="/" className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-.04em]"><Box size={18} className="text-[#246548]" />GearNest</Link>
      <p className="text-[12px] text-[#738076]">Shared tools. Stronger community.</p>
      <p className="flex items-center gap-1 text-[12px] text-[#738076]">Made for makers <Heart size={13} className="text-[#6b9c3f]" /></p>
    </div>
  </footer>;
}
