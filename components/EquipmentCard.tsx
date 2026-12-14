import Link from "next/link";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { EquipmentArt } from "@/components/EquipmentArt";

export type EquipmentItem = {
  id: number; name: string; description: string; categoryId: number; categoryName: string;
  quantity: number; available: number; imageUrl?: string | null;
};

export function EquipmentCard({ item }: { item: EquipmentItem }) {
  return <article className="card group overflow-hidden transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(29,46,36,.10)]">
    <Link href={`/equipment/${item.id}`} aria-label={`View ${item.name}`}>
      <div className="relative"><EquipmentArt category={item.categoryName} imageUrl={item.imageUrl} />
        <span className="absolute right-3 top-3 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-[10px] font-bold text-[#405248] backdrop-blur">{item.categoryName}</span>
      </div>
      <div className="p-5">
        <div className="mb-2 flex items-start justify-between gap-3"><h3 className="text-[17px] font-bold leading-snug tracking-[-.03em]">{item.name}</h3><ArrowUpRight size={17} className="mt-0.5 shrink-0 text-[#88948b] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#246548]" /></div>
        <p className="line-clamp-2 min-h-[40px] text-[13px] leading-5 text-[#758078]">{item.description}</p>
        <div className="mt-5 flex items-center justify-between border-t border-[#edf0eb] pt-4">
          <span className={`flex items-center gap-1.5 text-[11px] font-bold ${item.available > 0 ? "text-[#32714e]" : "text-[#ad6547]"}`}><CheckCircle2 size={14} />{item.available > 0 ? `${item.available} available` : "Currently reserved"}</span>
          <span className="text-[11px] font-semibold text-[#8b958d]">{item.quantity} total</span>
        </div>
      </div>
    </Link>
  </article>;
}
