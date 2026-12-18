"use client";
import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import { X, CheckCircle2, AlertTriangle, Info, type LucideIcon } from "lucide-react";
import { useStore } from "@/lib/data/store";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({ children, className, hover = false, as: As = "section" }: { children: ReactNode; className?: string; hover?: boolean; as?: "section" | "div" | "article" }) {
  return (
    <As
      className={cx(
        "rounded-[var(--radius-card)] border border-[rgba(235,235,243,0.7)] bg-white p-6 shadow-[var(--shadow-card)] md:p-7",
        hover && "transition duration-200 ease-[var(--ease-ui)] hover:-translate-y-[3px] hover:shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      {children}
    </As>
  );
}

export function CardHeader({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold text-ink-2">{title}</h2>
        {sub && <p className="mt-1 text-[13px] text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

type BtnVariant = "primary" | "soft" | "ghost" | "danger" | "outline";
export function Button({ variant = "primary", size = "md", icon: Icon, children, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg"; icon?: LucideIcon }) {
  const v: Record<BtnVariant, string> = {
    primary: "bg-brand text-white hover:bg-brand-dark hover:-translate-y-px hover:shadow-[0_10px_24px_rgba(91,56,245,0.25)]",
    soft: "bg-brand-soft text-brand hover:bg-[#e4defd]",
    ghost: "bg-transparent text-ink-2 hover:bg-hover hover:text-brand",
    outline: "bg-white text-ink-2 border border-line shadow-[var(--shadow-card)] hover:bg-hover hover:text-brand",
    danger: "bg-sos text-white hover:bg-[#b91c1c] hover:-translate-y-px",
  };
  const s = { sm: "h-9 px-3 text-[13px] rounded-[10px] gap-1.5", md: "h-11 px-4 text-[14px] rounded-[12px] gap-2", lg: "h-[52px] px-5 text-[15px] rounded-[16px] gap-2" }[size];
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex select-none items-center justify-center font-medium whitespace-nowrap transition duration-200 ease-[var(--ease-ui)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        v[variant],
        s,
        className,
      )}
    >
      {Icon && <Icon size={size === "sm" ? 15 : 17} strokeWidth={1.9} aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, badge, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string; badge?: boolean }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={cx("relative grid h-11 w-11 place-items-center rounded-full text-muted transition duration-200 hover:bg-[#f1eeff] hover:text-brand", className)}
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden />
      {badge && <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-brand ring-2 ring-white" />}
    </button>
  );
}

export type Tone = "ok" | "warn" | "bad" | "brand" | "neutral" | "sos" | "info";
const toneCls: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok-strong",
  warn: "bg-warn-soft text-[#a15f00]",
  bad: "bg-bad-soft text-bad-strong",
  brand: "bg-brand-soft text-brand",
  neutral: "bg-[#f1f1f6] text-[#6b6b80]",
  sos: "bg-sos text-white",
  info: "bg-[#eaf3ff] text-[#2563c9]",
};
export function Badge({ tone = "neutral", children, icon: Icon, className }: { tone?: Tone; children: ReactNode; icon?: LucideIcon; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[12px] font-medium whitespace-nowrap", toneCls[tone], className)}>
      {Icon && <Icon size={12} strokeWidth={2.2} aria-hidden />}
      {children}
    </span>
  );
}

export function Avatar({ initials, color, size = 40, ring }: { initials: string; color: string; size?: number; ring?: boolean }) {
  return (
    <span
      className={cx("grid shrink-0 place-items-center rounded-full font-semibold text-white", ring && "ring-4 ring-brand-soft")}
      style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[36px] font-bold leading-[1.1] tracking-[-1.2px] text-ink md:text-[46px] md:tracking-[-1.5px]">{title}</h1>
        {sub && <p className="mt-2 text-[15px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, description, children, footer, width = 560 }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; width?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    ref.current?.querySelector<HTMLElement>("input,select,textarea,button")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal aria-label={title}>
      <div className="absolute inset-0 bg-[rgba(22,20,45,0.28)] backdrop-blur-[8px]" onClick={onClose} />
      <div ref={ref} className="modal-in thin-scroll relative max-h-[90vh] w-full overflow-y-auto rounded-[28px] bg-white p-7 shadow-[0_30px_80px_rgba(22,20,45,0.18)]" style={{ maxWidth: width }}>
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-bold tracking-[-0.4px] text-ink">{title}</h2>
            {description && <p className="mt-1 text-[14px] text-muted">{description}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2 -mt-2" />
        </div>
        {children}
        {footer && <div className="mt-7 flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[12px] text-bad-strong">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-muted">{hint}</span> : null}
    </label>
  );
}

const inputCls =
  "h-[52px] w-full rounded-[13px] border border-[#e6e6ef] bg-white px-4 text-[15px] text-ink outline-none transition placeholder:text-faint focus:border-brand focus:shadow-[0_0_0_3px_rgba(91,56,245,0.08)]";
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, props.className)} />;
}
export function Select({ children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cx(inputCls, "appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 fill=%22none%22 stroke=%22%2386869A%22 stroke-width=%222%22><path d=%22M4 6l4 4 4-4%22/></svg>')] bg-[right_14px_center] bg-no-repeat pr-10", props.className)}>
      {children}
    </select>
  );
}
export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(inputCls, "h-auto min-h-[96px] py-3", props.className)} />;
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-[22px] bg-brand-soft text-brand">
        <Icon size={28} strokeWidth={1.6} aria-hidden />
      </div>
      <h3 className="text-[17px] font-semibold text-ink-2">{title}</h3>
      <p className="mt-1 max-w-sm text-[14px] text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton rounded-[14px]", className)} />;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="inline-flex shrink-0 flex-wrap gap-1 rounded-[14px] bg-white p-1 shadow-[var(--shadow-card)]">
      {items.map((i) => (
        <button
          key={i.value}
          role="tab"
          aria-selected={value === i.value}
          onClick={() => onChange(i.value)}
          className={cx(
            "h-9 whitespace-nowrap rounded-[10px] px-3.5 text-[13px] font-medium transition",
            value === i.value ? "bg-brand text-white" : "text-muted hover:bg-hover hover:text-brand",
          )}
        >
          {i.label}
          {i.count != null && <span className={cx("ml-1.5 rounded-full px-1.5 text-[11px]", value === i.value ? "bg-white/20" : "bg-brand-soft text-brand")}>{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone }) {
  return (
    <div>
      <div className="text-[12px] font-medium uppercase tracking-[0.6px] text-muted">{label}</div>
      <div className={cx("tnum mt-1 text-[26px] font-bold tracking-[-0.6px]", tone === "bad" ? "text-bad-strong" : "text-ink")}>{value}</div>
      {sub && <div className="mt-0.5 text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

export function Progress({ value, max = 100, color = "var(--color-brand)", label }: { value: number; max?: number; color?: string; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-neutral">
      <div className="h-full rounded-full transition-[width] duration-700 ease-[var(--ease-ui)]" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Donut({ value, size = 180, stroke = 14, color = "var(--color-brand)", children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-neutral)" strokeWidth={stroke} />
        <circle
          className="ring-anim"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - pct)}
          style={{ ["--ring-len" as string]: `${len}` }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  const icon = { success: CheckCircle2, error: AlertTriangle, info: Info };
  return (
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex w-[min(92vw,440px)] -translate-x-1/2 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const I = icon[t.kind];
        return (
          <div key={t.id} className="modal-in pointer-events-auto flex items-start gap-3 rounded-[16px] bg-ink px-4 py-3 text-[14px] text-white shadow-[0_16px_40px_rgba(22,20,45,0.3)]">
            <I size={18} className={cx("mt-0.5 shrink-0", t.kind === "error" ? "text-bad" : t.kind === "success" ? "text-[#7ee2b3]" : "text-[#b9a9ff]")} aria-hidden />
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="text-white/60 hover:text-white">
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: ReactNode }) {
  return (
    <div className="thin-scroll -mx-2 overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[14px]">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={h + i} className={cx("bg-canvas-2 px-4 py-3 text-[13px] font-medium text-muted", i === 0 && "rounded-l-[12px]", i === head.length - 1 && "rounded-r-[12px]")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty}
    </div>
  );
}
export function Tr({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <tr onClick={onClick} className={cx("transition hover:bg-[#faf9ff] [&>td]:border-b [&>td]:border-line [&>td]:px-4 [&>td]:py-3.5", onClick && "cursor-pointer")}>
      {children}
    </tr>
  );
}

export function DemoTag({ children = "Demo data" }: { children?: ReactNode }) {
  return <Badge tone="warn">{children}</Badge>;
}
