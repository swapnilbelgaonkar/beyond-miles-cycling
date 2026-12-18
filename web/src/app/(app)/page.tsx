"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Mountain, MapPin, ArrowRight, AlertTriangle, Sun, Flag, Clock, Navigation, Battery, BellRing } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { riderViews, teamAlerts, teamProgressKm, currentDay, useNow, ROUTE_TOTAL_KM, ROUTE_CUM, activeRequest, riderName } from "@/lib/data/derive";
import { WAYPOINTS } from "@/lib/data/seed";
import { Card, CardHeader, PageHeader, Badge, Avatar, Donut, Button, Progress, Tabs, DemoTag, EmptyState } from "@/components/ui";
import { RiderStatusBadge, FreshnessLabel, BatteryText } from "@/components/status";
import { ChartTooltip, CHART, axisProps } from "@/components/charts";
import { can } from "@/lib/domain/rbac";
import { nextBadge } from "@/lib/domain/milestones";

export default function OverviewPage() {
  const s = useStore();
  const me = useMe()!;
  const now = useNow();
  const [mode, setMode] = useState<"cumulative" | "daily">("cumulative");

  const views = useMemo(() => riderViews(s, now), [s, now]);
  const alerts = useMemo(() => teamAlerts(s, now), [s, now]);
  const day = currentDay(s);
  const teamKm = teamProgressKm(s);
  const pct = teamKm / ROUTE_TOTAL_KM;
  const req = activeRequest(s);
  const reqDone = req ? s.checkins.filter((c) => c.requestId === req.id).length : 0;
  const reqTotal = req?.riderIds.length ?? 0;

  const chartData = useMemo(() => {
    const days = s.days.filter((d) => d.day <= s.expedition.currentDay);
    const rows: { name: string; Planned: number; Actual: number; "Planned total": number; "Actual total": number }[] = [];
    let cumPlan = 0;
    let cumAct = 0;
    for (const d of days) {
      const logs = s.dailyLogs.filter((l) => l.day === d.day);
      const actual = d.day === s.expedition.currentDay ? Object.values(s.live).reduce((a, l) => a + l.todayKm, 0) / Math.max(1, Object.keys(s.live).length) : logs.length ? logs.reduce((a, l) => a + l.km, 0) / logs.length : 0;
      cumPlan += d.plannedKm;
      cumAct += actual;
      rows.push({ name: `D${d.day}`, Planned: d.plannedKm, Actual: Math.round(actual * 10) / 10, "Planned total": cumPlan, "Actual total": Math.round(cumAct) });
    }
    return rows;
  }, [s.days, s.dailyLogs, s.live, s.expedition.currentDay]);

  const myLive = me.riderId ? s.live[me.riderId] : undefined;
  const nb = myLive ? nextBadge(myLive.totalKm) : undefined;
  const dayStart = day ? ROUTE_CUM[day.fromWp] : 0;
  const dayEnd = day ? ROUTE_CUM[day.toWp] : 0;

  if (s.demoRemoved)
    return (
      <>
        <PageHeader title="Overview" />
        <Card>
          <EmptyState icon={Mountain} title="No active expedition data" text="Demonstration records were removed. Live data will appear once riders start recording." action={can(me.role, "admin.manage") ? <Link href="/admin" className="font-medium text-brand">Restore demo data in Administration</Link> : undefined} />
        </Card>
      </>
    );

  return (
    <>
      <PageHeader
        title="Overview"
        sub={
          <>
            Day {s.expedition.currentDay} of {s.days.length} · {day?.title} <DemoTag>Simulated GPS</DemoTag>
          </>
        }
        actions={
          can(me.role, "safety.request-checkin") ? (
            <Link href="/safety">
              <Button variant="outline" icon={BellRing}>
                Request check-in
              </Button>
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-12 gap-6">
        {/* Feature card */}
        <div className="col-span-12 lg:col-span-5">
          <div className="group relative h-full min-h-[230px] overflow-hidden rounded-[var(--radius-feature)] bg-[linear-gradient(135deg,#6843FF,#572CF4)] p-7 text-white shadow-[var(--shadow-brand)] transition duration-250 hover:-translate-y-1 hover:shadow-[0_24px_50px_rgba(91,56,245,0.35)]">
            <svg viewBox="0 0 400 120" className="pointer-events-none absolute -right-6 bottom-0 w-[85%] opacity-20" aria-hidden>
              <path d="M0 120 L70 50 L120 85 L190 20 L260 90 L320 45 L400 110 L400 120 Z" fill="white" />
            </svg>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14px] font-medium text-white/80">
                <Mountain size={18} aria-hidden /> Pune → Thimphu
              </div>
              <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-medium">Team rule: {s.settings.teamRule === "all-riders" ? "all riders" : "majority"}</span>
            </div>
            <div className="mt-6 text-[13px] text-white/70">Team progress along planned route</div>
            <div className="tnum mt-1 text-[42px] font-bold leading-none tracking-[-1.2px]">
              {Math.round(teamKm).toLocaleString("en-IN")} <span className="text-[20px] font-semibold text-white/70">/ {Math.round(ROUTE_TOTAL_KM).toLocaleString("en-IN")} km</span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20" role="progressbar" aria-valuenow={Math.round(pct * 100)} aria-label="Expedition progress">
              <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${pct * 100}%` }} />
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-[13px]">
              <div>
                <div className="text-white/60">Days done</div>
                <div className="tnum text-[17px] font-semibold">{s.expedition.currentDay - 1}</div>
              </div>
              <div>
                <div className="text-white/60">Remaining</div>
                <div className="tnum text-[17px] font-semibold">{Math.round(ROUTE_TOTAL_KM - teamKm).toLocaleString("en-IN")} km</div>
              </div>
              <div>
                <div className="text-white/60">Stage</div>
                <div className="truncate text-[17px] font-semibold">{WAYPOINTS[day?.toWp ?? 0].region}</div>
              </div>
            </div>
            <div className="mt-4 font-mono text-[12px] tracking-[2px] text-white/50">EXP •••• {s.expedition.id.slice(-6).toUpperCase()}</div>
          </div>
        </div>

        {/* Line chart */}
        <Card className="col-span-12 lg:col-span-7" hover>
          <CardHeader
            title="Distance Progress"
            sub="Average validated distance per rider vs plan"
            action={<Tabs value={mode} onChange={setMode} items={[{ value: "cumulative", label: "Cumulative" }, { value: "daily", label: "Daily" }]} />}
          />
          <div className="h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ left: -18, right: 6, top: 6 }}>
                <defs>
                  <linearGradient id="fillA" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.primary} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={CHART.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip content={<ChartTooltip unit=" km" />} cursor={{ stroke: CHART.compare }} />
                <Area type="monotone" dataKey={mode === "cumulative" ? "Planned total" : "Planned"} stroke="#C9C2EE" strokeDasharray="6 5" strokeWidth={2.5} fill="none" animationDuration={650} />
                <Area type="monotone" dataKey={mode === "cumulative" ? "Actual total" : "Actual"} stroke={CHART.primary} strokeWidth={3.5} fill="url(#fillA)" activeDot={{ r: 6, strokeWidth: 3, stroke: "white" }} animationDuration={650} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Bar chart */}
        <Card className="col-span-12 lg:col-span-7" hover>
          <CardHeader title="Daily Ride Time" sub="Average moving vs rest minutes per rider" action={<Link href="/reports" className="text-[13px] font-medium text-brand">Reports</Link>} />
          <div className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={s.days
                  .filter((d) => d.day < s.expedition.currentDay && !d.restDay)
                  .map((d) => {
                    const ls = s.dailyLogs.filter((l) => l.day === d.day);
                    const n = Math.max(1, ls.length);
                    return { name: `D${d.day}`, Moving: Math.round(ls.reduce((a, l) => a + l.movingMin, 0) / n), Rest: Math.round(ls.reduce((a, l) => a + l.restMin, 0) / n) };
                  })}
                margin={{ left: -18, right: 6, top: 6 }}
                barGap={6}
              >
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip content={<ChartTooltip unit=" min" />} cursor={{ fill: "#F7F6FC" }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: CHART.axis }} />
                <Bar dataKey="Moving" fill={CHART.primary} radius={[6, 6, 0, 0]} barSize={12} animationDuration={650} />
                <Bar dataKey="Rest" fill={CHART.compare} radius={[6, 6, 0, 0]} barSize={12} animationDuration={650} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Donut */}
        <Card className="col-span-12 lg:col-span-5" hover>
          <CardHeader title="Check-in Completion" sub={req ? `Latest request: ${req.type}` : "No check-in requested"} action={<Link href="/safety" className="text-[13px] font-medium text-brand">Safety</Link>} />
          <div className="flex flex-col items-center">
            <Donut value={reqTotal ? reqDone / reqTotal : 0} size={190}>
              <div>
                <div className="tnum text-[38px] font-bold tracking-[-1px]">{reqTotal ? Math.round((reqDone / reqTotal) * 100) : 0}%</div>
                <Badge tone={reqDone === reqTotal ? "ok" : "warn"}>
                  {reqDone}/{reqTotal} riders
                </Badge>
              </div>
            </Donut>
            <ul className="mt-4 flex flex-wrap justify-center gap-1.5">
              {views.map((v) => {
                const done = req && s.checkins.some((c) => c.requestId === req.id && c.riderId === v.rider.id);
                return (
                  <li key={v.rider.id}>
                    <Badge tone={done ? "ok" : v.checkin?.state === "overdue-leader" || v.checkin?.state === "overdue-support" ? "warn" : "neutral"}>
                      {v.rider.name.split(" ")[0]} · {done ? "done" : v.checkin?.state.replace("overdue-", "overdue/") ?? "—"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </div>
        </Card>

        {/* Team status */}
        <Card className="col-span-12">
          <CardHeader title="Team Status" sub="Positions are labelled live only when fresh" action={<Link href="/team" className="flex items-center gap-1 text-[13px] font-medium text-brand">Live map <ArrowRight size={14} /></Link>} />
          <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
            {views.map((v) => (
              <Link key={v.rider.id} href={`/team?rider=${v.rider.id}`} className="group flex items-center gap-3 rounded-[18px] border border-line p-3.5 transition hover:-translate-y-[2px] hover:border-transparent hover:bg-[#faf9ff] hover:shadow-[var(--shadow-card)]">
                <Avatar initials={v.rider.initials} color={v.rider.color} size={46} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-semibold">{v.rider.name}</span>
                    {v.rider.id === s.expedition.leaderId && <Badge tone="brand">Leader</Badge>}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <RiderStatusBadge status={v.status} />
                    <FreshnessLabel fresh={v.fresh} ageMs={v.ageMs} />
                  </div>
                </div>
                <div className="text-right text-[12px] text-muted">
                  <div className="tnum text-[17px] font-bold text-ink">{v.live ? v.live.todayKm.toFixed(1) : "—"}<span className="text-[12px] font-medium text-muted"> km</span></div>
                  <div className="flex items-center justify-end gap-1">
                    <Battery size={12} aria-hidden /> {v.live ? <BatteryText pct={v.live.battery} low={s.settings.lowBatteryPct} /> : "—"}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* Today's journey */}
        <Card className="col-span-12 lg:col-span-7" hover>
          <CardHeader title="Today's Journey" sub={day ? `${day.date} · ${day.zone === "Asia/Kolkata" ? "IST" : "Bhutan time"}` : undefined} action={<Link href="/route" className="text-[13px] font-medium text-brand">View route</Link>} />
          {day && (
            <>
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-[13px] text-muted"><MapPin size={14} /> Start</div>
                  <div className="text-[18px] font-semibold">{WAYPOINTS[day.fromWp].name}</div>
                  <div className="tnum text-[13px] text-muted">Depart {day.departure}</div>
                </div>
                <Navigation size={20} className="rotate-90 text-faint" aria-hidden />
                <div className="flex-1 text-right">
                  <div className="flex items-center justify-end gap-2 text-[13px] text-muted"><Flag size={14} /> Destination</div>
                  <div className="text-[18px] font-semibold">{WAYPOINTS[day.toWp].name}</div>
                  <div className="tnum text-[13px] text-muted">ETA ~{day.arrival}</div>
                </div>
              </div>
              <div className="mt-5">
                <Progress value={teamKm - dayStart} max={dayEnd - dayStart} label="Today's team progress" />
                <div className="tnum mt-2 flex justify-between text-[12px] text-muted">
                  <span>{Math.max(0, Math.round(teamKm - dayStart))} km done (team)</span>
                  <span>{day.plannedKm} km planned · +{day.plannedGainM} m (estimate)</span>
                </div>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-3">
                <div className="rounded-[16px] bg-canvas-2 p-3">
                  <div className="flex items-center gap-1.5 text-[12px] text-muted"><Sun size={14} /> Weather</div>
                  <div className="mt-1 text-[14px] font-semibold">31°C · wind 18 km/h</div>
                  <div className="text-[11px] text-faint">Sample forecast · not live</div>
                </div>
                <div className="rounded-[16px] bg-canvas-2 p-3">
                  <div className="flex items-center gap-1.5 text-[12px] text-muted"><Clock size={14} /> Next activity</div>
                  <div className="mt-1 truncate text-[14px] font-semibold">{day.activities.find((a) => !a.done && a.time > "11:00")?.title ?? "—"}</div>
                </div>
                <div className="rounded-[16px] bg-canvas-2 p-3">
                  <div className="flex items-center gap-1.5 text-[12px] text-muted"><Flag size={14} /> {me.riderId ? "Your next badge" : "Accommodation"}</div>
                  <div className="mt-1 truncate text-[14px] font-semibold">
                    {me.riderId ? (nb ? `${nb.name} in ${Math.ceil(nb.km! - (myLive?.totalKm ?? 0))} km` : "All distance badges earned") : s.accommodations.find((a) => a.id === day.accommodationId)?.name ?? "Not booked"}
                  </div>
                </div>
              </div>
            </>
          )}
        </Card>

        {/* Alerts */}
        <Card className="col-span-12 lg:col-span-5" hover>
          <CardHeader title="Team Alerts" sub={`Gap > ${s.settings.maxGapKm} km · off-route > ${s.settings.maxOffRouteKm} km`} />
          {alerts.length === 0 && !views.some((v) => v.activeIncident) ? (
            <EmptyState icon={Flag} title="No alerts" text="All sharing riders are together and on the planned route." />
          ) : (
            <ul className="space-y-2">
              {views.filter((v) => v.activeIncident).map((v) => (
                <li key={v.rider.id} className="flex items-start gap-3 rounded-[16px] bg-bad-soft p-3">
                  <AlertTriangle size={18} className="mt-0.5 text-bad-strong" aria-hidden />
                  <div className="text-[14px]">
                    <div className="font-semibold text-bad-strong">SOS (test): {v.rider.name}</div>
                    <div className="text-muted">Status: {v.activeIncident!.status.replace(/-/g, " ")}</div>
                  </div>
                </li>
              ))}
              {alerts.map((a, i) => (
                <li key={i} className="flex items-start gap-3 rounded-[16px] bg-warn-soft p-3">
                  <AlertTriangle size={18} className="mt-0.5 text-warn" aria-hidden />
                  <div className="text-[14px]">
                    <div className="font-semibold text-ink-2">
                      {riderName(s, a.riderId)} · {a.kind === "behind" ? "Falling behind" : a.kind === "off-route" ? "Off planned route" : "No recent position"}
                    </div>
                    <div className="text-muted">{a.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
