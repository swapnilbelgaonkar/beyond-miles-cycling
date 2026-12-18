"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore, type State } from "./store";
import { WAYPOINTS } from "./seed";
import type * as T from "./types";
import { cumulativeKm, approximate } from "../domain/geo";
import { freshness, type Freshness } from "../domain/tracking";
import { teamRouteProgressKm } from "../domain/milestones";
import { assessCheckin, detectSeparation, type CheckinAssessment, type TeamAlert } from "../domain/safety";
import { balances } from "../domain/finance";

export const ROUTE_CUM = cumulativeKm(WAYPOINTS);
export const ROUTE_TOTAL_KM = ROUTE_CUM[ROUTE_CUM.length - 1];

/** Ticking clock for freshness labels. Client-only (set in an effect). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export const STATUS_LABEL: Record<T.RiderStatus, string> = {
  ready: "Ready to ride",
  riding: "Riding",
  resting: "Resting",
  paused: "Paused",
  arrived: "Arrived",
  offline: "Offline",
  "location-disabled": "Location sharing off",
  "gps-unavailable": "GPS unavailable",
  "checkin-overdue": "Check-in overdue",
  assistance: "Assistance requested",
  sos: "SOS active",
};

export interface RiderView {
  rider: T.Rider;
  live?: T.LiveStatus;
  status: T.RiderStatus;
  fresh: Freshness;
  ageMs: number | null;
  activeIncident?: T.Incident;
  checkin?: CheckinAssessment;
}

export function activeRequest(s: Pick<State, "checkinRequests">): T.CheckinRequest | undefined {
  return [...s.checkinRequests].sort((a, b) => b.createdAt - a.createdAt)[0];
}

export function riderViews(s: State, now: number): RiderView[] {
  const req = activeRequest(s);
  return s.riders.map((rider) => {
    const live = s.live[rider.id];
    const fresh = freshness(live?.updatedAt, now);
    const activeIncident = s.incidents.find((i) => i.riderId === rider.id && !["resolved", "cancelled"].includes(i.status));
    let checkin: CheckinAssessment | undefined;
    if (req && req.riderIds.includes(rider.id)) {
      const done = s.checkins.find((c) => c.requestId === req.id && c.riderId === rider.id);
      checkin = assessCheckin(req.dueAt, done?.at ?? null, now, live?.updatedAt ?? null, {
        graceMs: s.settings.graceMin * 60_000,
        supportAfterMs: s.settings.supportAfterMin * 60_000,
      });
    }
    const lastCk = s.checkins.filter((c) => c.riderId === rider.id).sort((a, b) => b.at - a.at)[0];
    let status: T.RiderStatus = live?.status ?? "ready";
    if (!rider.consent.teamLocation) status = "location-disabled";
    else if (fresh === "stale" || fresh === "unknown") status = "offline";
    if (lastCk && ["assistance", "unwell", "bike-issue"].includes(lastCk.response) && now - lastCk.at < 60 * 60_000) status = "assistance";
    if (checkin && (checkin.state === "overdue-leader" || checkin.state === "overdue-support")) status = "checkin-overdue";
    if (activeIncident) status = "sos";
    return { rider, live, status, fresh, ageMs: live?.updatedAt ? now - live.updatedAt : null, activeIncident, checkin };
  });
}

export function teamAlerts(s: State, now: number): TeamAlert[] {
  return detectSeparation(
    s.riders.map((r) => ({
      riderId: r.id,
      progressKm: s.live[r.id]?.progressKm ?? 0,
      offRouteKm: s.live[r.id]?.offRouteKm ?? 0,
      updatedAt: s.live[r.id]?.updatedAt ?? null,
      accuracyM: s.live[r.id]?.accuracyM ?? 999,
      sharing: r.consent.teamLocation,
    })),
    now,
    { maxGapKm: s.settings.maxGapKm, maxOffRouteKm: s.settings.maxOffRouteKm, freshMs: 10 * 60_000, maxAccuracyM: 60 },
  );
}

export function teamProgressKm(s: State): number {
  const vals = s.riders.map((r) => s.live[r.id]?.progressKm).filter((v): v is number => v != null);
  return teamRouteProgressKm(vals, s.settings.teamRule);
}

export function currentDay(s: State): T.DayPlan | undefined {
  return s.days.find((d) => d.day === s.expedition.currentDay);
}

export function useLedger() {
  const expenses = useStore((s) => s.expenses);
  const payments = useStore((s) => s.payments);
  const riders = useStore((s) => s.riders);
  return useMemo(() => {
    const counted = expenses.filter((e) => e.status !== "rejected");
    return balances(
      riders.map((r) => r.id),
      counted.map((e) => ({ payerId: e.payerId, amountMinor: e.reportingMinor, shares: e.shares, sponsorCovered: e.method === "sponsor" })),
      payments,
    );
  }, [expenses, payments, riders]);
}

/** Location as a family viewer is allowed to see it, according to rider consent. */
export function familyLocation(r: T.Rider, l: T.LiveStatus | undefined, now: number): { text: string; lat?: number; lng?: number; at?: number } {
  if (!l || l.updatedAt == null) return { text: "No location shared yet" };
  switch (r.consent.familyLocation) {
    case "none":
      return { text: "Location not shared (rider's choice)" };
    case "approximate": {
      const p = approximate(l, 1);
      return { text: "Approximate area (≈10 km)", ...p, at: l.updatedAt };
    }
    case "delayed": {
      const delayMs = 60 * 60_000;
      if (now - l.updatedAt < delayMs) return { text: "Delayed sharing: position shown 1 h later" };
      return { text: "Delayed by 1 hour", lat: l.lat, lng: l.lng, at: l.updatedAt };
    }
    default:
      return { text: "Exact location", lat: l.lat, lng: l.lng, at: l.updatedAt };
  }
}

export function nearestWaypointName(progressKm: number): string {
  let idx = 0;
  for (let i = 0; i < ROUTE_CUM.length; i++) if (ROUTE_CUM[i] <= progressKm) idx = i;
  const next = WAYPOINTS[Math.min(idx + 1, WAYPOINTS.length - 1)];
  return `${Math.round(progressKm - ROUTE_CUM[idx])} km past ${WAYPOINTS[idx].name}, towards ${next.name}`;
}

export const userName = (s: Pick<State, "users">, id: string) => s.users.find((u) => u.id === id)?.name ?? (id === "system" ? "System" : id);
export const riderName = (s: Pick<State, "riders">, id: string) => s.riders.find((r) => r.id === id)?.name ?? id;
