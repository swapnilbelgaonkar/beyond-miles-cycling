"use client";
import { useMemo } from "react";
import { WAYPOINTS } from "@/lib/data/seed";
import type { Poi, Waypoint } from "@/lib/data/types";
import type { RiderView } from "@/lib/data/derive";
import { pointAlong, type LatLng } from "@/lib/domain/geo";

export interface MapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export function boundsOf(points: LatLng[], padFrac = 0.12): MapBounds {
  let minLat = Infinity,
    maxLat = -Infinity,
    minLng = Infinity,
    maxLng = -Infinity;
  for (const p of points) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
  }
  const dLat = Math.max(0.05, maxLat - minLat) * padFrac;
  const dLng = Math.max(0.05, maxLng - minLng) * padFrac;
  return { minLat: minLat - dLat, maxLat: maxLat + dLat, minLng: minLng - dLng, maxLng: maxLng + dLng };
}

const POI_COLOR: Partial<Record<Poi["category"], string>> = {
  hazard: "#E08A00",
  hospital: "#DC2626",
  pharmacy: "#DC2626",
  water: "#2F7BEA",
  regroup: "#5B38F5",
  border: "#171729",
  repair: "#1FA971",
};

export function RouteMap({
  views,
  pois = [],
  bounds,
  route = WAYPOINTS,
  progressKm,
  selected,
  onSelect,
  height = 420,
  showLabels = true,
}: {
  views: RiderView[];
  pois?: Poi[];
  bounds?: MapBounds;
  route?: Waypoint[];
  progressKm?: number;
  selected?: string;
  onSelect?: (riderId: string) => void;
  height?: number;
  showLabels?: boolean;
}) {
  const W = 1000;
  const H = 620;
  const b = bounds ?? boundsOf(route);
  const midLat = (b.minLat + b.maxLat) / 2;
  const kx = Math.cos((midLat * Math.PI) / 180);
  const spanX = (b.maxLng - b.minLng) * kx;
  const spanY = b.maxLat - b.minLat;
  const scale = Math.min(W / spanX, H / spanY);
  const ox = (W - spanX * scale) / 2;
  const oy = (H - spanY * scale) / 2;
  const P = (p: LatLng) => [ox + (p.lng - b.minLng) * kx * scale, oy + (b.maxLat - p.lat) * scale] as const;

  const path = route.map((w) => P(w).join(",")).join(" ");
  const done = useMemo(() => {
    if (progressKm == null) return null;
    const pts: LatLng[] = [];
    // Sample the completed part densely so it overlays the route exactly.
    for (let km = 0; km <= progressKm; km += Math.max(2, progressKm / 200)) pts.push(pointAlong(route, km));
    pts.push(pointAlong(route, progressKm));
    return pts.map((p) => P(p).join(",")).join(" ");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressKm, route, b.minLat, b.maxLat, b.minLng, b.maxLng]);

  const inView = (p: LatLng) => p.lat >= b.minLat && p.lat <= b.maxLat && p.lng >= b.minLng && p.lng <= b.maxLng;

  return (
    <div className="relative w-full overflow-hidden rounded-[22px] bg-[#f7f6fd]" style={{ aspectRatio: `${W} / ${H}`, maxHeight: height, marginInline: "auto" }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" role="img" aria-label="Schematic map of the planned route with rider positions">
        <defs>
          <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#ecebf5" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill="url(#grid)" />
        <polyline points={path} fill="none" stroke="#d9d2fd" strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={path} fill="none" stroke="#8f78fa" strokeWidth={3} strokeDasharray="10 8" strokeLinejoin="round" strokeLinecap="round" />
        {done && <polyline points={done} fill="none" stroke="#5B38F5" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />}

        {route.filter(inView).map((w) => {
          const [x, y] = P(w);
          const special = w.kind !== "city";
          return (
            <g key={w.id}>
              <circle cx={x} cy={y} r={special ? 9 : 6} fill="white" stroke={w.kind === "border" ? "#171729" : "#5B38F5"} strokeWidth={special ? 4 : 3} />
              {showLabels && (
                <text x={x + 12} y={y - 10} fontSize={special ? 22 : 18} fontWeight={special ? 700 : 500} fill="#4a4a5e" style={{ paintOrder: "stroke", stroke: "#f7f6fd", strokeWidth: 5 }}>
                  {w.name}
                </text>
              )}
            </g>
          );
        })}

        {pois.filter(inView).map((p) => {
          const [x, y] = P(p);
          const c = POI_COLOR[p.category] ?? "#86869A";
          return (
            <g key={p.id} transform={`translate(${x} ${y}) rotate(45)`}>
              <title>{`${p.name} (${p.category}, ${p.verification.replace(/-/g, " ")})`}</title>
              <rect x={-7} y={-7} width={14} height={14} rx={3} fill={p.verification === "unverified-report" ? "white" : c} stroke={c} strokeWidth={3} strokeDasharray={p.verification === "unverified-report" ? "4 3" : undefined} />
            </g>
          );
        })}

        {views.map((v) => {
          if (!v.live || v.live.updatedAt == null || !v.rider.consent.teamLocation) return null;
          if (!inView(v.live)) return null;
          const [x, y] = P(v.live);
          const stale = v.fresh !== "live";
          const sos = v.status === "sos";
          const isSel = selected === v.rider.id;
          return (
            <g key={v.rider.id} transform={`translate(${x} ${y})`} onClick={() => onSelect?.(v.rider.id)} style={{ cursor: onSelect ? "pointer" : undefined }} role="button" aria-label={`${v.rider.name}, ${v.status}`}>
              <title>{`${v.rider.name} — ${stale ? "last known position" : "live"}`}</title>
              {!stale && <circle r={20} fill={sos ? "#DC2626" : v.rider.color} className="pulse-ring" />}
              {sos && <circle r={30} fill="none" stroke="#DC2626" strokeWidth={4} />}
              <circle r={isSel ? 24 : 20} fill={stale ? "white" : v.rider.color} stroke={stale ? v.rider.color : "white"} strokeWidth={4} strokeDasharray={stale ? "5 4" : undefined} opacity={v.fresh === "stale" ? 0.75 : 1} />
              <text textAnchor="middle" dy="6" fontSize={16} fontWeight={700} fill={stale ? v.rider.color : "white"}>
                {v.rider.initials}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-x-4 gap-y-1 rounded-[12px] bg-white/85 px-3 py-2 text-[11px] text-muted backdrop-blur">
        <span className="flex items-center gap-1.5"><span className="h-[3px] w-5 rounded bg-brand" /> Team progress</span>
        <span className="flex items-center gap-1.5"><span className="h-[3px] w-5 rounded border-t-2 border-dashed border-[#8f78fa]" /> Planned (illustrative)</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-brand" /> Live</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full border-2 border-dashed border-brand bg-white" /> Last known</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rotate-45 border-2 border-dashed border-warn bg-white" /> Unverified report</span>
      </div>
      <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-white/85 px-3 py-1 text-[11px] font-medium text-muted backdrop-blur">Schematic · demo corridor, not a verified route</div>
    </div>
  );
}
