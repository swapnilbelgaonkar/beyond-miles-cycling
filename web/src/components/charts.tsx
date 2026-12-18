"use client";
import type { ReactNode } from "react";

export const CHART = {
  primary: "#5B38F5",
  compare: "#E2DEF5",
  magenta: "#E639CF",
  ok: "#2FB67C",
  bad: "#F16A91",
  grid: "#F0EFF6",
  axis: "#A9A8BA",
};

export const axisProps = {
  tick: { fill: CHART.axis, fontSize: 12 },
  axisLine: false,
  tickLine: false,
} as const;

export function ChartTooltip({ active, payload, label, unit = "", labelPrefix = "" }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string | number; unit?: string; labelPrefix?: string }): ReactNode {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[12px] bg-white px-3.5 py-2.5 text-[13px] shadow-[0_12px_30px_rgba(22,20,45,0.14)]">
      <div className="mb-1 font-semibold text-ink-2">
        {labelPrefix}
        {label}
      </div>
      {payload.map((p) => (
        <div key={p.name} className="tnum flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold text-ink-2">{typeof p.value === "number" ? p.value.toLocaleString("en-IN", { maximumFractionDigits: 1 }) : p.value}{unit}</span>
        </div>
      ))}
    </div>
  );
}
