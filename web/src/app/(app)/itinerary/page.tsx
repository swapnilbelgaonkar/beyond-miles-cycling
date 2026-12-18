"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Trash2, CheckCircle2, Send, ThumbsUp, Moon, Bike, Clock, Hotel, Lightbulb } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import type { ActivityType, PlanStatus } from "@/lib/data/types";
import { can } from "@/lib/domain/rbac";
import { ZONES } from "@/lib/domain/time";
import { WAYPOINTS } from "@/lib/data/seed";
import { riderName } from "@/lib/data/derive";
import { Card, CardHeader, PageHeader, Button, Badge, Field, Input, Select, Textarea, Tabs, cx, type Tone } from "@/components/ui";

const PS_TONE: Record<PlanStatus, Tone> = { draft: "neutral", approved: "info", published: "brand", revised: "warn", completed: "ok" };
const TYPES: ActivityType[] = ["wake", "breakfast", "briefing", "inspection", "ride-start", "water", "food", "milestone", "lunch", "regroup", "arrival", "recovery", "maintenance", "dinner", "meeting", "rest"];

export default function ItineraryPage() {
  const s = useStore();
  const me = useMe()!;
  const params = useSearchParams();
  const router = useRouter();
  const dayNum = Number(params.get("day") ?? s.expedition.currentDay);
  const day = s.days.find((d) => d.day === dayNum) ?? s.days[0];
  const [filter, setFilter] = useState<"all" | "upcoming" | "completed" | "rest" | "revised">("all");
  const edit = can(me.role, "itinerary.edit");
  const [act, setAct] = useState({ time: "09:00", type: "water" as ActivityType, title: "" });
  const [sg, setSg] = useState("");

  const list = s.days.filter((d) =>
    filter === "all" ? true : filter === "upcoming" ? d.day >= s.expedition.currentDay : filter === "completed" ? d.status === "completed" : filter === "rest" ? d.restDay : d.status === "revised",
  );

  return (
    <>
      <PageHeader title="Itinerary" sub={`${s.expedition.start} → ${s.expedition.end} · ${s.days.length} days · ${s.days.filter((d) => d.restDay).length} rest days`} />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 lg:col-span-4">
          <CardHeader title="Expedition calendar" />
          <div className="mb-4">
            <Tabs value={filter} onChange={setFilter} items={[{ value: "all", label: "All" }, { value: "upcoming", label: "Upcoming" }, { value: "completed", label: "Done" }, { value: "rest", label: "Rest" }, { value: "revised", label: "Revised" }]} />
          </div>
          <ul className="thin-scroll max-h-[640px] space-y-1 overflow-y-auto pr-1">
            {list.map((d) => (
              <li key={d.id}>
                <button
                  onClick={() => router.replace(`/itinerary?day=${d.day}`, { scroll: false })}
                  className={cx("flex w-full items-center gap-3 rounded-[14px] p-2.5 text-left transition hover:bg-hover", d.id === day.id && "bg-brand-tint")}
                >
                  <span className={cx("tnum grid h-11 w-11 shrink-0 place-items-center rounded-[13px] text-[14px] font-bold", d.day === s.expedition.currentDay ? "bg-brand text-white" : "bg-canvas-2 text-ink-2")}>{d.day}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{d.title}</span>
                    <span className="tnum text-[12px] text-muted">
                      {d.date} · {d.restDay ? "rest" : `${d.plannedKm} km`}
                    </span>
                  </span>
                  {d.restDay ? <Moon size={16} className="text-faint" aria-label="Rest day" /> : <Badge tone={PS_TONE[d.status]}>{d.status}</Badge>}
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <div className="col-span-12 space-y-6 lg:col-span-8">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[13px] font-medium text-brand">
                  Day {day.day} · {day.date} · {ZONES[day.zone].short}
                </div>
                <h2 className="mt-1 text-[26px] font-bold tracking-[-0.6px]">{day.title}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge tone={PS_TONE[day.status]}>{day.status}</Badge>
                  {!day.restDay && <Badge icon={Bike}>{day.plannedKm} km · +{day.plannedGainM} m (est.)</Badge>}
                  {!day.restDay && <Badge icon={Clock}>{day.departure} → {day.arrival}</Badge>}
                  <Badge icon={Hotel}>{s.accommodations.find((a) => a.id === day.accommodationId)?.name ?? "No accommodation linked"}</Badge>
                </div>
              </div>
              {edit && (
                <div className="flex flex-wrap gap-2">
                  {(day.status === "draft" || day.status === "revised") && (
                    <Button size="sm" variant="soft" icon={CheckCircle2} onClick={() => s.setPlanStatus(day.id, "approved")}>
                      Approve
                    </Button>
                  )}
                  {day.status === "approved" && (
                    <Button size="sm" icon={Send} onClick={() => s.setPlanStatus(day.id, "published")}>
                      Publish to team
                    </Button>
                  )}
                  {day.status === "published" && day.day <= s.expedition.currentDay && (
                    <Button size="sm" variant="soft" icon={CheckCircle2} onClick={() => s.setPlanStatus(day.id, "completed")}>
                      Mark completed
                    </Button>
                  )}
                </div>
              )}
            </div>
            <p className="mt-3 text-[12px] text-muted">Times are local ({ZONES[day.zone].label}). Stored as UTC instants so the India→Bhutan change never duplicates or skips activities.</p>

            <ol className="relative mt-6 space-y-1 border-l-2 border-brand-soft pl-6">
              {day.activities.map((a) => (
                <li key={a.id} className="group relative flex items-center gap-3 rounded-[12px] py-2 pr-2 transition hover:bg-[#faf9ff]">
                  <span className={cx("absolute -left-[33px] h-4 w-4 rounded-full border-[3px] border-white", a.done ? "bg-ok" : "bg-brand")} aria-hidden />
                  <span className="tnum w-14 shrink-0 text-[14px] font-semibold text-ink-2">{a.time}</span>
                  <span className={cx("flex-1 text-[14px]", a.done && "text-muted line-through")}>{a.title}</span>
                  <Badge tone="neutral">{a.type}</Badge>
                  {edit && (
                    <>
                      <button onClick={() => s.toggleActivity(day.id, a.id)} className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-ok-strong" aria-label={a.done ? "Mark not done" : "Mark done"}>
                        <CheckCircle2 size={17} />
                      </button>
                      <button onClick={() => s.removeActivity(day.id, a.id)} className="rounded-lg p-1.5 text-muted opacity-0 transition hover:bg-white hover:text-bad-strong group-hover:opacity-100 focus:opacity-100" aria-label="Remove activity">
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ol>

            {edit && (
              <form
                className="mt-6 grid gap-3 rounded-[18px] bg-canvas-2 p-4 sm:grid-cols-[110px_160px_1fr_auto] sm:items-end"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!act.title.trim()) return;
                  s.addActivity(day.id, { ...act, title: act.title.trim() });
                  setAct({ ...act, title: "" });
                }}
              >
                <Field label="Time">
                  <Input type="time" value={act.time} onChange={(e) => setAct({ ...act, time: e.target.value })} required />
                </Field>
                <Field label="Type">
                  <Select value={act.type} onChange={(e) => setAct({ ...act, type: e.target.value as ActivityType })}>
                    {TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Activity">
                  <Input value={act.title} onChange={(e) => setAct({ ...act, title: e.target.value })} placeholder="e.g. Water break at refill point" maxLength={120} />
                </Field>
                <Button type="submit" icon={Plus} size="lg" disabled={!act.title.trim()}>
                  Add
                </Button>
              </form>
            )}
            {edit && (day.status === "published" || day.status === "approved") && <p className="mt-2 text-[12px] text-muted">Editing a published plan marks it as revised; re-publish to notify riders.</p>}
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title="Notes" sub={edit ? "Visible to the team" : undefined} />
              {edit ? (
                <Textarea value={day.notes} onChange={(e) => s.updateDayNotes(day.id, e.target.value)} placeholder="Briefing notes, reminders…" maxLength={1000} />
              ) : (
                <p className="text-[14px] text-ink-2">{day.notes || <span className="text-muted">No notes.</span>}</p>
              )}
              <div className="mt-4 text-[13px] text-muted">
                Route: {WAYPOINTS[day.fromWp].name} ({WAYPOINTS[day.fromWp].region}) → {WAYPOINTS[day.toWp].name} ({WAYPOINTS[day.toWp].region})
              </div>
            </Card>
            <Card>
              <CardHeader title="Suggestions" sub="Riders propose; the leader decides" />
              <ul className="space-y-2">
                {day.suggestions.length === 0 && <li className="text-[14px] text-muted">No suggestions for this day.</li>}
                {day.suggestions.map((g) => (
                  <li key={g.id} className="rounded-[14px] border border-line p-3">
                    <div className="flex items-start gap-2">
                      <Lightbulb size={16} className="mt-0.5 shrink-0 text-warn" aria-hidden />
                      <div className="flex-1 text-[14px]">
                        {g.text}
                        <div className="text-[12px] text-muted">by {riderName(s, g.by)}</div>
                      </div>
                      <Badge tone={g.status === "accepted" ? "ok" : g.status === "rejected" ? "bad" : "neutral"}>{g.status}</Badge>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {can(me.role, "itinerary.suggest") && g.status === "open" && (
                        <Button size="sm" variant={me.riderId && g.votes.includes(me.riderId) ? "soft" : "outline"} icon={ThumbsUp} onClick={() => s.voteSuggestion(day.id, g.id)}>
                          {g.votes.length}
                        </Button>
                      )}
                      {edit && g.status === "open" && (
                        <>
                          <Button size="sm" variant="soft" onClick={() => s.resolveSuggestion(day.id, g.id, "accepted")}>
                            Accept
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => s.resolveSuggestion(day.id, g.id, "rejected")}>
                            Decline
                          </Button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              {can(me.role, "itinerary.suggest") && me.riderId && (
                <form
                  className="mt-4 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!sg.trim()) return;
                    s.addSuggestion(day.id, sg.trim());
                    setSg("");
                  }}
                >
                  <Input value={sg} onChange={(e) => setSg(e.target.value)} placeholder="Suggest a change…" maxLength={200} />
                  <Button type="submit" size="lg" disabled={!sg.trim()}>
                    Send
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
