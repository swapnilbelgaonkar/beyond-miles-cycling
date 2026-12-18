"use client";
import { useEffect, useRef, useState } from "react";
import { Siren, Phone, MessageSquareText, CheckCircle2, Circle, WifiOff } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import type { IncidentType } from "@/lib/data/types";
import { Modal, Button, Field, Select, Textarea, Badge, cx } from "./ui";
import { formatAge } from "@/lib/domain/tracking";
import { useNow } from "@/lib/data/derive";

export const INCIDENT_LABEL: Record<IncidentType, string> = {
  accident: "Accident",
  medical: "Medical assistance",
  breakdown: "Bicycle breakdown",
  lost: "Lost route",
  security: "Security concern",
  weather: "Severe weather",
  stranded: "Stranded cyclist",
  other: "Other emergency",
};

/** Country directory: must be verified before departure (Admin → Settings). */
export const EMERGENCY_DIRECTORY = [
  { country: "India", label: "Emergency (all services)", number: "112" },
  { country: "Bhutan", label: "Ambulance", number: "112" },
  { country: "Bhutan", label: "Police", number: "113" },
];

const HOLD_MS = 1500;

export function SosLauncher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex h-16 items-center gap-2 rounded-full bg-sos pl-5 pr-6 text-[16px] font-bold tracking-wide text-white shadow-[0_14px_36px_rgba(220,38,38,0.4)] transition hover:-translate-y-0.5 hover:bg-[#b91c1c] xl:right-[396px]"
        aria-label="Open SOS emergency assistance"
      >
        <Siren size={22} aria-hidden /> SOS
      </button>
      {open && <SosModal onClose={() => setOpen(false)} />}
    </>
  );
}

function SosModal({ onClose }: { onClose: () => void }) {
  const me = useMe()!;
  const activate = useStore((s) => s.activateSos);
  const advance = useStore((s) => s.advanceIncident);
  const online = useStore((s) => s.online);
  const live = useStore((s) => (me.riderId ? s.live[me.riderId] : undefined));
  const [type, setType] = useState<IncidentType>("breakdown");
  const [msg, setMsg] = useState("");
  const [incId, setIncId] = useState<string | undefined>(() => useStore.getState().incidents.find((i) => i.riderId === me.riderId && !["resolved", "cancelled"].includes(i.status))?.id);
  const inc = useStore((s) => s.incidents.find((i) => i.id === incId));
  const [hold, setHold] = useState(0);
  const now = useNow();
  const timer = useRef<number | null>(null);
  const start = useRef(0);

  const stopHold = () => {
    if (timer.current) cancelAnimationFrame(timer.current);
    timer.current = null;
    setHold(0);
  };
  const beginHold = () => {
    start.current = performance.now();
    const step = () => {
      const p = (performance.now() - start.current) / HOLD_MS;
      if (p >= 1) {
        stopHold();
        setIncId(activate(type, msg.trim() || undefined));
        return;
      }
      setHold(p);
      timer.current = requestAnimationFrame(step);
    };
    timer.current = requestAnimationFrame(step);
  };
  useEffect(() => () => stopHold(), []);

  const steps = ["created", "pending-transmission", "sent-to-server", "acknowledged", "assistance-in-progress", "resolved"] as const;
  const reached = (st: string) => !!inc?.updates.some((u) => u.status === st);

  return (
    <Modal open onClose={onClose} title={inc ? "Emergency incident" : "SOS — emergency assistance"} description="DEMONSTRATION MODE: no real contacts or services are notified." width={600}>
      {!inc ? (
        <div className="space-y-4">
          {!online && (
            <div className="flex gap-2 rounded-[14px] bg-warn-soft p-3 text-[13px] text-[#8a5200]">
              <WifiOff size={16} className="mt-0.5 shrink-0" aria-hidden />
              No connection. The incident will be saved on this device and transmitted when a connection is available. Use a phone call or SMS below if you can.
            </div>
          )}
          <Field label="Emergency type">
            <Select value={type} onChange={(e) => setType(e.target.value as IncidentType)}>
              {Object.entries(INCIDENT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Message (optional)">
            <Textarea value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="What happened? Who is with you?" maxLength={500} />
          </Field>
          <div className="rounded-[14px] bg-canvas-2 p-3 text-[13px] text-muted">
            Location sent: {live?.updatedAt ? `${live.lat.toFixed(4)}, ${live.lng.toFixed(4)} · ±${live.accuracyM} m · fix ${formatAge(now - live.updatedAt)}` : "no recent position available"}
          </div>
          <button
            onPointerDown={beginHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !timer.current && beginHold()}
            onKeyUp={stopHold}
            className="relative h-16 w-full overflow-hidden rounded-[18px] bg-sos text-[17px] font-bold text-white select-none"
            aria-label="Press and hold for 1.5 seconds to activate SOS"
          >
            <span className="absolute inset-y-0 left-0 bg-[#991b1b]" style={{ width: `${hold * 100}%` }} />
            <span className="relative flex items-center justify-center gap-2">
              <Siren size={22} aria-hidden /> {hold > 0 ? "Keep holding…" : "Press and hold to send SOS"}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="sos" icon={Siren}>
              {INCIDENT_LABEL[inc.type]}
            </Badge>
            <Badge tone="warn">Test incident</Badge>
            <Badge tone={inc.status === "pending-transmission" ? "warn" : "brand"}>Status: {inc.status.replace(/-/g, " ")}</Badge>
          </div>
          <ol className="space-y-2">
            {steps.map((st) => (
              <li key={st} className="flex items-center gap-3 text-[14px]">
                {reached(st) ? <CheckCircle2 size={18} className="text-ok-strong" aria-hidden /> : <Circle size={18} className="text-faint" aria-hidden />}
                <span className={cx(reached(st) ? "text-ink-2" : "text-muted")}>
                  {
                    {
                      created: "Saved on device",
                      "pending-transmission": "Attempting transmission",
                      "sent-to-server": "Received by server",
                      acknowledged: `Acknowledged${inc.acknowledgements.length ? ` by ${inc.acknowledgements.length} person(s)` : ""}`,
                      "assistance-in-progress": "Assistance in progress",
                      resolved: "Resolved",
                    }[st]
                  }
                </span>
              </li>
            ))}
          </ol>
          <p className="text-[12px] text-muted">
            A status is shown only when it is confirmed. &ldquo;Received by server&rdquo; does not mean a teammate has seen it — wait for an acknowledgement.
          </p>
          <div>
            <div className="mb-2 text-[13px] font-medium">Call or text directly (verify numbers before departure)</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {EMERGENCY_DIRECTORY.map((d) => (
                <Button key={d.country + d.number + d.label} variant="outline" icon={Phone} disabled title="Calling is disabled in demonstration mode">
                  {d.country} · {d.label} {d.number}
                </Button>
              ))}
              <Button variant="outline" icon={MessageSquareText} disabled title="SMS is disabled in demonstration mode">
                SMS my coordinates
              </Button>
            </div>
            <p className="mt-2 text-[12px] text-muted">Disabled in the demo so that test incidents can never reach real services. This app does not replace emergency services or satellite communicators.</p>
          </div>
          {!["resolved", "cancelled"].includes(inc.status) && (
            <Button variant="outline" onClick={() => advance(inc.id, "cancelled", "Cancelled by rider (accidental or no longer needed)")}>
              Cancel SOS
            </Button>
          )}
        </div>
      )}
    </Modal>
  );
}
