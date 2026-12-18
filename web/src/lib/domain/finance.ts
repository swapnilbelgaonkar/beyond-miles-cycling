// Expense splitting and settlement. All money is integer minor units (paise /
// chhertum). No floating-point currency arithmetic.

export type Currency = "INR" | "BTN";

export interface Money {
  minor: number; // integer
  currency: Currency;
}

export function toMinor(major: number | string): number {
  const s = typeof major === "number" ? major.toFixed(2) : major.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) throw new Error(`Invalid amount: "${major}"`);
  const neg = s.startsWith("-");
  const [i, f = ""] = s.replace("-", "").split(".");
  const v = Number(i) * 100 + Number((f + "00").slice(0, 2));
  return neg ? -v : v;
}

export function formatMinor(minor: number, currency: Currency = "INR"): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const major = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, "0");
  const symbol = currency === "INR" ? "₹" : "Nu. ";
  return `${sign}${symbol}${major.toLocaleString("en-IN")}.${cents}`;
}

/**
 * Convert using a rate expressed as an exact decimal string (e.g. "1.0000"
 * BTN→INR). Rounded half-up to the minor unit. Rate is stored on the expense
 * together with its date and source for auditability.
 */
export function convertMinor(minor: number, rate: string): number {
  if (!/^\d+(\.\d{1,6})?$/.test(rate)) throw new Error(`Invalid rate: "${rate}"`);
  const [i, f = ""] = rate.split(".");
  const scale = 10 ** f.length;
  const rateInt = Number(i) * scale + Number(f || "0");
  const num = minor * rateInt;
  return num >= 0 ? Math.floor((num + scale / 2) / scale) : -Math.floor((-num + scale / 2) / scale);
}

export type SplitMethod = "equal" | "custom" | "percentage" | "personal" | "sponsor";

export interface SplitInput {
  method: SplitMethod;
  totalMinor: number;
  payerId: string;
  participants: string[];
  /** custom: minor amounts per participant; percentage: basis points (100% = 10000). */
  values?: Record<string, number>;
}

export type Shares = Record<string, number>;

export class SplitError extends Error {}

/** Allocate a total across participants. Sum of shares always equals the total. */
export function computeShares(input: SplitInput): Shares {
  const { method, totalMinor, participants, payerId, values = {} } = input;
  if (!Number.isInteger(totalMinor) || totalMinor <= 0) throw new SplitError("Amount must be greater than zero.");
  if (method === "personal") return { [payerId]: totalMinor };
  if (method === "sponsor") return {};
  if (participants.length === 0) throw new SplitError("Select at least one participant.");

  if (method === "equal") {
    const base = Math.floor(totalMinor / participants.length);
    let rem = totalMinor - base * participants.length;
    const out: Shares = {};
    // Remainder paise go to participants in a stable order (sorted ids).
    for (const p of [...participants].sort()) {
      out[p] = base + (rem > 0 ? 1 : 0);
      if (rem > 0) rem--;
    }
    return out;
  }

  if (method === "custom") {
    const out: Shares = {};
    let sum = 0;
    for (const p of participants) {
      const v = values[p] ?? 0;
      if (!Number.isInteger(v) || v < 0) throw new SplitError("Custom amounts must be zero or positive.");
      out[p] = v;
      sum += v;
    }
    if (sum !== totalMinor)
      throw new SplitError(`Custom amounts add up to ${formatMinor(sum)} but the expense is ${formatMinor(totalMinor)}.`);
    return out;
  }

  // percentage (basis points)
  let bpSum = 0;
  for (const p of participants) bpSum += values[p] ?? 0;
  if (bpSum !== 10_000) throw new SplitError(`Percentages add up to ${(bpSum / 100).toFixed(2)}%, not 100%.`);
  const out: Shares = {};
  let allocated = 0;
  const ordered = [...participants].sort();
  ordered.forEach((p, idx) => {
    if (idx === ordered.length - 1) out[p] = totalMinor - allocated;
    else {
      out[p] = Math.floor((totalMinor * (values[p] ?? 0)) / 10_000);
      allocated += out[p];
    }
  });
  return out;
}

export interface LedgerExpense {
  payerId: string;
  amountMinor: number; // in reporting currency
  shares: Shares; // in reporting currency
  sponsorCovered?: boolean;
}

export interface LedgerPayment {
  fromId: string;
  toId: string;
  amountMinor: number;
}

export interface Balance {
  memberId: string;
  paidMinor: number;
  shareMinor: number;
  /** positive = receivable, negative = payable */
  netMinor: number;
}

export function balances(members: string[], expenses: LedgerExpense[], payments: LedgerPayment[]): Balance[] {
  const map = new Map<string, Balance>(members.map((m) => [m, { memberId: m, paidMinor: 0, shareMinor: 0, netMinor: 0 }]));
  const get = (id: string) => {
    if (!map.has(id)) map.set(id, { memberId: id, paidMinor: 0, shareMinor: 0, netMinor: 0 });
    return map.get(id)!;
  };
  for (const e of expenses) {
    if (e.sponsorCovered) continue;
    const shareSum = Object.values(e.shares).reduce((a, b) => a + b, 0);
    if (shareSum !== e.amountMinor) throw new SplitError("Expense shares do not equal the expense total.");
    get(e.payerId).paidMinor += e.amountMinor;
    for (const [m, s] of Object.entries(e.shares)) get(m).shareMinor += s;
  }
  for (const b of map.values()) b.netMinor = b.paidMinor - b.shareMinor;
  for (const p of payments) {
    get(p.fromId).netMinor += p.amountMinor;
    get(p.toId).netMinor -= p.amountMinor;
  }
  return [...map.values()];
}

/** Greedy minimal set of transfers that settles all balances. */
export function settlementPlan(bal: Balance[]): LedgerPayment[] {
  const debtors = bal.filter((b) => b.netMinor < 0).map((b) => ({ id: b.memberId, amt: -b.netMinor }));
  const creditors = bal.filter((b) => b.netMinor > 0).map((b) => ({ id: b.memberId, amt: b.netMinor }));
  debtors.sort((a, b) => b.amt - a.amt || a.id.localeCompare(b.id));
  creditors.sort((a, b) => b.amt - a.amt || a.id.localeCompare(b.id));
  const out: LedgerPayment[] = [];
  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const x = Math.min(debtors[i].amt, creditors[j].amt);
    if (x > 0) out.push({ fromId: debtors[i].id, toId: creditors[j].id, amountMinor: x });
    debtors[i].amt -= x;
    creditors[j].amt -= x;
    if (debtors[i].amt === 0) i++;
    if (creditors[j].amt === 0) j++;
  }
  return out;
}
