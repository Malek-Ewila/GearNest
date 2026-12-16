"use client";

import Link from "next/link";
import { ArrowLeft, CalendarDays, Check, Clock3, LoaderCircle, Package, PackageCheck, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ReservationTimeline, type TimelineEvent } from "@/components/ReservationTimeline";
import { StatusBadge } from "@/components/StatusBadge";

type Row = {
  reservation: {
    id: number;
    quantity: number;
    startDate: string;
    endDate: string;
    status: string;
    createdAt: string;
  };
  equipmentName: string;
  categoryName: string;
  memberName: string;
  memberEmail: string;
  events: TimelineEvent[];
};

const today = new Date().toISOString().slice(0, 10);

const filters = [
  ["all", "All requests"],
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["checked_out", "Checked out"],
  ["overdue", "Overdue"],
  ["returned", "Returned"],
  ["rejected", "Declined"],
  ["cancelled", "Cancelled"],
] as const;

export default function StaffReservationsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [decliningId, setDecliningId] = useState<number | null>(null);
  const [declineNote, setDeclineNote] = useState("");

  const load = () => {
    fetch("/api/staff/reservations")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        setItems(d.items);
      })
      .catch((e) => setError(e.message ?? "Could not load reservations."))
      .finally(() => setLoading(false));
  };

  const refresh = () => {
    setLoading(true);
    setError("");
    load();
  };

  useEffect(load, []);

  async function action(id: number, actionName: string, note?: string) {
    setBusy(id);
    setError("");
    try {
      const response = await fetch(`/api/staff/reservations/${id}/action`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: actionName, ...(note?.trim() ? { note: note.trim() } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setDecliningId(null);
      setDeclineNote("");
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the reservation.");
    } finally {
      setBusy(null);
    }
  }

  const isOverdue = (row: Row) => row.reservation.status === "checked_out" && row.reservation.endDate < today;
  const overdueCount = items.filter(isOverdue).length;
  const pendingCount = items.filter((r) => r.reservation.status === "pending").length;

  const filtered =
    filter === "all"
      ? items
      : filter === "overdue"
        ? items.filter(isOverdue)
        : items.filter(({ reservation }) => reservation.status === filter);

  return (
    <main className="page-wrap min-h-[70vh] py-10 sm:py-14">
      <Link href="/staff" className="mb-5 inline-flex items-center gap-2 text-[12px] font-bold text-muted hover:text-brand-text">
        <ArrowLeft size={15} /> Staff overview
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Staff workspace</p>
          <h1 className="mt-2 text-[36px] font-semibold tracking-[-.07em] sm:text-[44px]">Reservation desk</h1>
          <p className="mt-2 text-[13px] text-muted">Review requests and keep every handoff up to date.</p>
        </div>
        <button className="btn btn-secondary" onClick={refresh}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error && (
        <div className="error-box mt-5" role="alert">
          {error}
          {error.includes("access") && (
            <Link href="/sign-in" className="ml-2 font-bold underline">
              Sign in as staff
            </Link>
          )}
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {filters.map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`rounded-full border px-4 py-2 text-[11px] font-bold transition ${
                filter === value
                  ? "border-brand bg-brand text-on-brand"
                  : "border-line bg-surface text-muted hover:border-line-brand"
              }`}
            >
              {label}
              {value === "pending" && <span className="ml-1.5 opacity-75">{pendingCount}</span>}
              {value === "overdue" && <span className="ml-1.5 opacity-75">{overdueCount}</span>}
            </button>
          ))}
        </div>
        {overdueCount > 0 && (
          <button
            type="button"
            onClick={() => setFilter("overdue")}
            className="flex items-center gap-1.5 text-[11px] font-bold text-danger hover:underline"
          >
            <Clock3 size={14} /> {overdueCount} overdue
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-5 grid gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-32 rounded-2xl" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="mt-4 grid gap-3">
          {filtered.map((row) => {
            const { reservation, equipmentName, categoryName, memberName, memberEmail, events } = row;
            const overdue = isOverdue(row);
            const showDeclineForm = decliningId === reservation.id;

            return (
              <article key={reservation.id} className="card p-5 sm:p-6">
                <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <div
                      className={`grid size-12 shrink-0 place-items-center rounded-[15px] ${
                        overdue ? "bg-danger-surface text-danger" : "bg-tint-green text-brand-text"
                      }`}
                    >
                      <Package size={20} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-bold tracking-[-.03em]">{equipmentName}</h2>
                        <StatusBadge status={reservation.status} />
                        {overdue && <span className="pill bg-danger-surface text-danger">Overdue</span>}
                      </div>
                      <p className="mt-1 text-[11px] text-subtle">
                        {categoryName} · {reservation.quantity} {reservation.quantity === 1 ? "item" : "items"}
                      </p>
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        <span className="flex items-center gap-1">
                          <CalendarDays size={13} />
                          {reservation.startDate} → {reservation.endDate}
                        </span>
                        <span className="text-subtle">·</span>
                        <span>
                          {memberName} ({memberEmail})
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 xl:justify-end">
                    {reservation.status === "pending" && (
                      <>
                        <button
                          disabled={busy === reservation.id}
                          className="btn btn-primary min-h-10"
                          onClick={() => action(reservation.id, "approve")}
                        >
                          {busy === reservation.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />} Approve
                        </button>
                        <button
                          disabled={busy === reservation.id}
                          className="btn btn-danger min-h-10"
                          onClick={() => {
                            if (showDeclineForm) {
                              setDecliningId(null);
                              setDeclineNote("");
                            } else {
                              setDecliningId(reservation.id);
                              setDeclineNote("");
                            }
                          }}
                        >
                          <X size={15} /> Decline
                        </button>
                      </>
                    )}
                    {reservation.status === "approved" && (
                      <button
                        disabled={busy === reservation.id}
                        className="btn btn-primary min-h-10"
                        onClick={() => action(reservation.id, "checkout")}
                      >
                        {busy === reservation.id ? <LoaderCircle size={15} className="animate-spin" /> : <Package size={15} />} Record checkout
                      </button>
                    )}
                    {reservation.status === "checked_out" && (
                      <button
                        disabled={busy === reservation.id}
                        className="btn btn-primary min-h-10"
                        onClick={() => action(reservation.id, "return")}
                      >
                        {busy === reservation.id ? <LoaderCircle size={15} className="animate-spin" /> : <PackageCheck size={15} />} Record return
                      </button>
                    )}
                  </div>
                </div>

                {showDeclineForm && (
                  <form
                    className="mt-4 flex flex-col gap-2 rounded-xl border border-line-danger bg-danger-surface p-3 sm:flex-row sm:items-center"
                    onSubmit={(event) => {
                      event.preventDefault();
                      action(reservation.id, "reject", declineNote);
                    }}
                  >
                    <input
                      type="text"
                      maxLength={500}
                      value={declineNote}
                      onChange={(event) => setDeclineNote(event.target.value)}
                      placeholder="Optional note for the member (e.g., maintenance scheduled)"
                      className="min-h-10 flex-1 rounded-lg border border-line-strong bg-surface px-3 text-[12px]"
                    />
                    <div className="flex gap-2">
                      <button type="submit" disabled={busy === reservation.id} className="btn btn-danger min-h-10 px-4 text-[12px]">
                        Confirm decline
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary min-h-10 px-3 text-[12px]"
                        onClick={() => {
                          setDecliningId(null);
                          setDeclineNote("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <ReservationTimeline events={events} />
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card mt-5 grid justify-items-center px-6 py-14 text-center">
          <Package size={23} className="text-brand-text" />
          <h2 className="mt-3 text-[17px] font-bold">No requests in this view</h2>
          <p className="mt-1 text-[12px] text-muted">Choose another status filter to see more.</p>
        </div>
      )}
    </main>
  );
}
