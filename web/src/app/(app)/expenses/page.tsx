"use client";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Plus, Download, ArrowRight, CheckCircle2, XCircle, HandCoins, Clock } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { useLedger, riderName } from "@/lib/data/derive";
import { formatMinor, settlementPlan, computeShares, SplitError, toMinor, type Currency, type SplitMethod } from "@/lib/domain/finance";
import { can } from "@/lib/domain/rbac";
import type { Expense, ExpenseCategory } from "@/lib/data/types";
import { Card, CardHeader, PageHeader, Button, Badge, Table, Tr, Modal, Field, Input, Select, Avatar, Progress, cx } from "@/components/ui";
import { ChartTooltip } from "@/components/charts";
import { downloadExpensesCsv } from "@/lib/reports";

const CATS: ExpenseCategory[] = ["accommodation", "food", "hydration", "repairs", "equipment", "medical", "transport", "permits", "insurance", "communication", "misc"];
const PIE = ["#5B38F5", "#E639CF", "#2FB67C", "#E08A00", "#2F7BEA", "#F16A91", "#8F78FA", "#171729", "#B5B4C4", "#6BD3F2", "#FFC85C"];

export default function ExpensesPage() {
  const s = useStore();
  const me = useMe()!;
  const ledger = useLedger();
  const plan = useMemo(() => settlementPlan(ledger), [ledger]);
  const [open, setOpen] = useState(false);
  const counted = s.expenses.filter((e) => e.status !== "rejected" && e.method !== "sponsor");
  const spent = counted.reduce((a, e) => a + e.reportingMinor, 0);
  const pending = s.expenses.filter((e) => e.status === "submitted");
  const byCat = CATS.map((c) => ({ name: c, value: counted.filter((e) => e.category === c).reduce((a, e) => a + e.reportingMinor, 0) / 100 })).filter((x) => x.value > 0);

  return (
    <>
      <PageHeader
        title="Expenses"
        sub="Integer paise arithmetic · INR reporting · BTN supported with recorded rate and source"
        actions={
          <>
            <Button variant="outline" icon={Download} onClick={() => downloadExpensesCsv(s)}>
              Export CSV
            </Button>
            {can(me.role, "expenses.create") && (
              <Button icon={Plus} onClick={() => setOpen(true)}>
                Add expense
              </Button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-5">
          <div className="h-full rounded-[var(--radius-feature)] bg-[linear-gradient(135deg,#6843FF,#572CF4)] p-7 text-white shadow-[var(--shadow-brand)]">
            <div className="text-[14px] text-white/75">Group spend vs budget</div>
            <div className="tnum mt-2 text-[38px] font-bold tracking-[-1px]">{formatMinor(spent)}</div>
            <div className="tnum text-[14px] text-white/70">of {formatMinor(s.expedition.budgetMinor)} planned</div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (spent / s.expedition.budgetMinor) * 100)}%` }} />
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 text-[13px]">
              <div>
                <div className="text-white/60">Remaining</div>
                <div className="tnum font-semibold">{formatMinor(s.expedition.budgetMinor - spent)}</div>
              </div>
              <div>
                <div className="text-white/60">Expenses</div>
                <div className="tnum font-semibold">{s.expenses.length}</div>
              </div>
              <div>
                <div className="text-white/60">Pending</div>
                <div className="tnum font-semibold">{pending.length}</div>
              </div>
            </div>
          </div>
        </div>

        <Card className="col-span-12 md:col-span-6 lg:col-span-4" hover>
          <CardHeader title="By category" />
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byCat} dataKey="value" nameKey="name" innerRadius={62} outerRadius={86} paddingAngle={2} cornerRadius={6} animationDuration={700}>
                  {byCat.map((_, i) => (
                    <Cell key={i} fill={PIE[i % PIE.length]} stroke="none" />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip unit="" />} formatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
            {byCat.map((c, i) => (
              <li key={c.name} className="flex items-center gap-1.5 capitalize text-muted">
                <span className="h-2 w-2 rounded-full" style={{ background: PIE[i % PIE.length] }} /> {c.name} <span className="tnum ml-auto text-ink-2">₹{Math.round(c.value).toLocaleString("en-IN")}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="col-span-12 md:col-span-6 lg:col-span-3">
          <CardHeader title="Budget lines" />
          <ul className="space-y-3">
            {Object.entries(s.expedition.budgetByCategory).map(([c, b]) => {
              const used = counted.filter((e) => e.category === c).reduce((a, e) => a + e.reportingMinor, 0);
              return (
                <li key={c}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="capitalize">{c}</span>
                    <span className="tnum text-muted">{Math.round((used / b!) * 100)}%</span>
                  </div>
                  <Progress value={used} max={b!} label={`${c} budget used`} color={used > b! ? "var(--color-bad)" : undefined} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="col-span-12 xl:col-span-7">
          <CardHeader title="Settlement balances" sub="Paid minus share, after recorded payments. Sponsor-covered and rejected expenses are excluded." />
          <ul className="space-y-2">
            {ledger.map((b) => {
              const r = s.riders.find((x) => x.id === b.memberId)!;
              return (
                <li key={b.memberId} className="flex items-center gap-3 rounded-[16px] border border-line p-3">
                  <Avatar initials={r.initials} color={r.color} size={38} />
                  <div className="flex-1">
                    <div className="text-[14px] font-semibold">{r.name}</div>
                    <div className="tnum text-[12px] text-muted">
                      paid {formatMinor(b.paidMinor)} · share {formatMinor(b.shareMinor)}
                    </div>
                  </div>
                  <Badge tone={b.netMinor > 0 ? "ok" : b.netMinor < 0 ? "bad" : "neutral"}>{b.netMinor > 0 ? `receives ${formatMinor(b.netMinor)}` : b.netMinor < 0 ? `owes ${formatMinor(-b.netMinor)}` : "settled"}</Badge>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="col-span-12 xl:col-span-5">
          <CardHeader title="Suggested settlement" sub="Fewest transfers to clear all balances" />
          {plan.length === 0 ? (
            <p className="text-[14px] text-muted">Everyone is settled.</p>
          ) : (
            <ul className="space-y-2">
              {plan.map((p, i) => (
                <li key={i} className="flex items-center gap-2 rounded-[16px] bg-canvas-2 p-3 text-[14px]">
                  <span className="font-medium">{riderName(s, p.fromId).split(" ")[0]}</span>
                  <ArrowRight size={14} className="text-muted" />
                  <span className="font-medium">{riderName(s, p.toId).split(" ")[0]}</span>
                  <span className="tnum ml-auto font-semibold">{formatMinor(p.amountMinor)}</span>
                  {can(me.role, "expenses.create") && (me.riderId === p.fromId || me.role === "leader") && (
                    <Button size="sm" variant="soft" icon={HandCoins} onClick={() => s.recordPayment({ fromId: p.fromId, toId: p.toId, amountMinor: p.amountMinor, method: "upi", note: "Settlement" })}>
                      Record paid
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 text-[13px] font-semibold">Recorded payments</div>
          <ul className="mt-2 space-y-1 text-[13px]">
            {s.payments.length === 0 && <li className="text-muted">None yet.</li>}
            {s.payments.map((p) => (
              <li key={p.id} className="flex justify-between text-muted">
                <span>
                  {riderName(s, p.fromId)} → {riderName(s, p.toId)} · {p.method.toUpperCase()}
                </span>
                <span className="tnum text-ink-2">{formatMinor(p.amountMinor)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-muted">Payments are manual records, not verified bank transactions.</p>
        </Card>

        <Card className="col-span-12">
          <CardHeader title="All expenses" sub={pending.length ? `${pending.length} awaiting leader approval` : undefined} />
          <Table head={["Date", "Expense", "Category", "Amount", "Paid by", "Split", "Status", ""]}>
            {s.expenses.map((e) => (
              <ExpenseRow key={e.id} e={e} />
            ))}
          </Table>
        </Card>
      </div>
      <ExpenseModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function ExpenseRow({ e }: { e: Expense }) {
  const s = useStore();
  const me = useMe()!;
  return (
    <Tr>
      <td className="tnum text-[13px]">{e.date}</td>
      <td>
        <div className="font-medium">{e.title}</div>
        {e.sync === "pending" && (
          <Badge tone="warn" icon={Clock}>
            not synced
          </Badge>
        )}
      </td>
      <td className="capitalize">{e.category}</td>
      <td className="tnum">
        {formatMinor(e.amountMinor, e.currency)}
        {e.currency !== "INR" && <div className="text-[11px] text-muted">= {formatMinor(e.reportingMinor)} @ {e.rate} ({e.rateSource})</div>}
      </td>
      <td>{riderName(s, e.payerId)}</td>
      <td className="capitalize">
        {e.method}
        <div className="text-[11px] text-muted">{e.method === "sponsor" ? "sponsor-covered" : `${Object.keys(e.shares).length} member(s)`}</div>
      </td>
      <td>
        <Badge tone={e.status === "approved" ? "ok" : e.status === "rejected" ? "bad" : "warn"}>{e.status}</Badge>
      </td>
      <td>
        {e.status === "submitted" && can(me.role, "expenses.approve") && (
          <div className="flex gap-1">
            <Button size="sm" variant="soft" icon={CheckCircle2} onClick={() => s.setExpenseStatus(e.id, "approved")} aria-label="Approve" />
            <Button size="sm" variant="ghost" icon={XCircle} onClick={() => s.setExpenseStatus(e.id, "rejected")} aria-label="Reject" />
          </div>
        )}
      </td>
    </Tr>
  );
}

function ExpenseModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const me = useMe()!;
  const all = s.riders.map((r) => r.id);
  const [f, setF] = useState(() => ({ title: "", date: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10), category: "food" as ExpenseCategory, amount: "", currency: "INR" as Currency, rate: "1.0000", rateSource: "", payerId: me.riderId ?? all[0], method: "equal" as SplitMethod, participants: all, values: {} as Record<string, string>, paymentMethod: "upi" as Expense["paymentMethod"] }));

  let amountMinor = 0;
  let amountErr: string | undefined;
  try {
    if (f.amount) amountMinor = toMinor(f.amount);
    if (f.amount && amountMinor <= 0) amountErr = "Must be greater than zero";
  } catch {
    amountErr = "Use a number with up to 2 decimals";
  }
  const numericValues: Record<string, number> = {};
  for (const p of f.participants) {
    const raw = f.values[p] ?? "";
    numericValues[p] = f.method === "custom" ? (() => { try { return raw ? toMinor(raw) : 0; } catch { return -1; } })() : Math.round(Number(raw || 0) * 100);
  }
  let preview: Record<string, number> | null = null;
  let splitErr: string | undefined;
  if (amountMinor > 0 && !amountErr) {
    try {
      preview = computeShares({ method: f.method, totalMinor: amountMinor, payerId: f.payerId, participants: f.participants, values: numericValues });
    } catch (e) {
      splitErr = e instanceof SplitError ? e.message : "Invalid split";
    }
  }
  const rateErr = f.currency === "BTN" && (!/^\d+(\.\d{1,6})?$/.test(f.rate) || !f.rateSource.trim()) ? "Enter the rate and where it came from" : undefined;
  const valid = f.title.trim() && amountMinor > 0 && !amountErr && preview && !rateErr;

  const submit = () => {
    const ok = s.addExpense({ title: f.title.trim(), date: f.date, category: f.category, amountMinor, currency: f.currency, rate: f.currency === "INR" ? "1.0000" : f.rate, rateSource: f.currency === "INR" ? "Reporting currency" : f.rateSource.trim(), payerId: f.payerId, method: f.method, participants: f.method === "personal" ? [f.payerId] : f.participants, values: numericValues, paymentMethod: f.paymentMethod });
    if (ok) {
      onClose();
      setF({ ...f, title: "", amount: "", values: {} });
    }
  };

  const cur = f.currency;
  return (
    <Modal open={open} onClose={onClose} title="Add expense" description={me.role === "leader" ? "Recorded as approved." : "Submitted for leader approval."} width={680} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!valid} onClick={submit}>Save expense</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Title">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={100} placeholder="e.g. Dinner at Nagpur" />
          </Field>
        </div>
        <Field label="Amount" error={amountErr}>
          <Input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="0.00" />
        </Field>
        <Field label="Currency">
          <Select value={cur} onChange={(e) => setF({ ...f, currency: e.target.value as Currency })}>
            <option value="INR">INR — Indian Rupee</option>
            <option value="BTN">BTN — Bhutanese Ngultrum</option>
          </Select>
        </Field>
        {cur === "BTN" && (
          <>
            <Field label="Rate (1 BTN in INR)" error={rateErr}>
              <Input value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
            </Field>
            <Field label="Rate source & date">
              <Input value={f.rateSource} onChange={(e) => setF({ ...f, rateSource: e.target.value })} placeholder="e.g. Bank board, 12 Feb" maxLength={80} />
            </Field>
          </>
        )}
        <Field label="Date">
          <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Category">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ExpenseCategory })}>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Paid by">
          <Select value={f.payerId} onChange={(e) => setF({ ...f, payerId: e.target.value })}>
            {s.riders.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Payment method">
          <Select value={f.paymentMethod} onChange={(e) => setF({ ...f, paymentMethod: e.target.value as Expense["paymentMethod"] })}>
            {["cash", "upi", "bank", "card", "other"].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Split">
            <Select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as SplitMethod, values: {} })}>
              <option value="equal">Equal (selected members)</option>
              <option value="custom">Custom amounts</option>
              <option value="percentage">Percentages</option>
              <option value="personal">Personal (payer only)</option>
              <option value="sponsor">Sponsor-covered</option>
            </Select>
          </Field>
        </div>
      </div>
      {["equal", "custom", "percentage"].includes(f.method) && (
        <div className="mt-4 space-y-2">
          {s.riders.map((r) => {
            const on = f.participants.includes(r.id);
            return (
              <div key={r.id} className={cx("flex items-center gap-3 rounded-[14px] border px-3 py-2", on ? "border-line" : "border-dashed border-line opacity-60")}>
                <input type="checkbox" className="accent-[#5B38F5]" checked={on} onChange={(e) => setF({ ...f, participants: e.target.checked ? [...f.participants, r.id] : f.participants.filter((x) => x !== r.id) })} aria-label={`Include ${r.name}`} />
                <span className="flex-1 text-[14px]">{r.name}</span>
                {on && f.method !== "equal" && (
                  <Input className="!h-10 w-32" inputMode="decimal" placeholder={f.method === "custom" ? "0.00" : "%"} value={f.values[r.id] ?? ""} onChange={(e) => setF({ ...f, values: { ...f.values, [r.id]: e.target.value } })} aria-label={`${r.name} ${f.method === "custom" ? "amount" : "percent"}`} />
                )}
                {on && preview && <span className="tnum w-28 text-right text-[13px] text-muted">{formatMinor(preview[r.id] ?? 0, cur)}</span>}
              </div>
            );
          })}
        </div>
      )}
      {splitErr && <p className="mt-3 rounded-[12px] bg-bad-soft p-3 text-[13px] text-bad-strong">{splitErr}</p>}
      {preview && !splitErr && (
        <p className="mt-3 text-[13px] text-ok-strong">
          Allocation equals total: {formatMinor(Object.values(preview).reduce((a, b) => a + b, 0), cur)}
          {f.method === "sponsor" && " — excluded from member balances."}
        </p>
      )}
    </Modal>
  );
}
