"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Settings, Award, ShieldCheck, Route, Wallet, Bell, Siren, MessageSquare, CloudSun, Package, type LucideIcon } from "lucide-react";
import { Line, LineChart, ResponsiveContainer } from "recharts";
import { useStore, useMe } from "@/lib/data/store";
import { useNow } from "@/lib/data/derive";
import { ROLE_LABEL } from "@/lib/domain/rbac";
import { Avatar, Badge, cx } from "./ui";

const CAT: Record<string, [LucideIcon, string]> = {
  milestone: [Award, "bg-brand-soft text-brand"],
  checkin: [ShieldCheck, "bg-ok-soft text-ok-strong"],
  route: [Route, "bg-[#eaf3ff] text-[#2563c9]"],
  expense: [Wallet, "bg-warn-soft text-[#a15f00]"],
  sos: [Siren, "bg-bad-soft text-bad-strong"],
  announcement: [MessageSquare, "bg-brand-soft text-brand"],
  weather: [CloudSun, "bg-[#eaf3ff] text-[#2563c9]"],
  equipment: [Package, "bg-warn-soft text-[#a15f00]"],
};

export function RightPanel() {
  const me = useMe()!;
  const riders = useStore((s) => s.riders);
  const notices = useStore((s) => s.notices);
  const checkins = useStore((s) => s.checkins);
  const logs = useStore((s) => s.dailyLogs);
  const live = useStore((s) => s.live);
  const now = useNow(15_000);
  const rider = riders.find((r) => r.id === me.riderId);

  const days = [...new Set(logs.map((l) => l.day))].sort((a, b) => a - b);
  const series = days.map((d) => {
    const ls = logs.filter((l) => l.day === d);
    return { d, km: ls.reduce((s, l) => s + l.km, 0) / Math.max(1, ls.length) };
  });
  const todayAvg = Object.values(live).reduce((s, l) => s + l.todayKm, 0) / Math.max(1, Object.values(live).length);
  series.push({ d: 99, km: todayAvg });
  const prev = series.length > 1 ? series[series.length - 2].km : 0;
  const change = prev ? Math.round(((todayAvg - prev) / prev) * 100) : 0;
  const totalAvg = Object.values(live).reduce((s, l) => s + l.totalKm, 0) / Math.max(1, Object.values(live).length);

  const feed = useMemo(() => {
    const items = [
      ...notices
        .filter((n) => n.audience === "all" || (n.audience === "leaders" && ["leader", "support"].includes(me.role)))
        .map((n) => ({ id: n.id, at: n.at, title: n.title, sub: n.body, cat: n.category, href: n.href })),
      ...checkins.slice(0, 12).map((c) => ({
        id: c.id,
        at: c.at,
        title: `Check-in: ${c.response.replace("-", " ")}`,
        sub: riders.find((r) => r.id === c.riderId)?.name ?? "",
        cat: "checkin",
        href: "/safety",
      })),
    ].sort((a, b) => b.at - a.at);
    return items.slice(0, 14);
  }, [notices, checkins, riders, me.role]);

  const startOfToday = new Date(now || 0);
  startOfToday.setHours(0, 0, 0, 0);
  const groups: [string, typeof feed][] = [
    ["Today", feed.filter((f) => f.at >= startOfToday.getTime())],
    ["Yesterday", feed.filter((f) => f.at < startOfToday.getTime() && f.at >= startOfToday.getTime() - 86_400_000)],
    ["Earlier", feed.filter((f) => f.at < startOfToday.getTime() - 86_400_000)],
  ];

  return (
    <aside className="thin-scroll fixed inset-y-0 right-0 z-30 hidden w-[372px] overflow-y-auto bg-white px-9 py-9 xl:block" aria-label="Profile and recent activity">
      <div className="flex items-start justify-between">
        <Avatar initials={rider?.initials ?? me.name.split(" ").map((p) => p[0]).join("").slice(0, 2)} color={rider?.color ?? "#5B38F5"} size={68} ring />
        <Link href="/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full text-muted transition hover:rotate-[4deg] hover:bg-[#f1eeff] hover:text-brand">
          <Settings size={20} strokeWidth={1.8} />
        </Link>
      </div>
      <h2 className="mt-5 text-[28px] font-bold leading-tight tracking-[-0.8px]">{me.name}</h2>
      <p className="mt-1 text-[15px] text-muted">{ROLE_LABEL[me.role]}</p>

      <div className="mt-7 rounded-[22px] bg-[#fafafd] p-5">
        <div className="flex items-center justify-between">
          <div className="h-[46px] w-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series}>
                <Line type="monotone" dataKey="km" stroke="#E639CF" strokeWidth={3} dot={false} isAnimationActive />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <Badge tone={change >= 0 ? "bad" : "neutral"} className={change >= 0 ? "!bg-[#fde7f6] !text-[#b51e9c]" : ""}>
            {change >= 0 ? "+" : ""}
            {change}% vs yesterday
          </Badge>
        </div>
        <div className="mt-4 text-[13px] text-muted">Average rider distance, expedition</div>
        <div className="tnum mt-1 text-[34px] font-bold tracking-[-1px]">
          {totalAvg.toLocaleString("en-IN", { maximumFractionDigits: 0 })} <span className="text-[16px] font-semibold text-muted">km</span>
        </div>
        <div className="text-[12px] text-faint">Validated cycling distance · simulated GPS</div>
      </div>

      <div className="mt-9 flex items-center justify-between">
        <h3 className="text-[20px] font-bold tracking-[-0.3px]">Recent Activities</h3>
        <Bell size={18} className="text-faint" aria-hidden />
      </div>
      {groups.map(([label, items]) =>
        items.length ? (
          <div key={label} className="mt-5">
            <div className="mb-2 text-[12px] font-semibold uppercase tracking-[1px] text-faint">{label}</div>
            <ul>
              {items.map((f) => {
                const [Icon, cls] = CAT[f.cat] ?? [Bell, "bg-[#f1f1f6] text-[#6b6b80]"];
                return (
                  <li key={f.id} className="border-b border-line last:border-0">
                    <Link href={f.href} className="group flex items-center gap-3 rounded-[12px] px-1 py-3 transition hover:translate-x-[2px] hover:bg-[#faf9ff]">
                      <span className={cx("grid h-11 w-11 shrink-0 place-items-center rounded-[14px]", cls)}>
                        <Icon size={19} strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold text-ink-2">{f.title}</span>
                        <span className="block truncate text-[12px] text-muted">{f.sub}</span>
                      </span>
                      <span className="tnum shrink-0 text-[12px] text-faint">
                        {new Date(f.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null,
      )}
    </aside>
  );
}
