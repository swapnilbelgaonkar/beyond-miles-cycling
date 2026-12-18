"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, GitBranch, Plus, CheckCircle2, XCircle, Send, Upload, MapPin, ShieldCheck, AlertTriangle, Info } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { riderViews, teamProgressKm, useNow, ROUTE_CUM, ROUTE_TOTAL_KM, userName } from "@/lib/data/derive";
import { WAYPOINTS } from "@/lib/data/seed";
import type { PoiCategory, RouteStatus, Verification } from "@/lib/data/types";
import { cumulativeKm, polylineKm } from "@/lib/domain/geo";
import { can } from "@/lib/domain/rbac";
import { Card, CardHeader, PageHeader, Button, Badge, Table, Tr, Modal, Field, Input, Select, Textarea, Tabs, type Tone } from "@/components/ui";
import { RouteMap } from "@/components/RouteMap";
import { ChartTooltip, CHART, axisProps } from "@/components/charts";
import { downloadRouteGpx } from "@/lib/reports";

const RS_TONE: Record<RouteStatus, Tone> = { draft: "neutral", "pending-approval": "warn", approved: "info", published: "ok", superseded: "neutral", rejected: "bad" };
const VER: Record<Verification, [Tone, string]> = { verified: ["ok", "Verified"], "provider-estimate": ["info", "Provider estimate"], "unverified-report": ["warn", "Unverified rider report"] };

