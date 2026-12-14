import type { ReactNode } from "react";
import { Ban, Check, Circle, Clock3, PackageCheck, X } from "lucide-react";

const states: Record<string, { icon: ReactNode; label: string }> = {
  pending: { icon: <Clock3 size={12} />, label: "Pending" },
  approved: { icon: <Check size={12} />, label: "Approved" },
  rejected: { icon: <X size={12} />, label: "Declined" },
  cancelled: { icon: <Ban size={12} />, label: "Cancelled" },
  checked_out: { icon: <Circle size={11} />, label: "Checked out" },
  returned: { icon: <PackageCheck size={13} />, label: "Returned" },
};

export function StatusBadge({ status }: { status: string }) {
  const state = states[status] ?? { icon: null, label: status };
  return <span className={`pill pill-${status}`}>{state.icon}{state.label}</span>;
}
