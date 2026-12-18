import { describe, expect, it } from "vitest";
import { haversineKm, pointAlong, polylineKm, projectOntoRoute, offsetKm } from "./geo";
import { validateTrack, rideStats, freshness, type GpsSample } from "./tracking";
import { newDistanceAwards, achievementKey, teamRouteProgressKm, nextBadge } from "./milestones";
import { toMinor, computeShares, balances, settlementPlan, convertMinor, SplitError, formatMinor } from "./finance";
import { assessCheckin, detectSeparation, canTransition } from "./safety";
import { localToUtc, sortByInstant } from "./time";
import { can, assertCan } from "./rbac";

const PUNE = { lat: 18.5204, lng: 73.8567 };
const MUMBAI = { lat: 19.076, lng: 72.8777 };

describe("geo", () => {
  it("haversine Pune–Mumbai ≈ 120 km", () => {
    expect(haversineKm(PUNE, MUMBAI)).toBeGreaterThan(115);
    expect(haversineKm(PUNE, MUMBAI)).toBeLessThan(125);
  });
  it("pointAlong clamps and interpolates", () => {
    const path = [PUNE, MUMBAI];
    expect(pointAlong(path, -5)).toEqual(PUNE);
    expect(pointAlong(path, 1e6)).toEqual(MUMBAI);
    const mid = pointAlong(path, polylineKm(path) / 2);
    expect(haversineKm(PUNE, mid)).toBeCloseTo(polylineKm(path) / 2, 0);
  });
  it("projectOntoRoute recovers progress and off-route distance", () => {
    const path = [PUNE, MUMBAI];
    const on = pointAlong(path, 40);
    const p = projectOntoRoute(path, on);
    expect(p.progressKm).toBeCloseTo(40, 0);
    expect(p.offRouteKm).toBeLessThan(0.2);
    const off = projectOntoRoute(path, offsetKm(on, 3, 3));
    expect(off.offRouteKm).toBeGreaterThan(2);
  });
});

describe("tracking", () => {
  const mk = (i: number, km: number, acc = 10): GpsSample => ({ ...offsetKm(PUNE, km, 0), t: i * 60_000, accuracyM: acc });
  it("rejects poor accuracy, duplicates and implausible jumps without mutating input", () => {
    const raw = [mk(0, 0), mk(1, 0.3), mk(1, 0.3), mk(2, 0.6, 500), mk(3, 30), mk(4, 0.9)];
    const copy = JSON.parse(JSON.stringify(raw));
    const v = validateTrack(raw);
    expect(v.accepted.length).toBe(3);
    expect(v.rejected.map((r) => r.reason).sort()).toEqual(["duplicate", "implausible-speed", "poor-accuracy"]);
    expect(raw).toEqual(copy);
  });
  it("reports gaps instead of fabricating distance", () => {
    const s = [mk(0, 0), mk(1, 0.3), mk(30, 9)];
    const st = rideStats(s);
    expect(st.gaps.length).toBe(1);
    expect(st.distanceKm).toBeCloseTo(0.3, 1);
  });
  it("never labels old positions live", () => {
    expect(freshness(0, 60_000)).toBe("live");
    expect(freshness(0, 5 * 60_000)).toBe("recent");
    expect(freshness(0, 60 * 60_000)).toBe("stale");
    expect(freshness(null, 0)).toBe("unknown");
  });
});

describe("milestones", () => {
  it("awards each badge once (idempotent)", () => {
    const first = newDistanceAwards("e1", "r1", 120, new Set(), 1);
    expect(first.map((a) => a.badgeId)).toEqual(["first-pedal", "momentum", "century"]);
    const again = newDistanceAwards("e1", "r1", 130, new Set(first.map((a) => a.key)), 2);
    expect(again).toEqual([]);
    expect(achievementKey("e1", "r1", "century")).toBe("e1:r1:century");
    expect(nextBadge(120)?.id).toBe("explorer");
  });
  it("team progress is never a sum", () => {
    const p = [100, 120, 95, 130, 110, 101];
    expect(teamRouteProgressKm(p, "all-riders")).toBe(95);
    expect(teamRouteProgressKm(p, "majority")).toBe(110);
    expect(teamRouteProgressKm(p, "all-riders")).toBeLessThan(p.reduce((a, b) => a + b));
  });
});

