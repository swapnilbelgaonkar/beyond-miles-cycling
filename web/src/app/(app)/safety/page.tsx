"use client";
import { useMemo, useState } from "react";
import { ShieldCheck, Coffee, LifeBuoy, Wrench, Frown, Flag, BellRing, Siren, Hospital, Phone, WifiOff, Clock } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { riderViews, activeRequest, useNow, userName, riderName } from "@/lib/data/derive";
import type { CheckinResponse, CheckinType } from "@/lib/data/types";
import { nextSosStatuses, type SosStatus } from "@/lib/domain/safety";
import { can } from "@/lib/domain/rbac";
import { formatAge } from "@/lib/domain/tracking";
import { Card, CardHeader, PageHeader, Button, Badge, Field, Input, Select, Table, Tr, Avatar, EmptyState, cx, type Tone } from "@/components/ui";
import { INCIDENT_LABEL, EMERGENCY_DIRECTORY } from "@/components/SosLauncher";

const RESPONSES: [CheckinResponse, string, typeof ShieldCheck, string][] = [
  ["safe", "I am safe", ShieldCheck, "bg-ok-soft text-ok-strong"],
  ["break", "Taking a break", Coffee, "bg-[#eaf3ff] text-[#2563c9]"],
  ["arrived", "Arrived", Flag, "bg-brand-soft text-brand"],
  ["bike-issue", "Bicycle issue", Wrench, "bg-warn-soft text-[#a15f00]"],
  ["unwell", "Not feeling well", Frown, "bg-bad-soft text-bad-strong"],
  ["assistance", "Need assistance", LifeBuoy, "bg-bad-soft text-bad-strong"],
];

const STATE_TONE: Record<string, Tone> = { completed: "ok", upcoming: "neutral", due: "info", "overdue-leader": "warn", "overdue-support": "bad" };
const SOS_TONE: Record<SosStatus, Tone> = { created: "warn", "pending-transmission": "warn", "sent-to-server": "brand", delivered: "brand", acknowledged: "info", "assistance-in-progress": "info", resolved: "ok", cancelled: "neutral", failed: "bad" };

