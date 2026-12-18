"use client";
import { FileText, ShieldCheck, ExternalLink, Lock, CheckCircle2, Circle } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { can } from "@/lib/domain/rbac";
import { riderName, userName, useNow } from "@/lib/data/derive";
import type { TravelDoc } from "@/lib/data/types";
import { Card, CardHeader, PageHeader, Badge, Button, Progress, cx, type Tone } from "@/components/ui";

const ST: Record<TravelDoc["status"], Tone> = { verified: "ok", pending: "warn", expired: "bad", missing: "bad" };

export default function DocumentsPage() {
  const s = useStore();
  const me = useMe()!;
  const edit = can(me.role, "documents.edit");
  // Documents are restricted: riders see their own; the leader sees documents shared with the leader.
  const docs = s.documents.filter((d) => d.ownerId === me.riderId || (me.role === "leader" && d.access !== "owner"));
  const now = useNow(60_000);
  const done = s.border.filter((b) => b.done).length;
  const expSoon = (d: TravelDoc) => now > 0 && d.expiry && new Date(d.expiry).getTime() - now < 60 * 86_400_000;

  return (
    <>
      <PageHeader title="Documents" sub="Travel documents and border readiness. File contents are never shown here; references are masked." />
      <div className="grid grid-cols-12 gap-6">
        <Card className="col-span-12 xl:col-span-7">
          <CardHeader title="Border crossing checklist" sub="India → Bhutan · requirements must be verified and recorded by the leader" />
          <div className="mb-5">
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span>{done} of {s.border.length} verified</span>
              <span className="tnum text-muted">{Math.round((done / s.border.length) * 100)}%</span>
            </div>
            <Progress value={done} max={s.border.length} label="Border checklist completion" />
          </div>
          <ul className="space-y-2">
            {s.border.map((b) => (
              <li key={b.id} className={cx("flex items-start gap-3 rounded-[16px] border p-3.5", b.done ? "border-transparent bg-ok-soft/60" : "border-line")}>
                <button disabled={!edit} onClick={() => s.toggleBorderItem(b.id)} className="mt-0.5 disabled:cursor-default" aria-label={b.done ? `Mark ${b.label} unverified` : `Mark ${b.label} verified`}>
                  {b.done ? <CheckCircle2 size={20} className="text-ok-strong" /> : <Circle size={20} className="text-faint" />}
                </button>
                <div className="flex-1">
                  <div className="text-[14px] font-semibold">{b.label}</div>
                  <div className="text-[13px] text-muted">{b.detail}</div>
                  {b.done && b.verifiedAt && (
                    <div className="mt-1 text-[12px] text-ok-strong">
                      Verified {new Date(b.verifiedAt).toLocaleDateString("en-IN")} by {userName(s, b.verifiedBy ?? "")}
                    </div>
                  )}
                </div>
                {b.officialLink && (
                  <a href={b.officialLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[12px] font-medium text-brand">
                    Official source <ExternalLink size={12} />
                  </a>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-muted">No nationality-based exemptions, fees or permit rules are assumed by the app. Record what you verified, with the date.</p>
        </Card>

        <Card className="col-span-12 xl:col-span-5">
          <CardHeader title={me.role === "leader" ? "Team document vault" : "My documents"} sub="Encrypted at rest in production · time-limited download links" />
          {docs.length === 0 ? (
            <p className="text-[14px] text-muted">No documents you can access.</p>
          ) : (
            <ul className="space-y-2">
              {docs.map((d) => (
                <li key={d.id} className="group flex items-center gap-3 rounded-[16px] border border-line p-3 transition hover:-translate-y-[2px] hover:shadow-[var(--shadow-card)]">
                  <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-brand-soft text-brand">
                    <FileText size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold">
                      {d.label} {me.role === "leader" && <span className="font-normal text-muted">· {riderName(s, d.ownerId)}</span>}
                    </div>
                    <div className="tnum text-[12px] text-muted">
                      {d.reference} · {d.issuer}
                      {d.expiry && <> · expires {d.expiry}</>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone={ST[d.status]}>{d.status}</Badge>
                    {expSoon(d) && <Badge tone="warn">expiring</Badge>}
                  </div>
                  {edit && d.status !== "verified" && (
                    <Button size="sm" variant="soft" icon={ShieldCheck} onClick={() => s.setDocStatus(d.id, "verified")} aria-label="Mark verified" />
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 flex items-center gap-1.5 text-[12px] text-muted">
            <Lock size={12} /> File upload and secure offline copies need the storage backend (phase 4).
          </p>
        </Card>
      </div>
    </>
  );
}