export default function RoutePage() {
  const s = useStore();
  const me = useMe()!;
  const now = useNow(5000);
  const [tab, setTab] = useState<"segments" | "poi" | "versions">("segments");
  const [draftOpen, setDraftOpen] = useState(false);
  const [poiOpen, setPoiOpen] = useState(false);
  const [gpxOpen, setGpxOpen] = useState(false);
  const views = useMemo(() => riderViews(s, now), [s, now]);
  const published = s.routes.find((r) => r.status === "published");
  const needsAck = published && me.riderId && !published.acknowledgedBy.includes(me.riderId);

  const elev = WAYPOINTS.map((w, i) => ({ km: Math.round(ROUTE_CUM[i]), name: w.name, Elevation: w.elevM }));

  return (
    <>
      <PageHeader
        title="Route"
        sub={`Published v${published?.version ?? "–"} · ${Math.round(ROUTE_TOTAL_KM).toLocaleString("en-IN")} km illustrative corridor · ${WAYPOINTS.length} waypoints`}
        actions={
          <>
            <Button variant="outline" icon={Download} onClick={() => downloadRouteGpx(`v${published?.version ?? 0}`, published?.waypoints)}>
              Export GPX
            </Button>
            {can(me.role, "route.edit") && (
              <>
                <Button variant="outline" icon={Upload} onClick={() => setGpxOpen(true)}>
                  Import GPX
                </Button>
                <Button icon={GitBranch} onClick={() => setDraftOpen(true)}>
                  New draft version
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="mb-6 flex gap-3 rounded-[18px] bg-warn-soft p-4 text-[14px] text-[#7a4a00]">
        <AlertTriangle size={20} className="shrink-0" aria-hidden />
        <p>
          Demonstration corridor drawn as straight lines between towns. It is <strong>not</strong> a verified, legal or safe cycling route. Publication requires a bicycle-compatible routing profile and human approval; expressways and restricted roads must be excluded.
        </p>
      </div>

      {needsAck && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-brand-soft p-4">
          <div className="text-[14px] text-ink-2">
            <strong>Route v{published.version} was published.</strong> {published.change}
          </div>
          <Button size="sm" icon={CheckCircle2} onClick={() => s.acknowledgeRoute(published.id)}>
            Acknowledge
          </Button>
        </div>
      )}

      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 !p-3 xl:col-span-7">
          <RouteMap views={views} pois={s.pois} progressKm={teamProgressKm(s)} route={published?.waypoints} height={520} />
        </Card>
        <Card className="col-span-12 xl:col-span-5" hover>
          <CardHeader title="Elevation Profile" sub="Waypoint elevations (provider estimate, coarse)" />
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={elev} margin={{ left: -10, right: 6, top: 6 }}>
                <defs>
                  <linearGradient id="elev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART.primary} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={CHART.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={CHART.grid} />
                <XAxis dataKey="km" {...axisProps} tickFormatter={(v) => `${v}`} />
                <YAxis {...axisProps} />
                <Tooltip content={<ChartTooltip unit=" m" labelPrefix="km " />} />
                <Area type="monotone" dataKey="Elevation" stroke={CHART.primary} strokeWidth={3} fill="url(#elev)" animationDuration={700} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
            <div className="rounded-[14px] bg-canvas-2 p-3">
              <dt className="text-muted">Highest</dt>
              <dd className="tnum font-semibold">{Math.max(...WAYPOINTS.map((w) => w.elevM))} m</dd>
            </div>
            <div className="rounded-[14px] bg-canvas-2 p-3">
              <dt className="text-muted">Lowest</dt>
              <dd className="tnum font-semibold">{Math.min(...WAYPOINTS.map((w) => w.elevM))} m</dd>
            </div>
            <div className="rounded-[14px] bg-canvas-2 p-3">
              <dt className="text-muted">Countries</dt>
              <dd className="font-semibold">India, Bhutan</dd>
            </div>
          </dl>
          <p className="mt-3 text-[12px] text-muted">Mountain sections into Thimphu need a detailed elevation source before publication.</p>
        </Card>

        <Card className="col-span-12">
          <CardHeader
            title="Route data"
            action={<Tabs value={tab} onChange={setTab} items={[{ value: "segments", label: "Daily segments" }, { value: "poi", label: "Points of interest", count: s.pois.length }, { value: "versions", label: "Versions", count: s.routes.length }]} />}
          />
          {tab === "segments" && (
            <Table head={["Day", "Segment", "Distance", "Elev. gain (est.)", "Accommodation", "Status"]}>
              {s.days.map((d) => (
                <Tr key={d.id}>
                  <td className="tnum font-semibold">{d.day}</td>
                  <td>{d.title}</td>
                  <td className="tnum">{d.restDay ? "Rest" : `${d.plannedKm} km`}</td>
                  <td className="tnum">{d.restDay ? "—" : `+${d.plannedGainM} m`}</td>
                  <td>{s.accommodations.find((a) => a.id === d.accommodationId)?.name ?? <span className="text-muted">—</span>}</td>
                  <td>
                    <Badge tone={d.status === "completed" ? "ok" : d.status === "published" ? "brand" : d.status === "revised" ? "warn" : "neutral"}>{d.status}</Badge>
                    {d.day === s.expedition.currentDay && <Badge tone="brand" className="ml-1">today</Badge>}
                  </td>
                </Tr>
              ))}
            </Table>
          )}
          {tab === "poi" && (
            <>
              <div className="mb-4 flex justify-end">
                <Button size="sm" icon={Plus} onClick={() => setPoiOpen(true)}>
                  Add location pin
                </Button>
              </div>
              <Table head={["Name", "Category", "Route km", "Source", "Verification", "Updated", ""]}>
                {[...s.pois].sort((a, b) => a.routeKm - b.routeKm).map((p) => (
                  <Tr key={p.id}>
                    <td>
                      <div className="font-medium">{p.name}</div>
                      <div className="text-[12px] text-muted">{p.description}</div>
                    </td>
                    <td className="capitalize">{p.category}</td>
                    <td className="tnum">{p.routeKm}</td>
                    <td className="text-muted">{p.source}</td>
                    <td>
                      <Badge tone={VER[p.verification][0]} icon={p.verification === "verified" ? ShieldCheck : p.verification === "unverified-report" ? AlertTriangle : Info}>
                        {VER[p.verification][1]}
                      </Badge>
                    </td>
                    <td className="text-[13px] text-muted">{new Date(p.updatedAt).toLocaleDateString("en-IN")}</td>
                    <td>
                      {can(me.role, "route.approve") && p.verification !== "verified" && (
                        <Button size="sm" variant="soft" onClick={() => s.setPoiVerification(p.id, "verified")}>
                          Mark verified
                        </Button>
                      )}
                    </td>
                  </Tr>
                ))}
              </Table>
            </>
          )}
          {tab === "versions" && (
            <Table head={["Version", "Change", "Created", "Distance", "Status", "Acknowledged", "Actions"]}>
              {[...s.routes].sort((a, b) => b.version - a.version).map((r) => (
                <Tr key={r.id}>
                  <td className="tnum font-semibold">v{r.version}</td>
                  <td className="max-w-[320px]">{r.change}</td>
                  <td className="text-[13px] text-muted">
                    {userName(s, r.createdBy)}
                    <br />
                    {new Date(r.createdAt).toLocaleDateString("en-IN")}
                  </td>
                  <td className="tnum">{Math.round(polylineKm(r.waypoints))} km</td>
                  <td>
                    <Badge tone={RS_TONE[r.status]}>{r.status.replace("-", " ")}</Badge>
                  </td>
                  <td className="tnum">{r.status === "published" ? `${r.acknowledgedBy.length}/${s.riders.length}` : "—"}</td>
                  <td>
                    <div className="flex flex-wrap gap-1.5">
                      {r.status === "draft" && can(me.role, "route.edit") && (
                        <Button size="sm" variant="soft" icon={Send} onClick={() => s.submitRoute(r.id)}>
                          Submit
                        </Button>
                      )}
                      {r.status === "pending-approval" && can(me.role, "route.approve") && (
                        <>
                          <Button size="sm" icon={CheckCircle2} onClick={() => s.approveRoute(r.id)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="ghost" icon={XCircle} onClick={() => s.rejectRoute(r.id)}>
                            Reject
                          </Button>
                        </>
                      )}
                      {r.status === "approved" && can(me.role, "route.approve") && (
                        <Button size="sm" icon={Send} onClick={() => s.publishRoute(r.id)}>
                          Publish
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" icon={Download} onClick={() => downloadRouteGpx(`v${r.version}`, r.waypoints)}>
                        GPX
                      </Button>
                    </div>
                  </td>
                </Tr>
              ))}
            </Table>
          )}
        </Card>
      </div>

      <DraftModal open={draftOpen} onClose={() => setDraftOpen(false)} />
      <PoiModal open={poiOpen} onClose={() => setPoiOpen(false)} />
      <GpxModal open={gpxOpen} onClose={() => setGpxOpen(false)} />
    </>
  );
}

function DraftModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useStore((s) => s.createRouteDraft);
  const [change, setChange] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const wps = WAYPOINTS.filter((w) => !excluded.includes(w.id) || w.kind !== "city");
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New route draft"
      description="Drafts never replace the published route. They go through submit → approve → publish, and riders must acknowledge."
      width={640}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!change.trim()}
            onClick={() => {
              create(change.trim(), excluded);
              setChange("");
              setExcluded([]);
              onClose();
            }}
          >
            Save draft
          </Button>
        </>
      }
    >
      <Field label="Change description" hint="Required. Explain what changed and why.">
        <Textarea value={change} onChange={(e) => setChange(e.target.value)} maxLength={300} />
      </Field>
      <div className="mt-5 text-[13px] font-medium">Overnight waypoints ({Math.round(cumulativeKm(wps).at(-1)!)} km)</div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {WAYPOINTS.map((w) => (
          <label key={w.id} className="flex items-center gap-2 rounded-[12px] border border-line px-3 py-2 text-[13px]">
            <input
              type="checkbox"
              className="accent-[#5B38F5]"
              disabled={w.kind !== "city"}
              checked={!excluded.includes(w.id)}
              onChange={(e) => setExcluded((x) => (e.target.checked ? x.filter((i) => i !== w.id) : [...x, w.id]))}
            />
            {w.name}
          </label>
        ))}
      </div>
    </Modal>
  );
}

const POI_CATS: PoiCategory[] = ["water", "restaurant", "grocery", "accommodation", "hospital", "pharmacy", "police", "repair", "charging", "atm", "attraction", "rest", "border", "regroup", "shelter", "hazard"];

function PoiModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useStore((s) => s.addPoi);
  const [f, setF] = useState({ name: "", category: "water" as PoiCategory, routeKm: 0, description: "", contact: "" });
  const err = f.routeKm < 0 || f.routeKm > ROUTE_TOTAL_KM ? `Must be between 0 and ${Math.round(ROUTE_TOTAL_KM)}` : undefined;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add location pin"
      description="Pins added by riders are labelled as unverified reports until the leader verifies them."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!f.name.trim() || !!err}
            onClick={() => {
              add({ ...f, name: f.name.trim(), contact: f.contact || undefined });
              onClose();
            }}
          >
            Add pin
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />
        </Field>
        <Field label="Category">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as PoiCategory })}>
            {POI_CATS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Route kilometre" error={err}>
          <Input type="number" value={f.routeKm} onChange={(e) => setF({ ...f, routeKm: Number(e.target.value) })} />
        </Field>
        <Field label="Contact (optional)">
          <Input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} maxLength={40} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description">
            <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} />
          </Field>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
        <MapPin size={13} /> Coordinates are placed on the planned route at that kilometre.
      </p>
    </Modal>
  );
}

function GpxModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useStore((s) => s.toast);
  const [result, setResult] = useState<string | null>(null);
  const parse = async (file: File) => {
    if (file.size > 5_000_000) return setResult("File is larger than 5 MB.");
    const text = await file.text();
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) return setResult("Not a valid GPX/XML file.");
    const pts = [...doc.querySelectorAll("trkpt, rtept, wpt")].map((n) => ({ lat: Number(n.getAttribute("lat")), lng: Number(n.getAttribute("lon")) })).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
    if (pts.length < 2) return setResult("No usable track or route points found.");
    setResult(`${pts.length} points · ${polylineKm(pts).toFixed(1)} km. Preview only in this build: saving imported geometry as a draft version needs the routing backend (bicycle profile + snapping).`);
    toast("info", "GPX parsed locally. Nothing was uploaded.");
  };
  return (
    <Modal open={open} onClose={() => { setResult(null); onClose(); }} title="Import GPX" description="The file is parsed in your browser. Nothing is uploaded.">
      <label className="flex cursor-pointer flex-col items-center rounded-[20px] border-2 border-dashed border-[#d9d2fd] bg-[#faf9ff] px-6 py-10 text-center transition hover:border-brand hover:bg-brand-tint">
        <Upload size={30} className="text-brand" aria-hidden />
        <span className="mt-3 text-[15px] font-semibold">Choose a .gpx file</span>
        <span className="text-[13px] text-muted">Tracks, routes or waypoints · max 5 MB</span>
        <input type="file" accept=".gpx,application/gpx+xml,application/xml" className="sr-only" onChange={(e) => e.target.files?.[0] && parse(e.target.files[0])} />
      </label>
      {result && <p className="mt-4 rounded-[14px] bg-canvas-2 p-3 text-[14px]">{result}</p>}
    </Modal>
  );
}
