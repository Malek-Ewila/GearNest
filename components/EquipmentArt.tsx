import { Camera, Drill, Headphones, Lightbulb, Package, Radio, TentTree, Wrench } from "lucide-react";
import { photoForItem } from "@/lib/equipment-images";

const art: Record<string, { icon: typeof Package; bg: string; ink: string; shape: string }> = {
  "Audio & Video": { icon: Camera, bg: "var(--art-audio-bg)", ink: "var(--art-audio-ink)", shape: "rounded-[42%]" },
  "Hand Tools": { icon: Wrench, bg: "var(--art-hand-bg)", ink: "var(--art-hand-ink)", shape: "rounded-[30%]" },
  "Power Tools": { icon: Drill, bg: "var(--art-power-bg)", ink: "var(--art-power-ink)", shape: "rounded-[36%]" },
  "Lighting": { icon: Lightbulb, bg: "var(--art-light-bg)", ink: "var(--art-light-ink)", shape: "rounded-full" },
  "Outdoor": { icon: TentTree, bg: "var(--art-outdoor-bg)", ink: "var(--art-outdoor-ink)", shape: "rounded-[42%]" },
  "Electronics": { icon: Radio, bg: "var(--art-electronics-bg)", ink: "var(--art-electronics-ink)", shape: "rounded-[32%]" },
  "Workshop": { icon: Headphones, bg: "var(--art-workshop-bg)", ink: "var(--art-workshop-ink)", shape: "rounded-[42%]" },
};

export function EquipmentArt({ category, name, imageUrl, large = false }: { category?: string; name?: string | null; imageUrl?: string | null; large?: boolean }) {
  const selected = art[category ?? ""] ?? { icon: Package, bg: "var(--art-default-bg)", ink: "var(--art-default-ink)", shape: "rounded-[38%]" };
  const Icon = selected.icon;
  const photo = imageUrl ?? photoForItem(name);
  return <div className={`relative grid w-full place-items-center overflow-hidden ${large ? "min-h-[320px] rounded-[24px] sm:min-h-[430px]" : "aspect-[1.36] rounded-t-[18px]"}`} style={{ backgroundColor: selected.bg }}>
    <div className={`absolute h-[68%] aspect-square ${selected.shape} opacity-10`} style={{ backgroundColor: selected.ink }} />
    {photo
      ? <>
          <img src={photo} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" style={{ filter: "var(--photo-filter)" }} />
          <span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "var(--photo-veil)" }} />
        </>
      : <Icon className="relative drop-shadow-sm" size={large ? 128 : 82} strokeWidth={1.15} style={{ color: selected.ink }} />}
    <span className="absolute bottom-4 left-4 rounded-full border border-surface/50 bg-surface/75 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] text-ink backdrop-blur">GearNest collection</span>
  </div>;
}
