"use client";
import { useState } from "react";
import { Users, Bike, Siren, Route, Award, Activity, Database, Trash2, RotateCcw, Flag, CloudOff } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { ROLE_LABEL, can, type Role } from "@/lib/domain/rbac";
import { userName } from "@/lib/data/derive";
import type { FeatureFlags } from "@/lib/data/types";
import { Card, CardHeader, PageHeader, Badge, Select, Table, Tr, Button, Modal, Avatar, type Tone } from "@/components/ui";

const FLAG_LABEL: Record<keyof FeatureFlags, [string, string]> = {
  aiAssistant: ["AI expedition assistant", "Needs a configured model provider and consent design. Off until credentials exist."],
  wearables: ["Wearable integrations", "Garmin, Strava, Health Connect, Apple Health. Need API approvals."],
  smsFallback: ["SMS fallback", "Needs an SMS provider and verified sender."],
  satelliteMaps: ["Satellite map layer", "Only with a licensed provider."],
  familyPortal: ["Family portal", "Consent-filtered viewer access."],
  sponsorModule: ["Sponsor module", "Sponsor records and logo placement."],
};

const ROLE_TONE: Record<Role, Tone> = { "super-admin": "brand", leader: "info", cyclist: "ok", support: "warn", family: "neutral" };

export default function AdminPage() {
  const s = useStore();
  const me = useMe()!;
  const manage = can(me.role, "admin.manage");
  const [confirm, setConfirm] = useState(false);
  const kpis: [string, string | number, typeof Users][] = [
    ["Expeditions", 1, Flag],
    ["Active expeditions", s.expedition.status === "active" ? 1 : 0, Activity],
    ["Registered users", s.users.length, Users],
    ["Active ride sessions", Object.values(s.live).filter((l) => l.status === "riding").length, Bike],
    ["Pending sync ops", s.syncQueue.length, CloudOff],
    ["Unresolved incidents", s.incidents.filter((i) => !["resolved", "cancelled"].includes(i.status)).length, Siren],
    ["Route approvals pending", s.routes.filter((r) => r.status === "pending-approval").length, Route],
    ["Milestones achieved", s.achievements.length, Award],
  ];

  return (
    <>
      <PageHeader title="Administration" sub="Platform management. Admins do not get access to private chats, medical data or documents." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {kpis.map(([label, v, Icon]) => (
          <Card key={label} className="!p-5" hover>
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-muted">{label}</span>
              <span className="grid h-9 w-9 place-items-center rounded-[12px] bg-brand-soft text-brand"><Icon size={17} /></span>
            </div>
            <div className="tnum mt-3 text-[30px] font-bold tracking-[-0.8px]">{v}</div>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-12 gap-6">
        <Card className="col-span-12 xl:col-span-8">
          <CardHeader title="Users & roles" sub="Role changes are audited and enforced on every action" />
          <Table head={["User", "Email", "Role", "Rider profile", "Account"]}>
            {s.users.map((u) => {
              const r = s.riders.find((x) => x.id === u.riderId);
              return (
                <Tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <Avatar initials={r?.initials ?? u.name.split(" ").map((p) => p[0]).join("").slice(0, 2)} color={r?.color ?? "#86869A"} size={34} />
                      <span className="font-medium">{u.name}</span>
                    </div>
                  </td>
                  <td className="text-muted">{u.email}</td>
                  <td>
                    {manage && u.id !== me.id ? (
                      <Select className="!h-10 w-48 text-[13px]" value={u.role} onChange={(e) => s.setRole(u.id, e.target.value as Role)} aria-label={`Role for ${u.name}`}>
                        {(Object.keys(ROLE_LABEL) as Role[]).filter((r2) => (r2 === "leader" || r2 === "cyclist") === !!u.riderId).map((r2) => (
                          <option key={r2} value={r2}>{ROLE_LABEL[r2]}</option>
                        ))}
                      </Select>
                    ) : (
                      <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                    )}
                  </td>
                  <td>{r ? r.bike : <span className="text-muted">—</span>}</td>
                  <td><Badge tone="warn">demo</Badge></td>
                </Tr>
              );
            })}
          </Table>
        </Card>

        <Card className="col-span-12 xl:col-span-4">
          <CardHeader title="Feature flags" sub="Integrations stay off until configured — never shown as working when they aren't" />
          <ul className="space-y-3">
            {(Object.keys(FLAG_LABEL) as (keyof FeatureFlags)[]).map((k) => (
              <li key={k} className="flex items-start gap-3">
                <button
                  role="switch"
                  aria-checked={s.flags[k]}
                  aria-label={FLAG_LABEL[k][0]}
                  disabled={!manage}
                  onClick={() => s.setFlag(k, !s.flags[k])}
                  className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${s.flags[k] ? "bg-brand" : "bg-neutral"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${s.flags[k] ? "left-[22px]" : "left-0.5"}`} />
                </button>
                <div>
                  <div className="text-[14px] font-semibold">{FLAG_LABEL[k][0]}</div>
                  <div className="text-[12px] text-muted">{FLAG_LABEL[k][1]}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="col-span-12 xl:col-span-8">
          <CardHeader title="Audit log" sub="Administrative and safety-relevant actions" />
          <Table head={["When", "Actor", "Action", "Target"]}>
            {s.audit.slice(0, 40).map((a) => (
              <Tr key={a.id}>
                <td className="tnum text-[13px] text-muted">{new Date(a.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                <td>{userName(s, a.actorId)}</td>
                <td><code className="rounded bg-canvas-2 px-1.5 py-0.5 text-[12px]">{a.action}</code></td>
                <td className="max-w-[360px] truncate text-muted">{a.target}</td>
              </Tr>
            ))}
          </Table>
        </Card>

        <Card className="col-span-12 xl:col-span-4">
          <CardHeader title="Demonstration data" sub="Clearly labelled sample data and GPS simulation" />
          <div className="flex items-center gap-2 text-[14px]">
            <Database size={16} className="text-muted" /> Status: {s.demoRemoved ? <Badge tone="neutral">removed</Badge> : <Badge tone="warn">loaded</Badge>}
          </div>
          <div className="mt-5 flex flex-col gap-2">
            {manage && !s.demoRemoved && (
              <Button variant="outline" icon={Trash2} onClick={() => setConfirm(true)}>
                Remove demonstration records
              </Button>
            )}
            <Button variant="soft" icon={RotateCcw} onClick={s.resetDemo}>
              Restore demonstration data
            </Button>
          </div>
          <p className="mt-4 text-[12px] text-muted">Demo SOS events are flagged as tests, and call/SMS actions are disabled, so they can never reach real contacts.</p>
        </Card>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Remove demonstration records?"
        description="Removes sample rides, chats, expenses, incidents, equipment and notifications from this browser. You can restore them afterwards from this page."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="danger" icon={Trash2} onClick={() => { s.removeDemoData(); setConfirm(false); }}>Remove</Button>
          </>
        }
      >
        <p className="text-[14px] text-muted">Users, route and itinerary templates are kept.</p>
      </Modal>
    </>
  );
}