export default function SafetyPage() {
  const s = useStore();
  const me = useMe()!;
  const now = useNow();
  const views = useMemo(() => riderViews(s, now), [s, now]);
  const req = activeRequest(s);
  const myDone = req && me.riderId ? s.checkins.find((c) => c.requestId === req.id && c.riderId === me.riderId) : undefined;
  const [msg, setMsg] = useState("");
  const [rq, setRq] = useState<{ type: CheckinType; due: number }>({ type: "scheduled", due: 15 });
  const manage = can(me.role, "safety.manage");
  const active = s.incidents.filter((i) => !["resolved", "cancelled"].includes(i.status));
  const visibleIncidents = manage ? s.incidents : s.incidents.filter((i) => i.riderId === me.riderId);
  const myLive = me.riderId ? s.live[me.riderId] : undefined;
  const nearby = myLive ? s.pois.filter((p) => ["hospital", "pharmacy", "police", "shelter"].includes(p.category)).sort((a, b) => Math.abs(a.routeKm - myLive.progressKm) - Math.abs(b.routeKm - myLive.progressKm)).slice(0, 3) : [];

  return (
    <>
      <PageHeader title="Safety" sub="Check-ins, escalation and incidents" />
      <div className="grid grid-cols-12 gap-6">
        {can(me.role, "safety.checkin") && me.riderId && (
          <Card className="col-span-12 lg:col-span-7">
            <CardHeader title="Check in" sub={req ? `Request: ${req.type} · due ${new Date(req.dueAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}${myDone ? " · you responded" : ""}` : "Send a status any time"} />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {RESPONSES.map(([r, label, Icon, cls]) => (
                <button
                  key={r}
                  onClick={() => {
                    s.submitCheckin(r, msg.trim() || undefined, req && !myDone ? req.id : undefined);
                    setMsg("");
                  }}
                  className={cx("flex h-[72px] items-center gap-3 rounded-[18px] px-4 text-left text-[15px] font-semibold transition hover:-translate-y-[2px] hover:shadow-[var(--shadow-card)]", cls)}
                >
                  <Icon size={22} aria-hidden /> {label}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <Input value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Optional short message" maxLength={140} aria-label="Check-in message" />
            </div>
            {!s.online && (
              <p className="mt-3 flex items-center gap-2 text-[13px] text-[#a15f00]">
                <WifiOff size={15} /> Offline: check-ins are saved on this device and sent when the connection returns.
              </p>
            )}
          </Card>
        )}

        {can(me.role, "safety.request-checkin") && (
          <Card className="col-span-12 lg:col-span-5">
            <CardHeader title="Request a safety check-in" sub="Sent in-app to all six riders" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Type">
                <Select value={rq.type} onChange={(e) => setRq({ ...rq, type: e.target.value as CheckinType })}>
                  {(["morning", "departure", "scheduled", "milestone", "food", "regroup", "arrival", "evening"] as CheckinType[]).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Respond within (min)">
                <Input type="number" min={1} max={240} value={rq.due} onChange={(e) => setRq({ ...rq, due: Math.max(1, Math.min(240, Number(e.target.value) || 1)) })} />
              </Field>
            </div>
            <Button className="mt-4 w-full" size="lg" icon={BellRing} onClick={() => s.requestCheckin(rq.type, rq.due)}>
              Send request
            </Button>
            <p className="mt-3 text-[12px] text-muted">
              Escalation: reminder at due time → leader after {s.settings.graceMin} min → support crew after {s.settings.supportAfterMin} min → manual escalation to emergency contacts. Emergency services are never contacted automatically.
            </p>
          </Card>
        )}

        {(manage || can(me.role, "safety.request-checkin")) && req && (
          <Card className="col-span-12">
            <CardHeader title="Current check-in status" sub={`${req.type} · requested by ${userName(s, req.createdBy)} · due ${formatAge(now - req.dueAt).replace(" ago", "")} ${now > req.dueAt ? "ago" : "from now"}`} />
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {views.map((v) => (
                <div key={v.rider.id} className="flex items-start gap-3 rounded-[18px] border border-line p-3.5">
                  <Avatar initials={v.rider.initials} color={v.rider.color} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[14px] font-semibold">{v.rider.name}</span>
                      <Badge tone={STATE_TONE[v.checkin?.state ?? "upcoming"]}>{v.checkin?.state.replace("-", " → ") ?? "n/a"}</Badge>
                    </div>
                    <p className="mt-1 text-[12px] text-muted">{v.checkin?.message}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card className="col-span-12 xl:col-span-7">
          <CardHeader title="Incidents" sub={manage ? `${active.length} active` : "Your incidents"} />
          {visibleIncidents.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No incidents" text="Nothing has been reported." />
          ) : (
            <ul className="space-y-3">
              {visibleIncidents.map((i) => (
                <li key={i.id} className={cx("rounded-[20px] border p-4", ["resolved", "cancelled"].includes(i.status) ? "border-line" : "border-bad/40 bg-bad-soft/40")}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Siren size={18} className="text-sos" aria-hidden />
                    <span className="text-[15px] font-semibold">
                      {INCIDENT_LABEL[i.type]} · {riderName(s, i.riderId)}
                    </span>
                    <Badge tone={SOS_TONE[i.status]}>{i.status.replace(/-/g, " ")}</Badge>
                    {i.demo && <Badge tone="warn">Test / demo</Badge>}
                    <span className="ml-auto text-[12px] text-muted">{formatAge(now - i.createdAt)}</span>
                  </div>
                  {i.message && <p className="mt-2 text-[14px]">&ldquo;{i.message}&rdquo;</p>}
                  <p className="tnum mt-1 text-[12px] text-muted">
                    {i.lat != null ? `${i.lat.toFixed(4)}, ${i.lng!.toFixed(4)} ±${i.accuracyM} m · fix ${i.locationAt ? formatAge(now - i.locationAt) : "unknown"}` : "No location available"} · battery {i.battery ?? "?"}%
                  </p>
                  <ol className="mt-3 space-y-1 border-l-2 border-line pl-4 text-[13px]">
                    {i.updates.map((u, k) => (
                      <li key={k}>
                        <span className="tnum text-muted">{new Date(u.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> · <strong>{u.status.replace(/-/g, " ")}</strong> — {u.note} <span className="text-muted">({userName(s, u.by)})</span>
                      </li>
                    ))}
                  </ol>
                  {manage && nextSosStatuses(i.status).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {nextSosStatuses(i.status)
                        .filter((st) => !["sent-to-server", "pending-transmission", "delivered", "failed"].includes(st))
                        .map((st) => (
                          <Button key={st} size="sm" variant={st === "acknowledged" ? "primary" : st === "cancelled" ? "ghost" : "soft"} onClick={() => s.advanceIncident(i.id, st, st === "acknowledged" ? `Acknowledged by ${me.name}` : st === "resolved" ? "Marked resolved" : st === "assistance-in-progress" ? "Assistance on the way" : "Cancelled")}>
                            {st === "acknowledged" ? "Acknowledge" : st === "assistance-in-progress" ? "Assistance in progress" : st === "resolved" ? "Resolve" : "Cancel"}
                          </Button>
                        ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="col-span-12 xl:col-span-5">
          <CardHeader title="Offline emergency card" sub="Kept on device for no-signal situations" />
          <dl className="space-y-3 text-[14px]">
            {me.riderId && (
              <div className="rounded-[16px] bg-canvas-2 p-3">
                <dt className="text-[12px] text-muted">My last known coordinates</dt>
                <dd className="tnum font-semibold">{myLive?.updatedAt ? `${myLive.lat.toFixed(5)}, ${myLive.lng.toFixed(5)} (${formatAge(now - myLive.updatedAt)})` : "Unknown"}</dd>
              </div>
            )}
            <div className="rounded-[16px] bg-canvas-2 p-3">
              <dt className="mb-1 text-[12px] text-muted">Emergency numbers (verify before departure)</dt>
              {EMERGENCY_DIRECTORY.map((d) => (
                <dd key={d.country + d.label} className="flex items-center gap-2">
                  <Phone size={14} className="text-muted" /> {d.country} · {d.label}: <strong className="tnum">{d.number}</strong>
                </dd>
              ))}
            </div>
            {nearby.length > 0 && (
              <div className="rounded-[16px] bg-canvas-2 p-3">
                <dt className="mb-1 text-[12px] text-muted">Nearest cached facilities</dt>
                {nearby.map((p) => (
                  <dd key={p.id} className="flex items-center gap-2">
                    <Hospital size={14} className="text-muted" /> {p.name} · km {p.routeKm} {p.contact && <span className="tnum text-muted">· {p.contact}</span>}
                  </dd>
                ))}
              </div>
            )}
          </dl>
          <p className="mt-3 text-[12px] text-muted">The app cannot transmit messages without a usable connection. It does not replace emergency services, satellite communicators or your expedition safety protocol.</p>
        </Card>

        <Card className="col-span-12">
          <CardHeader title="Check-in history" />
          <Table head={["Time", "Rider", "Type", "Response", "Location", "Sync"]}>
            {s.checkins
              .filter((c) => manage || can(me.role, "safety.request-checkin") || c.riderId === me.riderId)
              .slice(0, 25)
              .map((c) => (
                <Tr key={c.id}>
                  <td className="tnum text-[13px]">
                    <Clock size={12} className="mr-1 inline text-muted" />
                    {new Date(c.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                  <td>{riderName(s, c.riderId)}</td>
                  <td className="capitalize">{c.type}</td>
                  <td>
                    <Badge tone={["assistance", "unwell"].includes(c.response) ? "bad" : c.response === "bike-issue" ? "warn" : "ok"}>{c.response.replace("-", " ")}</Badge>
                    {c.message && <div className="text-[12px] text-muted">{c.message}</div>}
                  </td>
                  <td className="tnum text-[12px] text-muted">{c.lat != null ? `${c.lat.toFixed(3)}, ${c.lng!.toFixed(3)} ±${c.accuracyM}m` : "—"}</td>
                  <td>
                    <Badge tone={c.sync === "synced" ? "ok" : "warn"}>{c.sync}</Badge>
                  </td>
                </Tr>
              ))}
          </Table>
        </Card>
      </div>
    </>
  );
}
