"use client";
import { MapPin, Users, HeartPulse, Image as ImageIcon, Sparkles, Globe, Ruler, Clock, Info, ShieldCheck, Gauge } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { ROLE_LABEL, type LocationShare } from "@/lib/domain/rbac";
import { ZONES, type ZoneId } from "@/lib/domain/time";
import type { Consent, Settings } from "@/lib/data/types";
import { Card, CardHeader, PageHeader, Avatar, Badge, Field, Input, Select } from "@/components/ui";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-neutral"}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export default function SettingsPage() {
  const s = useStore();
  const me = useMe()!;
  const rider = s.riders.find((r) => r.id === me.riderId);
  const canThresholds = me.role === "leader" || me.role === "super-admin";
  const setC = (patch: Partial<Omit<Consent, "history">>) => rider && s.updateConsent(rider.id, patch);
  const setS = (patch: Partial<Settings>) => s.updateSettings(patch);

  const consentRows: [keyof Omit<Consent, "history" | "familyLocation">, string, string, typeof MapPin][] = [
    ["teamLocation", "Share live location with team", "Turning this off stops sharing immediately.", Users],
    ["supportLocation", "Share location with support crew", "Used for pickups and assistance.", MapPin],
    ["wellness", "Share wellness status", "Only a summary status, never detailed logs.", HeartPulse],
    ["photos", "Share journey photos", "Location metadata is removed from public media.", ImageIcon],
    ["ai", "Allow AI processing of my authorised data", "The AI assistant is currently disabled by the administrator.", Sparkles],
  ];

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 lg:col-span-5">
          <CardHeader title="Profile" />
          <div className="flex items-center gap-4">
            <Avatar initials={rider?.initials ?? me.name.split(" ").map((p) => p[0]).join("").slice(0, 2)} color={rider?.color ?? "#5B38F5"} size={64} ring />
            <div>
              <div className="text-[20px] font-bold">{me.name}</div>
              <div className="text-[14px] text-muted">{ROLE_LABEL[me.role]}</div>
              <div className="text-[13px] text-muted">{me.email}</div>
            </div>
          </div>
          {rider && (
            <dl className="mt-5 grid grid-cols-2 gap-3 text-[13px]">
              <div className="rounded-[14px] bg-canvas-2 p-3"><dt className="text-muted">Bicycle</dt><dd className="font-semibold">{rider.bike}</dd></div>
              <div className="rounded-[14px] bg-canvas-2 p-3"><dt className="text-muted">Home city</dt><dd className="font-semibold">{rider.city}</dd></div>
              <div className="rounded-[14px] bg-canvas-2 p-3"><dt className="text-muted">Daily target</dt><dd className="tnum font-semibold">{rider.dailyTargetKm} km</dd></div>
              <div className="rounded-[14px] bg-canvas-2 p-3"><dt className="text-muted">Emergency contact</dt><dd className="font-semibold">{rider.emergencyContact.name} ({rider.emergencyContact.relation})</dd></div>
            </dl>
          )}
          <div className="mt-6 space-y-4">
            <Field label="Language" hint="Marathi and Hindi translations are planned; the interface is localisation-ready.">
              <Select defaultValue="en" aria-label="Language">
                <option value="en">English</option>
                <option value="mr" disabled>मराठी (coming soon)</option>
                <option value="hi" disabled>हिन्दी (coming soon)</option>
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Units">
                <div className="flex h-[52px] items-center gap-2 rounded-[13px] bg-canvas-2 px-4 text-[14px]"><Ruler size={16} className="text-muted" /> km · km/h</div>
              </Field>
              <Field label="Display time zone">
                <Select value={s.settings.zone} onChange={(e) => canThresholds && setS({ zone: e.target.value as ZoneId })} disabled={!canThresholds}>
                  {(Object.keys(ZONES) as ZoneId[]).map((z) => <option key={z} value={z}>{ZONES[z].short} · {z}</option>)}
                </Select>
              </Field>
            </div>
          </div>
        </Card>

        {rider && (
          <Card className="col-span-12 lg:col-span-7">
            <CardHeader title="Privacy & consent" sub="Your choices are recorded with a timestamp. You can change them at any time." />
            <ul className="divide-y divide-line">
              {consentRows.map(([k, label, hint, Icon]) => (
                <li key={k} className="flex items-center gap-4 py-3.5">
                  <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand-soft text-brand"><Icon size={18} /></span>
                  <div className="flex-1">
                    <div className="text-[14px] font-semibold">{label}</div>
                    <div className="text-[12px] text-muted">{hint}</div>
                  </div>
                  <Toggle on={rider.consent[k]} onChange={(v) => setC({ [k]: v })} label={label} />
                </li>
              ))}
              <li className="flex flex-wrap items-center gap-4 py-3.5">
                <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-brand-soft text-brand"><Globe size={18} /></span>
                <div className="flex-1">
                  <div className="text-[14px] font-semibold">Family can see my location</div>
                  <div className="text-[12px] text-muted">Exact, approximate (~10 km), delayed by 1 hour, or not at all.</div>
                </div>
                <Select className="!h-11 w-52" value={rider.consent.familyLocation} onChange={(e) => setC({ familyLocation: e.target.value as LocationShare })} aria-label="Family location sharing">
                  <option value="exact">Exact</option>
                  <option value="approximate">Approximate</option>
                  <option value="delayed">Delayed (1 h)</option>
                  <option value="none">Not shared</option>
                </Select>
              </li>
            </ul>
            {rider.consent.history.length > 0 && (
              <div className="mt-4">
                <div className="text-[13px] font-semibold">Consent history</div>
                <ul className="mt-1 space-y-0.5 text-[12px] text-muted">
                  {rider.consent.history.slice(0, 6).map((h, i) => (
                    <li key={i}><span className="tnum">{new Date(h.at).toLocaleString("en-IN")}</span> · {h.change}</li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        )}

        {canThresholds && (
          <Card className="col-span-12 lg:col-span-7">
            <CardHeader title="Expedition thresholds" sub="Used by separation detection, escalation and milestones" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Team milestone rule" hint="Team progress is never a sum of riders' distances.">
                <Select value={s.settings.teamRule} onChange={(e) => setS({ teamRule: e.target.value as Settings["teamRule"] })}>
                  <option value="all-riders">All riders must pass</option>
                  <option value="majority">Majority must pass</option>
                </Select>
              </Field>
              <Field label="Rider gap alert (km)">
                <Input type="number" min={1} max={50} value={s.settings.maxGapKm} onChange={(e) => setS({ maxGapKm: Math.max(1, Number(e.target.value) || 1) })} />
              </Field>
              <Field label="Off-route alert (km)">
                <Input type="number" min={0.2} step={0.1} value={s.settings.maxOffRouteKm} onChange={(e) => setS({ maxOffRouteKm: Math.max(0.2, Number(e.target.value) || 0.2) })} />
              </Field>
              <Field label="Low battery alert (%)">
                <Input type="number" min={5} max={50} value={s.settings.lowBatteryPct} onChange={(e) => setS({ lowBatteryPct: Math.max(5, Math.min(50, Number(e.target.value) || 5)) })} />
              </Field>
              <Field label="Check-in grace before leader alert (min)">
                <Input type="number" min={1} value={s.settings.graceMin} onChange={(e) => setS({ graceMin: Math.max(1, Number(e.target.value) || 1) })} />
              </Field>
              <Field label="Notify support crew after (min)" error={s.settings.supportAfterMin <= s.settings.graceMin ? "Must be later than the leader alert" : undefined}>
                <Input type="number" min={2} value={s.settings.supportAfterMin} onChange={(e) => setS({ supportAfterMin: Math.max(2, Number(e.target.value) || 2) })} />
              </Field>
            </div>
          </Card>
        )}

        <Card className="col-span-12 lg:col-span-5">
          <CardHeader title="About" />
          <ul className="space-y-3 text-[14px]">
            <li className="flex items-center gap-2"><Info size={16} className="text-muted" /> Beyond Miles web portal <Badge tone="brand">v0.1 · phase 1</Badge></li>
            <li className="flex items-center gap-2"><Gauge size={16} className="text-muted" /> Data is stored in this browser (demo). Backend: Firebase, planned.</li>
            <li className="flex items-center gap-2"><Clock size={16} className="text-muted" /> Timestamps stored in UTC; shown in IST or Bhutan time.</li>
            <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-muted" /> Not a replacement for emergency services or satellite communication.</li>
          </ul>
        </Card>
      </div>
    </>
  );
}
