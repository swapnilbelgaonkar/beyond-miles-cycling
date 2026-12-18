"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileSpreadsheet, Map as MapIcon, Info } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { Card, CardHeader, PageHeader, Button, Select, Table, Tr, Avatar, Badge } from "@/components/ui";
import { ChartTooltip, CHART, axisProps } from "@/components/charts";
import { downloadCsv, downloadDailyReport, downloadRouteGpx } from "@/lib/reports";
import { can } from "@/lib/domain/rbac";

export default function ReportsPage() {
  const s = useStore();
  const me = useMe()!;
  // Cyclists see team distance metrics plus their own detail; wellness data is never shown here.
  const [rider, setRider] = useState<string>(me.riderId ?? "all");
  const days = s.days.filter((d) => d.day <= s.expedition.currentDay && !d.restDay);

  const dayKm = (rid: string, day: number) => (day === s.expedition.currentDay ? s.live[rid]?.todayKm ?? 0 : s.dailyLogs.find((l) => l.riderId === rid && l.day === day)?.km ?? 0);

  const cumulative = useMemo(() => {
    const acc: Record<string, number> = {};
    return days.map((d) => {
      const row: Record<string, number | string> = { name: `D${d.day}` };
      for (const r of s.riders) {
        acc[r.id] = (acc[r.id] ?? 0) + dayKm(r.id, d.day);
        row[r.name.split(" ")[0]] = Math.round(acc[r.id]);
      }
      return row;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.dailyLogs, s.live, s.riders, s.days]);

  const daily = days.map((d) => ({ name: `D${d.day}`, Planned: d.plannedKm, Actual: Math.round((rider === "all" ? s.riders.reduce((a, r) => a + dayKm(r.id, d.day), 0) / s.riders.length : dayKm(rider, d.day)) * 10) / 10 }));

  const rows = s.riders.map((r) => {
    const logs = s.dailyLogs.filter((l) => l.riderId === r.id);
    const l = s.live[r.id];
    const moving = logs.reduce((a, x) => a + x.movingMin, 0) + (l?.movingMin ?? 0);
    const total = l?.totalKm ?? logs.reduce((a, x) => a + x.km, 0);
    return {
      r,
      total,
      avg: moving ? total / (moving / 60) : 0,
      moving,
      longest: Math.max(0, ...logs.map((x) => x.km)),
      gain: logs.reduce((a, x) => a + x.gainM, 0),
      badges: s.achievements.filter((a) => a.riderId === r.id).length,
      checkins: s.checkins.filter((c) => c.riderId === r.id).length,
    };
  });

  const exportLogs = () =>
    downloadCsv("beyond-miles-daily-logs.csv", [
      ["Rider", "Day", "Distance km", "Moving min", "Rest min", "Elevation gain m", "Avg km/h", "Source"],
      ...s.dailyLogs.map((l) => [s.riders.find((r) => r.id === l.riderId)?.name, l.day, l.km, l.movingMin, l.restMin, l.gainM, l.avgKmh, "demonstration data"]),
    ]);

  return (
    <>
      <PageHeader
        title="Reports"
        sub="Individual and team analytics · all values here come from demonstration data"
        actions={
          <>
            <Button variant="outline" icon={FileSpreadsheet} onClick={exportLogs}>Daily logs CSV</Button>
            <Button variant="outline" icon={MapIcon} onClick={() => downloadRouteGpx("published")}>Route GPX</Button>
            <Button icon={Download} onClick={() => downloadDailyReport(s)}>Today&apos;s report</Button>
          </>
        }
      />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 xl:col-span-7" hover>
          <CardHeader title="Cumulative distance by rider" sub="Validated cycling km" />
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cumulative} margin={{ left: -12, right: 8, top: 6 }}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip content={<ChartTooltip unit=" km" />} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                {s.riders.map((r) => (
                  <Line key={r.id} type="monotone" dataKey={r.name.split(" ")[0]} stroke={r.color} strokeWidth={r.id === me.riderId ? 4 : 2.5} dot={false} animationDuration={700} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="col-span-12 xl:col-span-5" hover>
          <CardHeader
            title="Planned vs actual"
            action={
              <Select className="!h-10 w-44 text-[13px]" value={rider} onChange={(e) => setRider(e.target.value)} aria-label="Rider filter">
                <option value="all">Team average</option>
                {s.riders.map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </Select>
            }
          />
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={daily} margin={{ left: -12, right: 8, top: 6 }} barGap={4}>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip content={<ChartTooltip unit=" km" />} cursor={{ fill: "#F7F6FC" }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Planned" fill={CHART.compare} radius={[6, 6, 0, 0]} barSize={12} />
                <Bar dataKey="Actual" fill={CHART.primary} radius={[6, 6, 0, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="flex items-center gap-1.5 text-[12px] text-muted"><Info size={12} /> Today&apos;s bar is in progress.</p>
        </Card>

        <Card className="col-span-12">
          <CardHeader title="Rider summary" sub="Moving time excludes GPS gaps; gaps are reported, never filled in" />
          <Table head={["Rider", "Total km", "Avg moving km/h", "Moving time", "Longest day", "Elev. gain", "Badges", "Check-ins"]}>
            {rows.map((x) => (
              <Tr key={x.r.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <Avatar initials={x.r.initials} color={x.r.color} size={32} />
                    <span className="font-medium">{x.r.name}</span>
                    {x.r.id === me.riderId && <Badge tone="brand">You</Badge>}
                  </div>
                </td>
                <td className="tnum font-semibold">{x.total.toFixed(1)}</td>
                <td className="tnum">{x.avg.toFixed(1)}</td>
                <td className="tnum">{Math.floor(x.moving / 60)} h {Math.round(x.moving % 60)} m</td>
                <td className="tnum">{x.longest.toFixed(1)} km</td>
                <td className="tnum">{x.gain.toLocaleString("en-IN")} m</td>
                <td className="tnum">{x.badges}</td>
                <td className="tnum">{x.checkins}</td>
              </Tr>
            ))}
          </Table>
          {!can(me.role, "safety.manage") && <p className="mt-3 text-[12px] text-muted">Personal wellness logs are private and are not part of team reports.</p>}
        </Card>
      </div>
    </>
  );
}
