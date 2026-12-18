"use client";
import { useState } from "react";
import { Plus, Minus, PackagePlus, AlertTriangle, Hotel, Bike, Zap, Utensils, History } from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { can } from "@/lib/domain/rbac";
import { formatMinor, toMinor } from "@/lib/domain/finance";
import { userName } from "@/lib/data/derive";
import type { Accommodation, EquipmentCategory, InventoryTx } from "@/lib/data/types";
import { Card, CardHeader, PageHeader, Button, Badge, Table, Tr, Modal, Field, Input, Select, Tabs, type Tone } from "@/components/ui";

const AC_TONE: Record<Accommodation["status"], Tone> = { proposed: "neutral", shortlisted: "info", confirmed: "ok", "checked-in": "brand", completed: "neutral", cancelled: "bad" };
const NEXT: Partial<Record<Accommodation["status"], Accommodation["status"][]>> = {
  proposed: ["shortlisted", "cancelled"],
  shortlisted: ["confirmed", "cancelled"],
  confirmed: ["checked-in", "cancelled"],
  "checked-in": ["completed"],
};

export default function LogisticsPage() {
  const s = useStore();
  const me = useMe()!;
  const edit = can(me.role, "logistics.edit");
  const [tab, setTab] = useState<"equipment" | "accommodation" | "history">("equipment");
  const [txn, setTxn] = useState<{ id: string; kind: InventoryTx["kind"] } | null>(null);
  const [addEq, setAddEq] = useState(false);
  const [addAc, setAddAc] = useState(false);
  const [confirmAc, setConfirmAc] = useState<string | null>(null);
  const low = s.equipment.filter((e) => e.qty < e.minQty);

  return (
    <>
      <PageHeader
        title="Logistics"
        sub="Shared equipment, inventory movements and overnight stays"
        actions={
          edit ? (
            tab === "accommodation" ? (
              <Button icon={Hotel} onClick={() => setAddAc(true)}>Add accommodation</Button>
            ) : (
              <Button icon={PackagePlus} onClick={() => setAddEq(true)}>Add equipment</Button>
            )
          ) : undefined
        }
      />
      {low.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-[18px] bg-warn-soft p-4 text-[14px] text-[#7a4a00]">
          <AlertTriangle size={18} /> Low stock: {low.map((l) => `${l.name} (${l.qty}/${l.minQty})`).join(", ")}
        </div>
      )}
      <div className="mb-6">
        <Tabs value={tab} onChange={setTab} items={[{ value: "equipment", label: "Equipment", count: s.equipment.length }, { value: "accommodation", label: "Accommodation", count: s.accommodations.length }, { value: "history", label: "Inventory history" }]} />
      </div>

      {tab === "equipment" && (
        <Card>
          <Table head={["Item", "Category", "Quantity", "Minimum", "Condition", "Owner", ""]}>
            {s.equipment.map((e) => (
              <Tr key={e.id}>
                <td className="font-medium">{e.name}</td>
                <td className="capitalize">{e.category}</td>
                <td className="tnum">
                  <span className={e.qty < e.minQty ? "font-semibold text-bad-strong" : ""}>{e.qty}</span> {e.unit}
                  {e.qty < e.minQty && <Badge tone="warn" className="ml-2">low</Badge>}
                </td>
                <td className="tnum text-muted">{e.minQty}</td>
                <td>
                  <Badge tone={e.condition === "good" ? "ok" : e.condition === "worn" ? "warn" : "bad"}>{e.condition}</Badge>
                </td>
                <td className="text-muted">{e.ownerId === "shared" ? "Shared" : userName(s, e.ownerId)}</td>
                <td>
                  {edit && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="soft" icon={Plus} onClick={() => setTxn({ id: e.id, kind: "add" })} aria-label={`Add stock to ${e.name}`} />
                      <Button size="sm" variant="ghost" icon={Minus} onClick={() => setTxn({ id: e.id, kind: "consume" })} aria-label={`Use ${e.name}`} />
                    </div>
                  )}
                </td>
              </Tr>
            ))}
          </Table>
        </Card>
      )}

      {tab === "accommodation" && (
        <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
          {s.accommodations.map((a) => (
            <Card key={a.id} hover>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[17px] font-semibold">{a.name}</div>
                  <div className="text-[13px] capitalize text-muted">
                    {a.type} · {a.town}
                  </div>
                </div>
                <Badge tone={AC_TONE[a.status]}>{a.status}</Badge>
              </div>
              <dl className="tnum mt-4 grid grid-cols-2 gap-2 text-[13px]">
                <div className="rounded-[12px] bg-canvas-2 p-2.5"><dt className="text-muted">Check-in</dt><dd className="font-semibold">{a.checkIn}</dd></div>
                <div className="rounded-[12px] bg-canvas-2 p-2.5"><dt className="text-muted">Check-out</dt><dd className="font-semibold">{a.checkOut}</dd></div>
                <div className="rounded-[12px] bg-canvas-2 p-2.5"><dt className="text-muted">Total</dt><dd className="font-semibold">{formatMinor(a.totalMinor)}</dd></div>
                <div className="rounded-[12px] bg-canvas-2 p-2.5"><dt className="text-muted">Outstanding</dt><dd className="font-semibold">{formatMinor(a.totalMinor - a.advanceMinor)}</dd></div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone={a.bikeStorage ? "ok" : "neutral"} icon={Bike}>{a.bikeStorage ? "Bike storage" : "No bike storage"}</Badge>
                <Badge tone={a.charging ? "ok" : "neutral"} icon={Zap}>{a.charging ? "Charging" : "No charging"}</Badge>
                <Badge tone={a.food ? "ok" : "neutral"} icon={Utensils}>{a.food ? "Food" : "No food"}</Badge>
              </div>
              <div className="mt-3 text-[12px] text-muted">{a.bookingRef ? `Booking ref ${a.bookingRef}` : "No booking reference recorded"} · {a.rooms} rooms / {a.guests} guests</div>
              {edit && NEXT[a.status] && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {NEXT[a.status]!.map((st) => (
                    <Button key={st} size="sm" variant={st === "cancelled" ? "ghost" : "soft"} onClick={() => (st === "confirmed" && !a.bookingRef ? setConfirmAc(a.id) : s.setAccommodationStatus(a.id, st))}>
                      {st === "cancelled" ? "Cancel" : `Mark ${st}`}
                    </Button>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === "history" && (
        <Card>
          <CardHeader title="Inventory transactions" sub="Every movement is recorded" />
          <Table head={["When", "Item", "Movement", "Qty", "By", "Note"]}>
            {s.inventoryTx.map((t) => (
              <Tr key={t.id}>
                <td className="tnum text-[13px]"><History size={12} className="mr-1 inline text-muted" />{new Date(t.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                <td>{s.equipment.find((e) => e.id === t.itemId)?.name ?? "Removed item"}</td>
                <td className="capitalize">{t.kind}</td>
                <td className="tnum">{t.kind === "add" || t.kind === "return" ? "+" : "−"}{t.qty}</td>
                <td>{userName(s, t.by)}</td>
                <td className="text-muted">{t.note}</td>
              </Tr>
            ))}
          </Table>
        </Card>
      )}

      {txn && <TxnModal {...txn} onClose={() => setTxn(null)} />}
      <AddEquipmentModal open={addEq} onClose={() => setAddEq(false)} />
      <AddAccommodationModal open={addAc} onClose={() => setAddAc(false)} />
      {confirmAc && <ConfirmBookingModal id={confirmAc} onClose={() => setConfirmAc(null)} />}
    </>
  );
}

function TxnModal({ id, kind: initial, onClose }: { id: string; kind: InventoryTx["kind"]; onClose: () => void }) {
  const s = useStore();
  const item = s.equipment.find((e) => e.id === id)!;
  const [kind, setKind] = useState(initial);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  return (
    <Modal open onClose={onClose} title={item.name} description={`In stock: ${item.qty} ${item.unit}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={() => { s.inventoryTxn(id, kind, qty, note || undefined); onClose(); }}>Record</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Movement">
          <Select value={kind} onChange={(e) => setKind(e.target.value as InventoryTx["kind"])}>
            <option value="add">Add stock</option>
            <option value="consume">Consume</option>
            <option value="issue">Issue to rider</option>
            <option value="return">Return</option>
            <option value="damage">Report damaged</option>
          </Select>
        </Field>
        <Field label="Quantity">
          <Input type="number" min={1} step={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Note">
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} />
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function AddEquipmentModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useStore((s) => s.addEquipment);
  const [f, setF] = useState({ name: "", category: "spares" as EquipmentCategory, qty: 1, unit: "pcs", minQty: 1 });
  return (
    <Modal open={open} onClose={onClose} title="Add equipment" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!f.name.trim() || f.qty < 0 || f.minQty < 0} onClick={() => { add({ ...f, name: f.name.trim(), ownerId: "shared", condition: "good" }); onClose(); setF({ ...f, name: "" }); }}>Add</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Item name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></Field></div>
        <Field label="Category">
          <Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as EquipmentCategory })}>
            {["safety", "spares", "tools", "clothing", "electronics", "charging", "first-aid", "water", "nutrition", "documents", "camping"].map((c) => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Unit"><Input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} maxLength={20} /></Field>
        <Field label="Quantity"><Input type="number" min={0} value={f.qty} onChange={(e) => setF({ ...f, qty: Math.max(0, Math.floor(Number(e.target.value))) })} /></Field>
        <Field label="Minimum (low-stock alert)"><Input type="number" min={0} value={f.minQty} onChange={(e) => setF({ ...f, minQty: Math.max(0, Math.floor(Number(e.target.value))) })} /></Field>
      </div>
    </Modal>
  );
}

function AddAccommodationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const add = useStore((s) => s.addAccommodation);
  const [f, setF] = useState({ name: "", town: "", type: "hotel" as Accommodation["type"], checkIn: "", checkOut: "", total: "", phone: "" });
  let totalMinor = 0;
  let err: string | undefined;
  try { totalMinor = f.total ? toMinor(f.total) : 0; } catch { err = "Invalid amount"; }
  const dateErr = f.checkIn && f.checkOut && f.checkOut <= f.checkIn ? "Check-out must be after check-in" : undefined;
  return (
    <Modal open={open} onClose={onClose} title="Add accommodation" description="New stays start as proposed. Mark confirmed only with a booking reference." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!f.name.trim() || !f.town.trim() || !f.checkIn || !f.checkOut || !!err || !!dateErr} onClick={() => { add({ name: f.name.trim(), town: f.town.trim(), type: f.type, contact: "Front desk", phone: f.phone, checkIn: f.checkIn, checkOut: f.checkOut, rooms: 3, guests: 6, totalMinor, advanceMinor: 0, status: "proposed", bikeStorage: false, charging: false, food: false }); onClose(); }}>Add</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></Field>
        <Field label="Town"><Input value={f.town} onChange={(e) => setF({ ...f, town: e.target.value })} maxLength={60} /></Field>
        <Field label="Type">
          <Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Accommodation["type"] })}>
            {["hotel", "guesthouse", "homestay", "dharamshala", "camp"].map((t) => <option key={t}>{t}</option>)}
          </Select>
        </Field>
        <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={20} /></Field>
        <Field label="Check-in"><Input type="date" value={f.checkIn} onChange={(e) => setF({ ...f, checkIn: e.target.value })} /></Field>
        <Field label="Check-out" error={dateErr}><Input type="date" value={f.checkOut} onChange={(e) => setF({ ...f, checkOut: e.target.value })} /></Field>
        <Field label="Total cost (INR)" error={err}><Input inputMode="decimal" value={f.total} onChange={(e) => setF({ ...f, total: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function ConfirmBookingModal({ id, onClose }: { id: string; onClose: () => void }) {
  const set = useStore((s) => s.setAccommodationStatus);
  const [ref, setRef] = useState("");
  return (
    <Modal open onClose={onClose} title="Confirm booking" description="A booking is shown as confirmed only when its confirmation is recorded." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!ref.trim()} onClick={() => { set(id, "confirmed", ref.trim()); onClose(); }}>Confirm</Button></>}>
      <Field label="Booking reference"><Input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={40} /></Field>
    </Modal>
  );
}
