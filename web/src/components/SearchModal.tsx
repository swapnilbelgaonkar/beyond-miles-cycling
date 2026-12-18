"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Search, CornerDownLeft } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { can } from "@/lib/domain/rbac";
import { NAV } from "./AppShell";
import { cx } from "./ui";

interface Hit {
  id: string;
  label: string;
  group: string;
  href: string;
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-brand-soft px-0.5 text-brand">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function SearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useMe();
  const s = useStore();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  const all = useMemo<Hit[]>(() => {
    if (!me) return [];
    const r = me.role;
    const out: Hit[] = NAV.filter((n) => can(r, n.perm)).map((n) => ({ id: n.href, label: n.label, group: "Pages", href: n.href }));
    if (can(r, "team.view")) out.push(...s.riders.map((x) => ({ id: x.id, label: `${x.name} · ${x.bike}`, group: "Riders", href: `/team?rider=${x.id}` })));
    if (can(r, "itinerary.view")) out.push(...s.days.map((d) => ({ id: d.id, label: `Day ${d.day}: ${d.title}`, group: "Itinerary", href: `/itinerary?day=${d.day}` })));
    if (can(r, "route.view")) out.push(...s.pois.map((p) => ({ id: p.id, label: `${p.name} (km ${p.routeKm})`, group: "Points of interest", href: "/route" })));
    if (can(r, "messages.view")) out.push(...s.messages.map((m) => ({ id: m.id, label: m.text, group: "Messages", href: `/messages?channel=${m.channelId}` })));
    if (can(r, "expenses.view")) out.push(...s.expenses.map((e) => ({ id: e.id, label: e.title, group: "Expenses", href: "/expenses" })));
    if (can(r, "logistics.view")) out.push(...s.equipment.map((e) => ({ id: e.id, label: e.name, group: "Equipment", href: "/logistics" })));
    return out;
  }, [me, s.riders, s.days, s.pois, s.messages, s.expenses, s.equipment]);

  const hits = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (t ? all.filter((h) => h.label.toLowerCase().includes(t)) : all.filter((h) => h.group === "Pages")).slice(0, 12);
  }, [all, q]);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQ("");
      setIdx(0);
    }
  }, [open]);

  if (!open) return null;
  const go = (h: Hit) => {
    onClose();
    router.push(h.href);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]" role="dialog" aria-modal aria-label="Search">
      <div className="absolute inset-0 bg-[rgba(22,20,45,0.28)] backdrop-blur-[8px]" onClick={onClose} />
      <div className="modal-in relative w-full max-w-[620px] overflow-hidden rounded-[24px] bg-white shadow-[0_30px_80px_rgba(22,20,45,0.2)]">
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search size={20} className="text-brand" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(hits.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter" && hits[idx]) go(hits[idx]);
            }}
            placeholder="Search riders, days, places, messages, expenses…"
            className="h-16 flex-1 bg-transparent text-[16px] outline-none placeholder:text-faint"
            aria-label="Search query"
          />
          <kbd className="rounded-md bg-canvas-2 px-2 py-1 text-[11px] text-muted">Esc</kbd>
        </div>
        <ul className="thin-scroll max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {hits.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-muted">No results for &ldquo;{q}&rdquo;.</li>}
          {hits.map((h, i) => (
            <li key={h.group + h.id} role="option" aria-selected={i === idx}>
              <button
                onMouseEnter={() => setIdx(i)}
                onClick={() => go(h)}
                className={cx("flex w-full items-center gap-3 rounded-[12px] px-4 py-3 text-left text-[14px]", i === idx ? "bg-[#f4f1ff]" : "")}
              >
                <span className="w-32 shrink-0 text-[12px] text-muted">{h.group}</span>
                <span className="min-w-0 flex-1 truncate text-ink-2">
                  <Highlight text={h.label} q={q.trim()} />
                </span>
                {i === idx && <CornerDownLeft size={15} className="text-brand" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