describe("finance", () => {
  it("parses money exactly", () => {
    expect(toMinor("1234.5")).toBe(123450);
    expect(toMinor(0.1 + 0.2)).toBe(30);
    expect(() => toMinor("12.345")).toThrow();
    expect(formatMinor(123450)).toBe("₹1,234.50");
  });
  it("equal split distributes remainder and sums exactly", () => {
    const s = computeShares({ method: "equal", totalMinor: 100_01, payerId: "a", participants: ["a", "b", "c", "d", "e", "f"] });
    expect(Object.values(s).reduce((a, b) => a + b)).toBe(100_01);
    expect(Math.max(...Object.values(s)) - Math.min(...Object.values(s))).toBeLessThanOrEqual(1);
  });
  it("custom and percentage splits must match the total", () => {
    expect(() => computeShares({ method: "custom", totalMinor: 1000, payerId: "a", participants: ["a", "b"], values: { a: 400, b: 500 } })).toThrow(SplitError);
    const pct = computeShares({ method: "percentage", totalMinor: 1001, payerId: "a", participants: ["a", "b", "c"], values: { a: 3333, b: 3333, c: 3334 } });
    expect(Object.values(pct).reduce((x, y) => x + y)).toBe(1001);
    expect(() => computeShares({ method: "percentage", totalMinor: 1000, payerId: "a", participants: ["a"], values: { a: 9000 } })).toThrow(SplitError);
  });
  it("settles balances to zero", () => {
    const members = ["a", "b", "c"];
    const e1 = { payerId: "a", amountMinor: 9000, shares: computeShares({ method: "equal", totalMinor: 9000, payerId: "a", participants: members }) };
    const e2 = { payerId: "b", amountMinor: 3000, shares: computeShares({ method: "equal", totalMinor: 3000, payerId: "b", participants: members }) };
    const bal = balances(members, [e1, e2], []);
    expect(bal.reduce((s, b) => s + b.netMinor, 0)).toBe(0);
    const plan = settlementPlan(bal);
    const after = balances(members, [e1, e2], plan);
    expect(after.every((b) => b.netMinor === 0)).toBe(true);
  });
  it("converts with exact decimal rates", () => {
    expect(convertMinor(10_000, "1.0000")).toBe(10_000);
    expect(convertMinor(333, "0.5")).toBe(167);
  });
});

describe("safety", () => {
  const due = 1_000_000;
  it("escalates through reminder → leader → support", () => {
    expect(assessCheckin(due, null, due - 1, due).state).toBe("upcoming");
    expect(assessCheckin(due, null, due + 60_000, due).state).toBe("due");
    expect(assessCheckin(due, null, due + 15 * 60_000, due).state).toBe("overdue-leader");
    expect(assessCheckin(due, null, due + 40 * 60_000, due).state).toBe("overdue-support");
    expect(assessCheckin(due, due + 5, due + 40 * 60_000, due).state).toBe("completed");
  });
  it("distinguishes network loss from an incident", () => {
    const a = assessCheckin(due, null, due + 60 * 60_000, due - 60 * 60_000);
    expect(a.hint).toBe("network-lost");
    expect(a.message).toMatch(/does not indicate an emergency/);
  });
  it("separation uses only fresh, accurate positions", () => {
    const now = 10_000_000;
    const alerts = detectSeparation(
      [
        { riderId: "a", progressKm: 100, offRouteKm: 0, updatedAt: now, accuracyM: 10, sharing: true },
        { riderId: "b", progressKm: 85, offRouteKm: 0, updatedAt: now, accuracyM: 10, sharing: true },
        { riderId: "c", progressKm: 10, offRouteKm: 0, updatedAt: now - 3_600_000, accuracyM: 10, sharing: true },
        { riderId: "d", progressKm: 99, offRouteKm: 4, updatedAt: now, accuracyM: 10, sharing: true },
      ],
      now,
    );
    expect(alerts).toContainEqual(expect.objectContaining({ riderId: "b", kind: "behind" }));
    expect(alerts).toContainEqual(expect.objectContaining({ riderId: "c", kind: "no-recent-position" }));
    expect(alerts.find((x) => x.riderId === "c" && x.kind === "behind")).toBeUndefined();
    expect(alerts).toContainEqual(expect.objectContaining({ riderId: "d", kind: "off-route" }));
  });
  it("SOS cannot jump to resolved without acknowledgement", () => {
    expect(canTransition("pending-transmission", "resolved")).toBe(false);
    expect(canTransition("acknowledged", "resolved")).toBe(true);
  });
});

describe("time", () => {
  it("orders activities across the India–Bhutan zone change by instant", () => {
    // 07:00 Bhutan is 06:30 India: it happens BEFORE 06:45 IST.
    const sorted = sortByInstant([
      { id: "ist", date: "2027-02-10", time: "06:45", zone: "Asia/Kolkata" as const },
      { id: "btt", date: "2027-02-10", time: "07:00", zone: "Asia/Thimphu" as const },
    ]);
    expect(sorted.map((s) => s.id)).toEqual(["btt", "ist"]);
    expect(localToUtc("2027-02-10", "07:00", "Asia/Thimphu")).toBe(Date.UTC(2027, 1, 10, 1, 0));
  });
});

describe("rbac", () => {
  it("family cannot read messages or expenses; super admin cannot read chats", () => {
    expect(can("family", "messages.view")).toBe(false);
    expect(can("family", "expenses.view")).toBe(false);
    expect(can("super-admin", "messages.view")).toBe(false);
    expect(() => assertCan("cyclist", "route.approve")).toThrow();
    expect(can("leader", "route.approve")).toBe(true);
  });
});
