"use client";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Play, Pause, RotateCcw, Users, WifiOff, BatteryLow, Shuffle, Coffee, Flag, Phone, LocateFixed, Gauge, MapPinned } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { riderViews, teamAlerts, teamProgressKm, currentDay, useNow, ROUTE_CUM, nearestWaypointName } from "@/lib/data/derive";
import { WAYPOINTS } from "@/lib/data/seed";
import { pointAlong } from "@/lib/domain/geo";
import { can } from "@/lib/domain/rbac";
import { Card, CardHeader, PageHeader, Avatar, Button, Badge, Tabs, Modal, Field, Input, Select, DemoTag, cx } from "@/components/ui";
import { RouteMap, boundsOf } from "@/components/RouteMap";
import { RiderStatusBadge, FreshnessLabel, BatteryText } from "@/components/status";

export default function TeamPage() {
  const s = useStore();
  const me = useMe()!;
  const now = useNow();
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get("rider") ?? undefined;
  const [zoom, setZoom] = useState<"today" | "full">("today");
  const [regroupOpen, setRegroupOpen] = useState(false);

  const views = useMemo(() => riderViews(s, now), [s, now]);
  const alerts = useMemo(() => teamAlerts(s, now), [s, now]);
  const day = currentDay(s);
  const teamKm = teamProgressKm(s);
  const sel = views.find((v) => v.rider.id === selected);

  const bounds = useMemo(() => {
    if (zoom === "full" || !day) return undefined;
    const pts = [WAYPOINTS[day.fromWp], WAYPOINTS[day.toWp], ...views.filter((v) => v.live).map((v) => v.live!)];
    return boundsOf(pts, 0.25);
  }, [zoom, day, views]);

  const select = (id?: string) => router.replace(id ? `/team?rider=${id}` : "/team", { scroll: false });
  const sim = s.sim;
  const control = can(me.role, "simulator.control");

  return (
    <>
      <PageHeader
        title="Live Team Map"
        sub={<>Six riders · team progress {Math.round(teamKm)} km <DemoTag>Simulated GPS</DemoTag></>}
        actions={
          <>
            <Tabs value={zoom} onChange={setZoom} items={[{ value: "today", label: "Today's segment" }, { value: "full", label: "Full route" }]} />
            {can(me.role, "safety.request-checkin") && (
              <Button icon={Flag} onClick={() => setRegroupOpen(true)}>
                Set regroup point
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 !p-3 xl:col-span-8">
          <RouteMap views={views} pois={s.pois} bounds={bounds} progressKm={teamKm} selected={selected} onSelect={select} height={560} />
        </Card>
        <div className="col-span-12 space-y-6 xl:col-span-4">
          <Card>
            {sel ? (
              <RiderDetail v={sel} onClose={() => select(undefined)} />
            ) : (
              <>
                <CardHeader title="Riders" sub="Select a rider for details" />
                <ul className="space-y-1">
                  {views.map((v) => (
                    <li key={v.rider.id}>
                      <button onClick={() => select(v.rider.id)} className="flex w-full items-center gap-3 rounded-[14px] p-2.5 text-left transition hover:translate-x-[2px] hover:bg-[#faf9ff]">
                        <Avatar initials={v.rider.initials} color={v.rider.color} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">{v.rider.name}</span>
                          <FreshnessLabel fresh={v.fresh} ageMs={v.ageMs} />
                        </span>
                        <RiderStatusBadge status={v.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          <Card>
            <CardHeader title="Separation & route alerts" sub="Uses only fresh (<10 min), accurate (<60 m) positions" />
            {alerts.length === 0 ? (
              <p className="text-[14px] text-muted">No alerts. The group is together.</p>
            ) : (
              <ul className="space-y-2 text-[14px]">
                {alerts.map((a, i) => (
                  <li key={i} className="rounded-[14px] bg-warn-soft p-3">
                    <span className="font-semibold">{s.riders.find((r) => r.id === a.riderId)?.name}</span> — {a.detail}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[12px] text-muted">A lost connection or a route deviation alone is never treated as an accident.</p>
          </Card>
        </div>

        {control && (
          <Card className="col-span-12">
            <CardHeader
              title="GPS simulation (demonstration only)"
              sub="Moves the six riders along the demo corridor. Never available in production builds."
              action={
                <div className="flex gap-2">
                  <Button variant={sim.running ? "outline" : "primary"} icon={sim.running ? Pause : Play} onClick={() => s.setSim({ running: !sim.running })}>
                    {sim.running ? "Pause" : "Run"}
                  </Button>
                  <Button variant="outline" icon={RotateCcw} onClick={s.resetTodayRide}>
                    Restart today
                  </Button>
                </div>
              }
            />
            <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
              <Field label="Speed">
                <Select value={sim.multiplier} onChange={(e) => s.setSim({ multiplier: Number(e.target.value) })}>
                  {[1, 10, 30, 60, 120].map((m) => (
                    <option key={m} value={m}>
                      {m}× real time
                    </option>
                  ))}
                </Select>
              </Field>
              {(
                [
                  ["separationRider", "Rider falls behind", Shuffle],
                  ["offlineRider", "Rider goes offline", WifiOff],
                  ["deviationRider", "Route deviation", MapPinned],
                  ["lowBatteryRider", "Low battery", BatteryLow],
                  ["pausedRider", "Unplanned stop", Coffee],
                ] as const
              ).map(([key, label, Icon]) => (
                <Field key={key} label={label}>
                  <div className="relative">
                    <Icon size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                    <Select className="pl-10" value={sim[key] ?? ""} onChange={(e) => s.setSim({ [key]: e.target.value || undefined })}>
                      <option value="">Off</option>
                      {s.riders.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </Field>
              ))}
            </div>
          </Card>
        )}
      </div>

      <RegroupModal open={regroupOpen} onClose={() => setRegroupOpen(false)} defaultKm={day ? Math.round(Math.min(ROUTE_CUM[day.toWp], teamKm + 15)) : 0} />
    </>
  );
}

function RiderDetail({ v, onClose }: { v: ReturnType<typeof riderViews>[number]; onClose: () => void }) {
  const s = useStore();
  const day = currentDay(s);
  const last = s.checkins.filter((c) => c.riderId === v.rider.id).sort((a, b) => b.at - a.at)[0];
  const remaining = day && v.live ? Math.max(0, ROUTE_CUM[day.toWp] - v.live.progressKm) : null;
  return (
    <div>
      <div className="flex items-start gap-3">
        <Avatar initials={v.rider.initials} color={v.rider.color} size={56} ring />
        <div className="min-w-0 flex-1">
          <div className="text-[20px] font-bold">{v.rider.name}</div>
          <div className="mt-1 flex flex-wrap gap-2">
            <RiderStatusBadge status={v.status} />
          </div>
        </div>
        <button onClick={onClose} className="text-[13px] font-medium text-brand">
          All riders
        </button>
      </div>
      {!v.rider.consent.teamLocation ? (
        <p className="mt-5 text-[14px] text-muted">This rider has turned off location sharing with the team.</p>
      ) : (
        <dl className="mt-5 grid grid-cols-2 gap-3 text-[13px]">
          <Item icon={LocateFixed} label={v.fresh === "live" ? "Current position" : "Last known position"}>
            {v.live?.updatedAt ? (
              <>
                <span className="block">{nearestWaypointName(v.live.progressKm)}</span>
                <FreshnessLabel fresh={v.fresh} ageMs={v.ageMs} /> · ±{v.live.accuracyM} m
              </>
            ) : (
              "No position"
            )}
          </Item>
          <Item icon={Gauge} label="Speed">
            {v.fresh === "live" && v.live ? `${v.live.speedKmh.toFixed(1)} km/h` : "Not recent"}
          </Item>
          <Item icon={Users} label="Today">{v.live ? `${v.live.todayKm.toFixed(1)} km` : "—"}</Item>
          <Item icon={Flag} label="To destination">{remaining != null ? `${remaining.toFixed(1)} km` : "—"}</Item>
          <Item icon={BatteryLow} label="Battery">{v.live ? <BatteryText pct={v.live.battery} low={s.settings.lowBatteryPct} /> : "—"}</Item>
          <Item icon={MapPinned} label="Off route">{v.live ? `${v.live.offRouteKm.toFixed(2)} km` : "—"}</Item>
          <div className="col-span-2 rounded-[14px] bg-canvas-2 p-3">
            <div className="text-muted">Last check-in</div>
            <div className="font-semibold">{last ? `${last.response.replace("-", " ")} · ${new Date(last.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : "None"}</div>
            {v.checkin && v.checkin.state !== "completed" && <div className="mt-1 text-[12px] text-muted">{v.checkin.message}</div>}
          </div>
        </dl>
      )}
      <div className="mt-4 flex gap-2">
        <Button variant="outline" icon={Phone} disabled title="Calling is disabled for demo accounts">
          Call
        </Button>
        <Badge tone="neutral">Contact disabled in demo</Badge>
      </div>
    </div>
  );
}

function Item({ icon: Icon, label, children }: { icon: typeof Gauge; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] bg-canvas-2 p-3">
      <dt className="flex items-center gap-1.5 text-muted">
        <Icon size={13} aria-hidden /> {label}
      </dt>
      <dd className={cx("tnum mt-0.5 font-semibold text-ink-2")}>{children}</dd>
    </div>
  );
}

function RegroupModal({ open, onClose, defaultKm }: { open: boolean; onClose: () => void; defaultKm: number }) {
  const create = useStore((s) => s.createRegroup);
  const [name, setName] = useState("Regroup point");
  const [km, setKm] = useState<number | "">("");
  const val = km === "" ? defaultKm : km;
  const p = pointAlong(WAYPOINTS, val);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create regrouping point"
      description="All riders are notified in-app. The point is added to the route as verified by the leader."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              create(name.trim() || "Regroup point", val);
              onClose();
            }}
          >
            Create & notify
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Route kilometre" hint={`≈ ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)} · ${nearestWaypointName(val)}`}>
          <Input type="number" min={0} value={km === "" ? defaultKm : km} onChange={(e) => setKm(e.target.value === "" ? "" : Number(e.target.value))} />
        </Field>
      </div>
    </Modal>
  );
}
