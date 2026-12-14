"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Check, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { EquipmentArt } from "@/components/EquipmentArt";

type Item = {
  id: number;
  name: string;
  categoryName: string;
  description: string;
  usageGuidelines: string | null;
  quantity: number;
  available: number;
  imageUrl: string | null;
};

const today = () => new Date().toISOString().slice(0, 10);

export function EquipmentDetails() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = authClient.useSession();
  const [item, setItem] = useState<Item | null>(null);
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [quantity, setQuantity] = useState(1);
  const [availability, setAvailability] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch(`/api/equipment/${id}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setItem(data.item);
        setAvailability(data.item.available);
      })
      .catch((err) => setError(err.message ?? "Could not load equipment."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!item || endDate < startDate) return;
    const params = new URLSearchParams({ from: startDate, to: endDate });
    fetch(`/api/equipment?${params}`)
      .then((r) => r.json())
      .then((data) => setAvailability(data.items?.find((entry: Item) => entry.id === item.id)?.available ?? 0))
      .catch(() => {});
  }, [item, startDate, endDate]);

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (endDate < startDate) {
      setError("Choose an end date on or after the start date.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ equipmentId: item?.id, quantity, startDate, endDate }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setSuccess("Your request is in. The workshop team will review it soon.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your request.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="page-wrap min-h-[70vh] py-10"><div className="skeleton h-[420px] rounded-[28px]" /></main>;
  if (!item) {
    return (
      <main className="page-wrap min-h-[70vh] py-14">
        <Link className="btn btn-secondary" href="/catalog">
          <ArrowLeft size={15} /> Back to collection
        </Link>
        <div className="error-box mt-6">{error || "Equipment not found."}</div>
      </main>
    );
  }

  return (
    <main className="page-wrap min-h-[70vh] py-8 sm:py-12">
      <Link className="mb-6 inline-flex items-center gap-2 text-[12px] font-bold text-[#718078] hover:text-[#246548]" href="/catalog">
        <ArrowLeft size={15} /> Back to collection
      </Link>
      <div className="grid items-start gap-7 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <EquipmentArt category={item.categoryName} imageUrl={item.imageUrl} large />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="card flex gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[#eef3e9] text-[#467151]">
                <ShieldCheck size={19} />
              </span>
              <div>
                <p className="text-[12px] font-bold">Shared with care</p>
                <p className="mt-1 text-[11px] leading-5 text-[#7b867e]">Every item is looked after by the people who use it.</p>
              </div>
            </div>
            <div className="card flex gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-[#f4efdf] text-[#9b7e34]">
                <Sparkles size={19} />
              </span>
              <div>
                <p className="text-[12px] font-bold">Ready for more</p>
                <p className="mt-1 text-[11px] leading-5 text-[#7b867e]">Return it on time so the next project can begin.</p>
              </div>
            </div>
          </div>
        </div>
        <div className="lg:sticky lg:top-24">
          <div className="mb-5">
            <span className="pill pill-approved">{item.categoryName}</span>
            <h1 className="mt-4 text-[36px] font-semibold leading-tight tracking-[-.07em] sm:text-[46px]">{item.name}</h1>
            <p className="mt-4 text-[14px] leading-7 text-[#6f7b72]">{item.description}</p>
            <div className="mt-4 flex items-center gap-2 text-[12px] font-bold text-[#32714e]">
              <Check size={15} />
              {availability === null ? "Checking availability…" : `${availability} of ${item.quantity} available for those dates`}
            </div>
          </div>
          <form onSubmit={submitRequest} className="card grid gap-4 p-5 sm:p-6">
            <div className="flex items-center gap-2 border-b border-[#edf0eb] pb-4">
              <CalendarDays size={17} className="text-[#477452]" />
              <div>
                <p className="text-[13px] font-bold">Request a reservation</p>
                <p className="text-[11px] text-[#78837a]">The team will confirm your dates.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="field">
                Start date
                <input
                  type="date"
                  min={today()}
                  value={startDate}
                  onChange={(event) => {
                    const next = event.target.value;
                    setStartDate(next);
                    if (endDate < next) setEndDate(next);
                  }}
                  required
                />
              </label>
              <label className="field">
                End date
                <input type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} required />
              </label>
            </div>
            <label className="field">
              Quantity
              <input
                type="number"
                min={1}
                max={item.quantity}
                value={quantity}
                onChange={(event) => setQuantity(Math.min(item.quantity, Math.max(1, Number(event.target.value) || 1)))}
                required
              />
            </label>
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            {success && (
              <div className="success-box" role="status">
                {success}
              </div>
            )}
            {!session ? (
              <Link className="btn btn-primary w-full" href={`/sign-in?next=/equipment/${item.id}`}>
                Sign in to request this gear
              </Link>
            ) : (
              <button className="btn btn-primary w-full" disabled={busy || availability === 0}>
                {busy ? (
                  <>
                    <LoaderCircle size={16} className="animate-spin" /> Sending request…
                  </>
                ) : (
                  "Send reservation request"
                )}
              </button>
            )}
            <p className="text-center text-[10px] leading-5 text-[#859087]">
              Requests are confirmed by the GearNest team before they reserve equipment.
            </p>
          </form>
          {item.usageGuidelines && (
            <div className="card mt-4 p-5">
              <p className="text-[12px] font-bold">A few things to know</p>
              <p className="mt-2 whitespace-pre-line text-[12px] leading-6 text-[#728076]">{item.usageGuidelines}</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
