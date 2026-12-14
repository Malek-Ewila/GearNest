import Link from "next/link";
import { Box, Heart } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#e5e9e2] bg-[#f1f3ed]">
      <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <Link href="/" className="inline-flex items-center gap-2 text-[14px] font-extrabold tracking-[-.04em] text-[#1c2a22]">
          <Box size={18} className="text-[#246548]" />
          GearNest
        </Link>
        <p className="text-[12px] text-[#738076]">Shared tools. Stronger community.</p>
        <p className="flex items-center gap-1 text-[12px] text-[#738076]">
          Made for makers <Heart size={13} className="text-[#6b9c3f]" />
        </p>
      </div>
    </footer>
  );
}
