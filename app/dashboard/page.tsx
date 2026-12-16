"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, LoaderCircle, Package, Plus, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ReservationTimeline, type TimelineEvent } from "@/components/ReservationTimeline";
import { StatusBadge } from "@/components/StatusBadge";

type Reservation = {
  reservation: {
    id: number;
    quantity: number;
    startDate: string;
    endDate: string;
    status: string;
    createdAt: string;
    returnedAt: string | null;
  };
  equipmentName: string;
  categoryName: string;
  events: TimelineEvent[];
};

const today = new Date().toISOString().slice(0, 10);

export default function MemberDashboard() {
  const [items, setItems] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = () => {
    fetch("/api/reservations")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        setItems(data.items);
      })
      .catch((err) => setError(err.message ?? "Could not load your reservations."))
      .finally(() => setLoading(false));
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    load();
  };

  useEffect(load, []);

  async function cancelRequest(id: number, equipmentName: string) {
    if (!window.confirm(`Cancel your pending request for ${equipmentName}?`)) return;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/reservations/${id}/cancel`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setNotice(`Cancelled reservation request for ${equipmentName}.`);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the reservation.");
    } finally {
      setBusyId(null);
    }
  }

  const active = items.filter((row) => ["pending", "approved", "checked_out"].includes(row.reservation.status));

  return (
    <main className="page-wrap min-h-[70vh] py-10 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Your GearNest</p>
          <h1 className="mt-2 text-[38px] font-semibold tracking-[-.07em] sm:text-[46px]">My reservations</h1>
          <p className="mt-2 text-[13px] text-muted">Keep track of the gear you’ve requested and borrowed.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={refresh} aria-label="Refresh reservations">
            <RefreshCw size={15} /> Refresh
          </button>
          <Link className="btn btn-primary" href="/catalog">
            <Plus size={16} /> Find gear
          </Link>
        </div>
      </div>

      {error && (
        <div className="error-box mt-6" role="alert">
          {error}
          {error.includes("sign in") && (
            <Link href="/sign-in" className="ml-2 font-bold underline">
              Sign in
            </Link>
          )}
        </div>
      )}
      {notice && (
        <div className="success-box mt-6" role="status">
          {notice}
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-subtle">In progress</p>
          <p className="mt-2 text-[31px] font-semibold tracking-[-.06em]">{active.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-subtle">Waiting for review</p>
          <p className="mt-2 text-[31px] font-semibold tracking-[-.06em]">
            {items.filter((row) => row.reservation.status === "pending").length}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.1em] text-subtle">Completed</p>
          <p className="mt-2 text-[31px] font-semibold tracking-[-.06em]">
            {items.filter((row) => row.reservation.status === "returned").length}
          </p>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-[20px] font-bold tracking-[-.04em]">Reservation history</h2>
        <span className="text-[11px] text-subtle">{items.length} total</span>
      </div>

      {loading ? (
        <div className="mt-4 grid gap-3">
          {[1, 2, 3].map((v) => (
            <div key={v} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : items.length ? (
        <div className="mt-4 grid gap-3">
          {items.map(({ reservation, equipmentName, categoryName, events }) => {
            const overdue = reservation.status === "checked_out" && reservation.endDate < today;
            return (
              <article key={reservation.id} className="card p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div
                      className={`grid size-12 shrink-0 place-items-center rounded-[15px] ${
                        overdue ? "bg-danger-surface text-danger" : "bg-tint-green text-brand-text"
                      }`}
                    >
                      <Package size={20} />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-bold tracking-[-.03em]">{equipmentName}</h3>
                        <StatusBadge status={reservation.status} />
                        {overdue && <span className="pill bg-danger-surface text-danger">Overdue</span>}
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-subtle">
                        {categoryName} · {reservation.quantity} {reservation.quantity === 1 ? "item" : "items"}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-muted">
                        <CalendarDays size={13} />
                        {reservation.startDate} <span className="text-subtle">→</span> {reservation.endDate}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex items-center gap-1.5 text-[11px] text-subtle">
                      <Clock3 size={13} />
                      Requested {new Date(reservation.createdAt).toLocaleDateString()}
                    </span>
                    {reservation.status === "pending" && (
                      <button
                        type="button"
                        disabled={busyId === reservation.id}
                        onClick={() => cancelRequest(reservation.id, equipmentName)}
                        className="btn btn-danger min-h-9 px-3 text-[12px]"
                      >
                        {busyId === reservation.id ? <LoaderCircle size={14} className="animate-spin" /> : <X size={14} />}
                        Cancel request
                      </button>
                    )}
                  </div>
                </div>
                <ReservationTimeline events={events} />
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card mt-4 grid justify-items-center px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-tint-green text-brand-text">
            <Package size={22} />
          </span>
          <h3 className="mt-4 text-[18px] font-bold tracking-[-.04em]">Nothing on your list yet</h3>
          <p className="mt-2 max-w-sm text-[12px] leading-5 text-muted">
            Find the gear for your project and send your first reservation request.
          </p>
          <Link href="/catalog" className="btn btn-primary mt-5">
            Explore equipment <ArrowRight size={15} />
          </Link>
        </div>
      )}
    </main>
  );
}
