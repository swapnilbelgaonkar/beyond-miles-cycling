"use client";
import { Bike, Coffee, PauseCircle, Flag, WifiOff, EyeOff, LocateOff, Clock, LifeBuoy, Siren, CircleDot, type LucideIcon } from "lucide-react";
import { Badge, type Tone } from "./ui";
import { STATUS_LABEL } from "@/lib/data/derive";
import type { RiderStatus } from "@/lib/data/types";
import type { Freshness } from "@/lib/domain/tracking";
import { formatAge } from "@/lib/domain/tracking";

const MAP: Record<RiderStatus, [Tone, LucideIcon]> = {
  ready: ["neutral", CircleDot],
  riding: ["brand", Bike],
  resting: ["info", Coffee],
  paused: ["neutral", PauseCircle],
  arrived: ["ok", Flag],
  offline: ["neutral", WifiOff],
  "location-disabled": ["neutral", EyeOff],
  "gps-unavailable": ["warn", LocateOff],
  "checkin-overdue": ["warn", Clock],
  assistance: ["bad", LifeBuoy],
  sos: ["sos", Siren],
};

export function RiderStatusBadge({ status }: { status: RiderStatus }) {
  const [tone, icon] = MAP[status];
  return (
    <Badge tone={tone} icon={icon}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

/** Freshness is always spelled out: an old position is never shown as live. */
export function FreshnessLabel({ fresh, ageMs }: { fresh: Freshness; ageMs: number | null }) {
  if (fresh === "unknown" || ageMs == null) return <span className="text-[12px] text-muted">No position</span>;
  const label = fresh === "live" ? "Live" : fresh === "recent" ? "Last known" : "Stale";
  const cls = fresh === "live" ? "text-ok-strong" : fresh === "recent" ? "text-[#a15f00]" : "text-bad-strong";
  return (
    <span className="tnum text-[12px] text-muted">
      <span className={`font-semibold ${cls}`}>{label}</span> · {formatAge(ageMs)}
    </span>
  );
}

export function BatteryText({ pct, low = 20 }: { pct: number; low?: number }) {
  const v = Math.round(pct);
  return <span className={`tnum ${v <= low ? "font-semibold text-bad-strong" : ""}`}>{v}%{v <= low ? " · low" : ""}</span>;
}
