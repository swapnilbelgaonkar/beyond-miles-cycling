// Check-in escalation, separation detection and SOS state machine.

export interface EscalationPolicy {
  graceMs: number; // after due time before leader is alerted
  supportAfterMs: number; // after due time before support crew is notified
}

export const DEFAULT_ESCALATION: EscalationPolicy = { graceMs: 10 * 60_000, supportAfterMs: 25 * 60_000 };

export type CheckinState =
  | "completed"
  | "upcoming"
  | "due" // reminder sent to cyclist
  | "overdue-leader" // grace elapsed, leader alerted
  | "overdue-support"; // support crew notified; manual escalation to emergency contacts allowed

export type ConnectivityHint = "online" | "device-inactive" | "network-lost";

export interface CheckinAssessment {
  state: CheckinState;
  /** Context that must accompany any overdue alert, never implying an accident. */
  hint: ConnectivityHint;
  message: string;
}

export function assessCheckin(
  dueAt: number,
  completedAt: number | null,
  now: number,
  lastDeviceContact: number | null,
  policy = DEFAULT_ESCALATION,
): CheckinAssessment {
  const sinceContact = lastDeviceContact == null ? Infinity : now - lastDeviceContact;
  const hint: ConnectivityHint = sinceContact <= 3 * 60_000 ? "online" : sinceContact <= 30 * 60_000 ? "device-inactive" : "network-lost";
  if (completedAt != null) return { state: "completed", hint, message: "Checked in." };
  if (now < dueAt) return { state: "upcoming", hint, message: "Not yet due." };
  const late = now - dueAt;
  const ctx =
    hint === "online"
      ? "Device is online but the rider has not responded."
      : hint === "device-inactive"
        ? "Device has not reported recently; the rider may be busy or the app suspended."
        : "No device contact: likely no network coverage. This alone does not indicate an emergency.";
  if (late < policy.graceMs) return { state: "due", hint, message: `Reminder sent to rider. ${ctx}` };
  if (late < policy.supportAfterMs) return { state: "overdue-leader", hint, message: `Leader alerted. ${ctx}` };
  return {
    state: "overdue-support",
    hint,
    message: `Support crew notified. Escalation to emergency contacts is manual. ${ctx}`,
  };
}

export interface RiderPosition {
  riderId: string;
  progressKm: number;
  offRouteKm: number;
  updatedAt: number | null;
  accuracyM: number;
  sharing: boolean;
}

export interface SeparationConfig {
  maxGapKm: number;
  maxOffRouteKm: number;
  freshMs: number; // positions older than this are excluded from separation maths
  maxAccuracyM: number;
}

export const DEFAULT_SEPARATION: SeparationConfig = { maxGapKm: 8, maxOffRouteKm: 1.5, freshMs: 10 * 60_000, maxAccuracyM: 60 };

export interface TeamAlert {
  riderId: string;
  kind: "behind" | "off-route" | "no-recent-position";
  detail: string;
}

export function detectSeparation(positions: RiderPosition[], now: number, cfg = DEFAULT_SEPARATION): TeamAlert[] {
  const alerts: TeamAlert[] = [];
  const valid = positions.filter(
    (p) => p.sharing && p.updatedAt != null && now - p.updatedAt <= cfg.freshMs && p.accuracyM <= cfg.maxAccuracyM,
  );
  for (const p of positions) {
    if (p.sharing && !valid.includes(p))
      alerts.push({ riderId: p.riderId, kind: "no-recent-position", detail: "No fresh, accurate position. Treated as unknown, not as an incident." });
  }
  if (valid.length < 2) return alerts;
  const lead = Math.max(...valid.map((p) => p.progressKm));
  for (const p of valid) {
    const gap = lead - p.progressKm;
    if (gap > cfg.maxGapKm) alerts.push({ riderId: p.riderId, kind: "behind", detail: `${gap.toFixed(1)} km behind the lead rider` });
    if (p.offRouteKm > cfg.maxOffRouteKm)
      alerts.push({ riderId: p.riderId, kind: "off-route", detail: `${p.offRouteKm.toFixed(1)} km from the planned route` });
  }
  return alerts;
}

export type SosStatus =
  | "created"
  | "pending-transmission"
  | "sent-to-server"
  | "delivered"
  | "acknowledged"
  | "assistance-in-progress"
  | "resolved"
  | "cancelled"
  | "failed";

const SOS_TRANSITIONS: Record<SosStatus, SosStatus[]> = {
  created: ["pending-transmission", "cancelled"],
  "pending-transmission": ["sent-to-server", "failed", "cancelled"],
  "sent-to-server": ["delivered", "acknowledged", "cancelled"],
  delivered: ["acknowledged", "cancelled"],
  acknowledged: ["assistance-in-progress", "resolved", "cancelled"],
  "assistance-in-progress": ["resolved"],
  resolved: [],
  cancelled: [],
  failed: ["pending-transmission"],
};

export function canTransition(from: SosStatus, to: SosStatus): boolean {
  return SOS_TRANSITIONS[from].includes(to);
}

export function nextSosStatuses(from: SosStatus): SosStatus[] {
  return SOS_TRANSITIONS[from];
}
