// Geospatial helpers. All distances are in kilometres.

export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371.0088;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance between two points (haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Cumulative distance (km) at each vertex of a polyline. First entry is 0. */
export function cumulativeKm(path: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < path.length; i++) out.push(out[i - 1] + haversineKm(path[i - 1], path[i]));
  return out;
}

export function polylineKm(path: LatLng[]): number {
  const c = cumulativeKm(path);
  return c[c.length - 1] ?? 0;
}

/** Position located `km` along a polyline (clamped to its ends). */
export function pointAlong(path: LatLng[], km: number): LatLng {
  if (path.length === 0) throw new Error("pointAlong: empty path");
  if (path.length === 1 || km <= 0) return path[0];
  const cum = cumulativeKm(path);
  const total = cum[cum.length - 1];
  if (km >= total) return path[path.length - 1];
  let i = 1;
  while (cum[i] < km) i++;
  const segLen = cum[i] - cum[i - 1];
  const t = segLen === 0 ? 0 : (km - cum[i - 1]) / segLen;
  return {
    lat: path[i - 1].lat + (path[i].lat - path[i - 1].lat) * t,
    lng: path[i - 1].lng + (path[i].lng - path[i - 1].lng) * t,
  };
}

export interface RouteProjection {
  /** Distance from route start to the closest point on the route, km. */
  progressKm: number;
  /** Perpendicular distance from the point to the route, km. */
  offRouteKm: number;
}

/**
 * Project a point onto a polyline using a local equirectangular approximation
 * per segment (accurate to well under 1% for segments of a few hundred km).
 */
export function projectOntoRoute(path: LatLng[], p: LatLng): RouteProjection {
  if (path.length < 2) throw new Error("projectOntoRoute: route needs at least 2 points");
  const cum = cumulativeKm(path);
  let best: RouteProjection = { progressKm: 0, offRouteKm: Infinity };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const kx = 111.32 * Math.cos(toRad((a.lat + b.lat) / 2));
    const ky = 110.574;
    const bx = (b.lng - a.lng) * kx;
    const by = (b.lat - a.lat) * ky;
    const px = (p.lng - a.lng) * kx;
    const py = (p.lat - a.lat) * ky;
    const len2 = bx * bx + by * by;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (px * bx + py * by) / len2));
    const dx = px - t * bx;
    const dy = py - t * by;
    const off = Math.sqrt(dx * dx + dy * dy);
    if (off < best.offRouteKm) {
      best = { progressKm: cum[i - 1] + t * (cum[i] - cum[i - 1]), offRouteKm: off };
    }
  }
  return best;
}

/** Offset a point roughly `km` perpendicular-east/north, used by the simulator. */
export function offsetKm(p: LatLng, northKm: number, eastKm: number): LatLng {
  return {
    lat: p.lat + northKm / 110.574,
    lng: p.lng + eastKm / (111.32 * Math.cos(toRad(p.lat))),
  };
}

/** Coarsen a coordinate for approximate sharing (e.g. ~11 km at 1 decimal). */
export function approximate(p: LatLng, decimals = 1): LatLng {
  const f = 10 ** decimals;
  return { lat: Math.round(p.lat * f) / f, lng: Math.round(p.lng * f) / f };
}
