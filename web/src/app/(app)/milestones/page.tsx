"use client";
import { useMemo, useRef, useState } from "react";
import { Award, Lock, Download, Mountain, Globe2, Flag } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { DEFAULT_BADGES, nextBadge, type BadgeDef } from "@/lib/domain/milestones";
import { teamProgressKm, ROUTE_CUM, ROUTE_TOTAL_KM } from "@/lib/data/derive";
import { WAYPOINTS } from "@/lib/data/seed";
import { Card, CardHeader, PageHeader, Avatar, Badge, Progress, Modal, Button, cx } from "@/components/ui";
import type { Achievement, Rider } from "@/lib/data/types";

export default function MilestonesPage() {
  const s = useStore();
  const me = useMe()!;
  const [card, setCard] = useState<{ a: Achievement; r: Rider; b: BadgeDef } | null>(null);
  const teamKm = teamProgressKm(s);
  const geo = WAYPOINTS.map((w, i) => ({ w, km: ROUTE_CUM[i], reached: ROUTE_CUM[i] <= teamKm }));

  const riders = useMemo(() => {
    const list = s.riders.map((r) => ({ r, km: s.live[r.id]?.totalKm ?? 0, got: s.achievements.filter((a) => a.riderId === r.id) }));
    return me.riderId ? [...list.filter((x) => x.r.id === me.riderId), ...list.filter((x) => x.r.id !== me.riderId)] : list;
  }, [s.riders, s.live, s.achievements, me.riderId]);

  return (
    <>
      <PageHeader title="Milestones" sub="Individual badges come from validated cycling distance. Team milestones follow the agreed completion rule — never a sum of riders." />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12">
          <CardHeader title="Team geographic milestones" sub={`Rule: ${s.settings.teamRule === "all-riders" ? "reached when every rider has passed it" : "reached when the majority has passed it"} · ${Math.round(teamKm)} / ${Math.round(ROUTE_TOTAL_KM)} km`} />
          <div className="thin-scroll overflow-x-auto pb-2">
            <ol className="flex min-w-[900px] items-start">
              {geo.map(({ w, km, reached }, i) => (
                <li key={w.id} className="relative flex flex-1 flex-col items-center text-center">
                  {i > 0 && <span className={cx("absolute right-1/2 top-[18px] h-[3px] w-full", reached ? "bg-brand" : "bg-neutral")} aria-hidden />}
                  <span className={cx("relative z-10 grid h-9 w-9 place-items-center rounded-full border-[3px]", reached ? "border-brand bg-brand text-white" : "border-neutral bg-white text-faint")}>
                    {w.kind === "border" ? <Globe2 size={15} /> : w.kind === "destination" ? <Mountain size={15} /> : w.kind === "start" ? <Flag size={15} /> : <span className="h-2 w-2 rounded-full bg-current" />}
                  </span>
                  <span className={cx("mt-2 text-[12px] font-semibold", reached ? "text-ink-2" : "text-muted")}>{w.name}</span>
                  <span className="tnum text-[11px] text-faint">{Math.round(km)} km</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>

        {riders.map(({ r, km, got }) => {
          const nb = nextBadge(km);
          const prevKm = [...DEFAULT_BADGES].filter((b) => b.km != null && b.km <= km).sort((a, b) => b.km! - a.km!)[0]?.km ?? 0;
          return (
            <Card key={r.id} className="col-span-12 md:col-span-6 2xl:col-span-4" hover>
              <div className="flex items-center gap-3">
                <Avatar initials={r.initials} color={r.color} size={48} />
                <div className="flex-1">
                  <div className="text-[16px] font-semibold">
                    {r.name} {r.id === me.riderId && <Badge tone="brand">You</Badge>}
                  </div>
                  <div className="tnum text-[13px] text-muted">{km.toFixed(1)} km validated</div>
                </div>
                <div className="tnum text-[24px] font-bold">{got.length}</div>
              </div>
              {nb && (
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-[12px] text-muted">
                    <span>Next: {nb.name}</span>
                    <span className="tnum">{Math.ceil(nb.km! - km)} km to go</span>
                  </div>
                  <Progress value={km - prevKm} max={nb.km! - prevKm} label={`Progress to ${nb.name}`} />
                </div>
              )}
              <ul className="mt-5 grid grid-cols-4 gap-2">
                {DEFAULT_BADGES.filter((b) => b.kind === "distance").map((b) => {
                  const a = got.find((g) => g.badgeId === b.id);
                  return (
                    <li key={b.id}>
                      <button
                        disabled={!a}
                        onClick={() => a && setCard({ a, r, b })}
                        title={a ? `${b.name} — ${new Date(a.awardedAt).toLocaleDateString("en-IN")}` : `${b.name} (locked)`}
                        className={cx("flex w-full flex-col items-center rounded-[14px] p-2 text-center transition", a ? "bg-brand-tint hover:-translate-y-0.5 hover:bg-brand-soft" : "bg-canvas-2 opacity-60")}
                      >
                        <span className={cx("grid h-9 w-9 place-items-center rounded-full", a ? "bg-[#ffe7a8] text-[#9a6200]" : "bg-white text-faint")}>{a ? <Award size={18} /> : <Lock size={15} />}</span>
                        <span className="mt-1 line-clamp-1 text-[10px] font-semibold">{b.name}</span>
                        <span className="tnum text-[10px] text-muted">{b.km} km</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      </div>
      {card && <AchievementCard {...card} onClose={() => setCard(null)} />}
    </>
  );
}

function AchievementCard({ a, r, b, onClose }: { a: Achievement; r: Rider; b: BadgeDef; onClose: () => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const save = () => {
    const svg = ref.current;
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `beyond-miles-${r.initials.toLowerCase()}-${b.id}.svg`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Modal open onClose={onClose} title="Achievement card" description="Shareable card. Location is not included." width={520} footer={<Button icon={Download} onClick={save}>Download SVG</Button>}>
      <svg ref={ref} viewBox="0 0 400 500" xmlns="http://www.w3.org/2000/svg" className="w-full rounded-[22px]" role="img" aria-label={`${b.name} achievement card for ${r.name}`}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6843FF" />
            <stop offset="1" stopColor="#4931D4" />
          </linearGradient>
        </defs>
        <rect width="400" height="500" rx="28" fill="url(#g)" />
        <path d="M0 500 L80 380 L140 430 L220 330 L300 440 L360 390 L400 430 L400 500 Z" fill="white" opacity="0.12" />
        <text x="32" y="56" fill="white" fontFamily="Inter, Arial" fontSize="18" fontWeight="700">Beyond Miles</text>
        <text x="32" y="78" fill="white" opacity="0.7" fontFamily="Inter, Arial" fontSize="12">Pune to Bhutan Cycling Expedition</text>
        <circle cx="200" cy="190" r="70" fill="#FFE7A8" />
        <circle cx="200" cy="190" r="56" fill="none" stroke="#9A6200" strokeWidth="3" strokeDasharray="6 6" />
        <text x="200" y="202" textAnchor="middle" fill="#9A6200" fontFamily="Inter, Arial" fontSize="34" fontWeight="800">{b.km}</text>
        <text x="200" y="226" textAnchor="middle" fill="#9A6200" fontFamily="Inter, Arial" fontSize="13" fontWeight="700">KM</text>
        <text x="200" y="300" textAnchor="middle" fill="white" fontFamily="Inter, Arial" fontSize="30" fontWeight="800">{b.name}</text>
        <text x="200" y="334" textAnchor="middle" fill="white" fontFamily="Inter, Arial" fontSize="17">{r.name}</text>
        <text x="200" y="360" textAnchor="middle" fill="white" opacity="0.7" fontFamily="Inter, Arial" fontSize="13">{new Date(a.awardedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</text>
        <text x="200" y="470" textAnchor="middle" fill="white" opacity="0.8" fontFamily="Inter, Arial" fontSize="12">Six Cyclists. Two Nations. One Journey.</text>
      </svg>
    </Modal>
  );
}
