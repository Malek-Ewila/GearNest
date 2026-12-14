"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EquipmentCard, type EquipmentItem } from "@/components/EquipmentCard";

export function FeaturedEquipment() {
  const [items, setItems] = useState<EquipmentItem[]>([]);
  useEffect(() => { fetch("/api/equipment").then((response) => response.json()).then((data) => setItems((data.items ?? []).slice(0, 3))).catch(() => setItems([])); }, []);
  if (!items.length) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><div className="card col-span-full grid justify-items-center px-6 py-10 text-center"><p className="text-[14px] font-semibold">The collection is getting ready.</p><p className="mt-1 text-[12px] text-[#7b867e]">Check back soon or ask the workshop team about what’s available.</p><Link className="btn btn-secondary mt-4 min-h-10" href="/catalog">Browse the collection</Link></div></div>;
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <EquipmentCard item={item} key={item.id} />)}</div>;
}
