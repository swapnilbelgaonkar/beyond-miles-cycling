"use client";
import { Mountain, Award, Heart, ShieldCheck, EyeOff, MapPin } from "lucide-react";
import { useStore } from "@/lib/data/store";
import { familyLocation, teamProgressKm, currentDay, riderViews, useNow, ROUTE_TOTAL_KM, type RiderView } from "@/lib/data/derive";
import { DEFAULT_BADGES } from "@/lib/domain/milestones";
import { formatAge } from "@/lib/domain/tracking";
import { Card, CardHeader, PageHeader, Avatar, Badge, DemoTag } from "@/components/ui";
import { RouteMap } from "@/components/RouteMap";

/**
 * Family portal: only consent-filtered location, progress, milestones and
 * approved updates. No chats, expenses, documents or medical information.
 */
export default function FamilyPage() {
  const s = useStore();
  const now = useNow(5000);
  const teamKm = teamProgressKm(s);
  const day = currentDay(s);

  const views: RiderView[] = riderViews(s, now).map((v) => {
        const loc = familyLocation(v.rider, v.live, now);
        const shown = loc.lat != null && v.live ? { ...v.live, lat: loc.lat, lng: loc.lng!, updatedAt: loc.at ?? v.live.updatedAt } : undefined;
        // Status is simplified for family: no check-in or incident detail.
        return { ...v, live: shown, status: v.status === "riding" || v.status === "arrived" || v.status === "resting" ? v.status : "ready", activeIncident: undefined, checkin: undefined, rider: { ...v.rider, consent: { ...v.rider.consent, teamLocation: !!shown } } };
      });

  const latest = [...s.achievements].sort((a, b) => b.awardedAt - a.awardedAt).slice(0, 6);
  // Daily summaries only; internal announcements stay inside the team.
  const updates = s.days
    .filter((d) => d.day <= s.expedition.currentDay)
    .slice(-3)
    .reverse()
    .map((d) => ({ id: d.id, title: `Day ${d.day}: ${d.title}`, body: d.day === s.expedition.currentDay ? "On the road today." : d.restDay ? "Rest and recovery day." : `Completed · ${d.plannedKm} km planned.` }));

  return (
    <>
      <PageHeader title="Family Portal" sub={<>Following the Pune to Bhutan Cycling Expedition <DemoTag /></>} />
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-5">
          <div className="relative h-full overflow-hidden rounded-[var(--radius-feature)] bg-[linear-gradient(135deg,#6843FF,#572CF4)] p-7 text-white shadow-[var(--shadow-brand)]">
            <svg viewBox="0 0 400 120" className="pointer-events-none absolute bottom-0 right-0 w-[90%] opacity-20" aria-hidden>
              <path d="M0 120 L70 50 L120 85 L190 20 L260 90 L320 45 L400 110 L400 120 Z" fill="white" />
            </svg>
            <div className="flex items-center gap-2 text-[14px] text-white/80"><Mountain size={18} /> Six Cyclists. Two Nations. One Journey.</div>
            <div className="mt-6 text-[13px] text-white/70">Journey progress</div>
            <div className="tnum text-[42px] font-bold tracking-[-1px]">{Math.round((teamKm / ROUTE_TOTAL_KM) * 100)}%</div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${(teamKm / ROUTE_TOTAL_KM) * 100}%` }} /></div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-[13px]">
              <div><div className="text-white/60">Day</div><div className="tnum font-semibold">{s.expedition.currentDay} of {s.days.length}</div></div>
              <div><div className="text-white/60">Completed</div><div className="tnum font-semibold">{Math.round(teamKm)} km</div></div>
              <div><div className="text-white/60">Remaining</div><div className="tnum font-semibold">{Math.round(ROUTE_TOTAL_KM - teamKm)} km</div></div>
            </div>
            <div className="mt-5 text-[14px]">Today: <strong>{day?.title}</strong></div>
          </div>
        </div>
        <Card className="col-span-12 !p-3 lg:col-span-7">
          <RouteMap views={views} progressKm={teamKm} height={380} />
        </Card>

        <Card className="col-span-12 lg:col-span-7">
          <CardHeader title="Riders" sub="Each rider chooses what family can see" />
          <ul className="grid gap-3 sm:grid-cols-2">
            {views.map((v) => {
              const loc = familyLocation(v.rider, s.live[v.rider.id], now);
              return (
                <li key={v.rider.id} className="flex items-start gap-3 rounded-[18px] border border-line p-3.5">
                  <Avatar initials={v.rider.initials} color={v.rider.color} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold">{v.rider.name}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone={v.status === "arrived" ? "ok" : v.status === "riding" ? "brand" : "neutral"}>{v.status === "ready" ? "On expedition" : v.status}</Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1 text-[12px] text-muted">
                      {loc.lat != null ? <MapPin size={12} /> : <EyeOff size={12} />} {loc.text}
                      {loc.at && <span className="tnum"> · {formatAge(now - loc.at)}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="col-span-12 lg:col-span-5">
          <CardHeader title="Latest achievements" />
          <ul className="space-y-2">
            {latest.map((a) => {
              const r = s.riders.find((x) => x.id === a.riderId)!;
              const b = DEFAULT_BADGES.find((x) => x.id === a.badgeId)!;
              return (
                <li key={a.key} className="flex items-center gap-3 rounded-[14px] bg-canvas-2 p-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#ffe7a8] text-[#9a6200]"><Award size={18} /></span>
                  <div className="flex-1 text-[14px]">
                    <strong>{r.name.split(" ")[0]}</strong> earned <strong>{b.name}</strong>
                    <div className="text-[12px] text-muted">{new Date(a.awardedAt).toLocaleDateString("en-IN")}</div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 text-[15px] font-semibold">Team updates</div>
          <ul className="mt-2 space-y-2">
            {updates.map((u) => (
              <li key={u.id} className="rounded-[14px] border border-line p-3 text-[14px]">
                <div className="font-semibold">{u.title}</div>
                <div className="text-muted">{u.body}</div>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-2 rounded-[14px] bg-brand-tint p-3 text-[12px] text-muted">
            <ShieldCheck size={16} className="shrink-0 text-brand" />
            Access is by personal invitation with expiry and can be revoked. Team chats, expenses, documents and health information are never shown here.
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-[12px] text-faint"><Heart size={12} /> Every Mile. A Memory.</div>
        </Card>
      </div>
    </>
  );
}
