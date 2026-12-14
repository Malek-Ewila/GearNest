import { Camera, Drill, Headphones, Lightbulb, Package, Radio, TentTree, Wrench } from "lucide-react";

const art: Record<string, { icon: typeof Package; bg: string; ink: string; shape: string }> = {
  "Audio & Video": { icon: Camera, bg: "#e8e7de", ink: "#414f48", shape: "rounded-[42%]" },
  "Hand Tools": { icon: Wrench, bg: "#f1e3cc", ink: "#a66d32", shape: "rounded-[30%]" },
  "Power Tools": { icon: Drill, bg: "#dce8d6", ink: "#356448", shape: "rounded-[36%]" },
  "Lighting": { icon: Lightbulb, bg: "#f5edc8", ink: "#a88731", shape: "rounded-full" },
  "Outdoor": { icon: TentTree, bg: "#dde8e1", ink: "#356a50", shape: "rounded-[42%]" },
  "Electronics": { icon: Radio, bg: "#e0e3ef", ink: "#52658a", shape: "rounded-[32%]" },
  "Workshop": { icon: Headphones, bg: "#f1dcd6", ink: "#a75f4a", shape: "rounded-[42%]" },
};

export function EquipmentArt({ category, imageUrl, large = false }: { category?: string; imageUrl?: string | null; large?: boolean }) {
  const selected = art[category ?? ""] ?? { icon: Package, bg: "#e6e9df", ink: "#52725a", shape: "rounded-[38%]" };
  const Icon = selected.icon;
  return <div className={`relative grid w-full place-items-center overflow-hidden ${large ? "min-h-[320px] rounded-[24px] sm:min-h-[430px]" : "aspect-[1.36] rounded-t-[18px]"}`} style={{ backgroundColor: selected.bg }}>
    <div className={`absolute h-[68%] aspect-square ${selected.shape} opacity-70`} style={{ backgroundColor: `${selected.ink}13` }} />
    {imageUrl ? <img src={imageUrl} alt="" className="absolute inset-0 size-full object-cover" /> : <Icon className="relative drop-shadow-sm" size={large ? 128 : 82} strokeWidth={1.15} style={{ color: selected.ink }} />}
    <span className="absolute bottom-4 left-4 rounded-full border border-white/50 bg-white/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.12em] backdrop-blur">GearNest collection</span>
  </div>;
}
