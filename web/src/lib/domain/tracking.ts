// GPS sample validation, ride statistics and location freshness.
import { haversineKm, type LatLng } from "./geo";

export interface GpsSample extends LatLng {
  t: number; // epoch ms (UTC)
  accuracyM: number;
  altitudeM?: number;
}

export interface ValidationConfig {
  maxAccuracyM: number; // reject fixes worse than this
  maxSpeedKmh: number; // reject physically implausible jumps for a bicycle
}

export const DEFAULT_VALIDATION: ValidationConfig = { maxAccuracyM: 50, maxSpeedKmh: 90 };

export type RejectReason = "poor-accuracy" | "implausible-speed" | "out-of-order" | "duplicate";

export interface ValidatedTrack {
  accepted: GpsSample[];
  rejected: { sample: GpsSample; reason: RejectReason }[];
}

/**
 * Validates an append-only GPS stream. Raw samples are never mutated; rejected
 * samples are kept with a reason so corrections stay auditable.
 */
export function validateTrack(samples: GpsSample[], cfg = DEFAULT_VALIDATION): ValidatedTrack {
  const accepted: GpsSample[] = [];
  const rejected: ValidatedTrack["rejected"] = [];
  for (const s of samples) {
    const prev = accepted[accepted.length - 1];
    if (s.accuracyM > cfg.maxAccuracyM) {
      rejected.push({ sample: s, reason: "poor-accuracy" });
      continue;
    }
    if (prev) {
      if (s.t === prev.t) {
        rejected.push({ sample: s, reason: "duplicate" });
        continue;
      }
      if (s.t < prev.t) {
        rejected.push({ sample: s, reason: "out-of-order" });
        continue;
      }
      const kmh = haversineKm(prev, s) / ((s.t - prev.t) / 3_600_000);
      if (kmh > cfg.maxSpeedKmh) {
        rejected.push({ sample: s, reason: "implausible-speed" });
        continue;
      }
    }
    accepted.push(s);
  }
  return { accepted, rejected };
}

export interface RideStats {
  distanceKm: number;
  movingMs: number;
  elapsedMs: number;
  restMs: number;
  avgMovingKmh: number;
  maxKmh: number;
  elevationGainM: number;
  /** Gaps longer than the gap threshold: reported, never interpolated. */
  gaps: { from: number; to: number }[];
}

/**
 * Compute ride statistics from validated samples. A segment counts as moving
 * when its speed is at or above `movingKmh`. Gaps longer than `gapMs` are not
 * counted as distance or moving time and are surfaced to the user instead.
 */
export function rideStats(samples: GpsSample[], movingKmh = 3, gapMs = 5 * 60_000): RideStats {
  let distanceKm = 0,
    movingMs = 0,
    maxKmh = 0,
    gain = 0;
  const gaps: RideStats["gaps"] = [];
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    const dt = b.t - a.t;
    if (dt <= 0) continue;
    if (dt > gapMs) {
      gaps.push({ from: a.t, to: b.t });
      continue;
    }
    const d = haversineKm(a, b);
    const kmh = d / (dt / 3_600_000);
    if (kmh >= movingKmh) {
      distanceKm += d;
      movingMs += dt;
      maxKmh = Math.max(maxKmh, kmh);
    }
    if (a.altitudeM != null && b.altitudeM != null && b.altitudeM > a.altitudeM) gain += b.altitudeM - a.altitudeM;
  }
  const elapsedMs = samples.length > 1 ? samples[samples.length - 1].t - samples[0].t : 0;
  return {
    distanceKm,
    movingMs,
    elapsedMs,
    restMs: Math.max(0, elapsedMs - movingMs - gaps.reduce((s, g) => s + (g.to - g.from), 0)),
    avgMovingKmh: movingMs > 0 ? distanceKm / (movingMs / 3_600_000) : 0,
    maxKmh,
    elevationGainM: Math.round(gain),
    gaps,
  };
}

export type Freshness = "live" | "recent" | "stale" | "unknown";

export interface FreshnessConfig {
  liveMs: number;
  recentMs: number;
}

export const DEFAULT_FRESHNESS: FreshnessConfig = { liveMs: 90_000, recentMs: 10 * 60_000 };

/** A position is only "live" when it is fresh. Old positions are never labelled live. */
export function freshness(lastUpdate: number | null | undefined, now: number, cfg = DEFAULT_FRESHNESS): Freshness {
  if (lastUpdate == null) return "unknown";
  const age = now - lastUpdate;
  if (age <= cfg.liveMs) return "live";
  if (age <= cfg.recentMs) return "recent";
  return "stale";
}

export function formatAge(ms: number): string {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ${m % 60} min ago`;
  return `${Math.floor(h / 24)} d ago`;
}
