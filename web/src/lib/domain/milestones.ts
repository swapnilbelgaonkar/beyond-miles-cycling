// Milestone engine: distance badges, idempotent awarding, team progress rules.

export interface BadgeDef {
  id: string;
  name: string;
  km?: number; // distance threshold, individual
  kind: "distance" | "geographic" | "completion";
  description: string;
}

export const DEFAULT_BADGES: BadgeDef[] = [
  { id: "first-pedal", name: "First Pedal", km: 10, kind: "distance", description: "First 10 km ridden" },
  { id: "momentum", name: "Momentum", km: 50, kind: "distance", description: "50 km ridden" },
  { id: "century", name: "Century Rider", km: 100, kind: "distance", description: "100 km ridden" },
  { id: "explorer", name: "Explorer", km: 250, kind: "distance", description: "250 km ridden" },
  { id: "endurance", name: "Endurance", km: 500, kind: "distance", description: "500 km ridden" },
  { id: "trailblazer", name: "Trailblazer", km: 1000, kind: "distance", description: "1,000 km ridden" },
  { id: "long-rider", name: "Long Rider", km: 1500, kind: "distance", description: "1,500 km ridden" },
  { id: "limitless", name: "Limitless", km: 2000, kind: "distance", description: "2,000 km ridden" },
  { id: "beyond-boundaries", name: "Beyond Boundaries", kind: "geographic", description: "International border crossing" },
  { id: "journey-completed", name: "Journey Completed", kind: "completion", description: "Final destination reached" },
];

export interface Achievement {
  /** Idempotency key: one award per rider per badge per expedition. */
  key: string;
  expeditionId: string;
  riderId: string;
  badgeId: string;
  awardedAt: number;
  distanceKm: number;
}

export const achievementKey = (expeditionId: string, riderId: string, badgeId: string) =>
  `${expeditionId}:${riderId}:${badgeId}`;

/**
 * Returns only the NEW achievements earned for a rider's validated cycling
 * distance. Existing keys are never re-awarded.
 */
export function newDistanceAwards(
  expeditionId: string,
  riderId: string,
  cyclingKm: number,
  existing: ReadonlySet<string>,
  now: number,
  badges: BadgeDef[] = DEFAULT_BADGES,
): Achievement[] {
  const out: Achievement[] = [];
  for (const b of badges) {
    if (b.kind !== "distance" || b.km == null || cyclingKm < b.km) continue;
    const key = achievementKey(expeditionId, riderId, b.id);
    if (existing.has(key)) continue;
    out.push({ key, expeditionId, riderId, badgeId: b.id, awardedAt: now, distanceKm: b.km });
  }
  return out;
}

export function nextBadge(cyclingKm: number, badges: BadgeDef[] = DEFAULT_BADGES): BadgeDef | undefined {
  return badges
    .filter((b) => b.kind === "distance" && b.km != null && b.km > cyclingKm)
    .sort((a, b) => a.km! - b.km!)[0];
}

export type TeamCompletionRule = "all-riders" | "majority";

/**
 * Team progress along the planned route. Never the sum of individual distances.
 * - all-riders: the team has progressed as far as its rearmost rider.
 * - majority: the distance that at least half the team (rounded up) has reached.
 */
export function teamRouteProgressKm(riderProgressKm: number[], rule: TeamCompletionRule): number {
  if (riderProgressKm.length === 0) return 0;
  const sorted = [...riderProgressKm].sort((a, b) => b - a);
  if (rule === "all-riders") return sorted[sorted.length - 1];
  const need = Math.ceil(sorted.length / 2);
  return sorted[need - 1];
}
