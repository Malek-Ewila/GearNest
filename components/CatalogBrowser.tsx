"use client";

import { Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { EquipmentCard, type EquipmentItem } from "@/components/EquipmentCard";

type Category = { id: number; name: string };
const today = () => new Date().toISOString().slice(0, 10);

export function CatalogBrowser() {
  const [items, setItems] = useState<EquipmentItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (fromDate && toDate && toDate < fromDate) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (categoryId !== "all") params.set("categoryId", categoryId);
      if (fromDate) {
        params.set("from", fromDate);
        params.set("to", toDate || fromDate);
      }
      try {
        const response = await fetch(`/api/equipment?${params}`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Could not load equipment.");
        setItems(data.items);
        setCategories(data.categories);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load equipment.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 120);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, categoryId, fromDate, toDate]);

  const visibleItems = availability === "available" ? items.filter((item) => item.available > 0) : items;

  return (
    <>
      <div className="card mb-8 grid gap-3 p-4 md:grid-cols-[1fr_190px_190px] md:p-5">
        <label className="field relative">
          <span className="sr-only">Search equipment</span>
          <Search size={18} className="absolute left-4 top-[14px] text-[#839087]" />
          <input className="!pl-11" placeholder="Try “camera”, “drill”, “tent”…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="field">
          <span className="sr-only">Equipment category</span>
          <span className="relative">
            <SlidersHorizontal size={15} className="absolute left-3 top-[15px] text-[#76827a]" />
            <select className="!pl-9" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="all">Every category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className="field">
          <span className="sr-only">Availability</span>
          <select value={availability} onChange={(event) => setAvailability(event.target.value)}>
            <option value="all">Any availability</option>
            <option value="available">{fromDate ? "Available for dates" : "Available now"}</option>
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-3 pt-1 md:col-span-3">
          <span className="text-[11px] font-bold uppercase tracking-[.08em] text-[#78847b]">Check dates</span>
          <input
            type="date"
            aria-label="Check availability from date"
            min={today()}
            value={fromDate}
            onChange={(event) => {
              const nextFrom = event.target.value;
              setFromDate(nextFrom);
              if (nextFrom && (!toDate || toDate < nextFrom)) setToDate(nextFrom);
              if (!nextFrom) setToDate("");
            }}
            className="min-h-10 rounded-xl border border-[#dce3db] bg-white px-3 text-[12px]"
          />
          <span className="text-[12px] text-[#8b958d]">→</span>
          <input
            type="date"
            aria-label="Check availability to date"
            min={fromDate || today()}
            value={toDate}
            disabled={!fromDate}
            onChange={(event) => setToDate(event.target.value)}
            className="min-h-10 rounded-xl border border-[#dce3db] bg-white px-3 text-[12px] disabled:opacity-50"
          />
          {fromDate && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="text-[11px] font-bold text-[#246548] hover:underline"
            >
              Reset dates
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <p className="text-[13px] text-[#748077]">
          {loading ? "Finding gear…" : `${visibleItems.length} ${visibleItems.length === 1 ? "item" : "items"} to explore`}
        </p>
        <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-[#7a877e] sm:flex">
          <Sparkles size={13} className="text-[#7ba24f]" /> Well cared for by the community
        </span>
      </div>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => (
            <div className="card overflow-hidden p-3" key={n}>
              <div className="skeleton aspect-[1.36]" />
              <div className="mt-4 space-y-3">
                <div className="skeleton h-5 w-2/3" />
                <div className="skeleton h-4 w-full" />
                <div className="skeleton h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : visibleItems.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => (
            <EquipmentCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="card grid justify-items-center px-6 py-16 text-center">
          <div className="mb-4 grid size-14 place-items-center rounded-full bg-[#edf2e8] text-[#51815e]">
            <Search size={21} />
          </div>
          <h2 className="text-[20px] font-bold tracking-[-.04em]">No gear found</h2>
          <p className="mt-2 max-w-sm text-[13px] leading-6 text-[#77827a]">
            Try a different search or choose another category. New pieces find their way here all the time.
          </p>
          <button
            className="btn btn-secondary mt-5"
            onClick={() => {
              setQuery("");
              setCategoryId("all");
              setAvailability("all");
              setFromDate("");
              setToDate("");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
