"use client";
import type { State } from "./data/store";
import { WAYPOINTS } from "./data/seed";
import { riderViews, STATUS_LABEL } from "./data/derive";
import { formatMinor } from "./domain/finance";

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote everything.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}

export function downloadCsv(filename: string, rows: unknown[][]) {
  download(filename, "﻿" + toCsv(rows), "text/csv;charset=utf-8");
}

export function downloadDailyReport(s: State) {
  const now = Date.now();
  const day = s.days.find((d) => d.day === s.expedition.currentDay);
  const rows: unknown[][] = [
    ["Beyond Miles — Daily report (DEMONSTRATION DATA)"],
    ["Expedition", s.expedition.name],
    ["Day", day ? `${day.day}: ${day.title}` : "-"],
    ["Generated (UTC)", new Date(now).toISOString()],
    [],
    ["Rider", "Status", "Today km", "Expedition km", "Battery %", "Last position update (UTC)", "Last check-in"],
  ];
  for (const v of riderViews(s, now)) {
    const ck = s.checkins.filter((c) => c.riderId === v.rider.id).sort((a, b) => b.at - a.at)[0];
    rows.push([
      v.rider.name,
      STATUS_LABEL[v.status],
      v.live ? v.live.todayKm.toFixed(1) : "",
      v.live ? v.live.totalKm.toFixed(1) : "",
      v.live ? Math.round(v.live.battery) : "",
      v.live?.updatedAt ? new Date(v.live.updatedAt).toISOString() : "no data",
      ck ? `${ck.response} @ ${new Date(ck.at).toISOString()}` : "none",
    ]);
  }
  downloadCsv(`beyond-miles-day-${day?.day ?? "x"}-report.csv`, rows);
}

export function downloadExpensesCsv(s: State) {
  const rows: unknown[][] = [["Date", "Title", "Category", "Amount", "Currency", "Rate to INR", "Rate source", "INR", "Paid by", "Split", "Status"]];
  for (const e of s.expenses)
    rows.push([e.date, e.title, e.category, (e.amountMinor / 100).toFixed(2), e.currency, e.rate, e.rateSource, (e.reportingMinor / 100).toFixed(2), s.riders.find((r) => r.id === e.payerId)?.name, e.method, e.status]);
  downloadCsv("beyond-miles-expenses.csv", rows);
}

export function downloadRouteGpx(versionLabel: string, waypoints = WAYPOINTS) {
  const esc = (t: string) => t.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
  const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Beyond Miles" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(`Pune to Bhutan — ${versionLabel} (DEMONSTRATION, unverified corridor)`)}</name></metadata>
${waypoints.map((w) => `  <wpt lat="${w.lat}" lon="${w.lng}"><ele>${w.elevM}</ele><name>${esc(w.name)}</name></wpt>`).join("\n")}
  <rte><name>${esc(versionLabel)}</name>
${waypoints.map((w) => `    <rtept lat="${w.lat}" lon="${w.lng}"><ele>${w.elevM}</ele><name>${esc(w.name)}</name></rtept>`).join("\n")}
  </rte>
</gpx>`;
  download(`beyond-miles-route-${versionLabel.replace(/\s+/g, "-").toLowerCase()}.gpx`, gpx, "application/gpx+xml");
}

export { formatMinor };
