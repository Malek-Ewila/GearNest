"use client";

import { ChevronDown, ChevronUp, History } from "lucide-react";
import { useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";

export type TimelineEvent = {
  id: number;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
  actorName: string;
  actorRole: string;
};

export function ReservationTimeline({ events }: { events: TimelineEvent[] }) {
  const [open, setOpen] = useState(false);
  if (!events.length) return null;

  const latestNote = [...events].reverse().find((event) => event.note)?.note;

  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted hover:text-brand-text"
          aria-expanded={open}
        >
          <History size={13} />
          {open ? "Hide history" : `Status history (${events.length})`}
          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </button>
        {!open && latestNote && (
          <p className="truncate text-[11px] text-muted">Latest note: {latestNote}</p>
        )}
      </div>

      {open && (
        <ol className="mt-3 grid gap-2 border-l-2 border-line pl-3">
          {events.map((event) => (
            <li key={event.id} className="text-[11px] leading-5 text-muted">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={event.toStatus} />
                <span className="font-semibold text-ink">{event.actorName}</span>
                <span className="text-subtle">· {new Date(event.createdAt).toLocaleString()}</span>
              </div>
              {event.note && <p className="mt-1 text-muted">{event.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
