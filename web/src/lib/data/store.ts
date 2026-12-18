"use client";
// Local persisted store. In this phase it stands in for the backend: every
// mutation is permission-checked with the same RBAC table the server will use,
// audited, and (when "offline") queued with an operation id for idempotent sync.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { buildSeed, WAYPOINTS, type Seed } from "./seed";
import type * as T from "./types";
import { assertCan, type Permission, type Role } from "../domain/rbac";
import { cumulativeKm, offsetKm, pointAlong, projectOntoRoute } from "../domain/geo";
import { newDistanceAwards, DEFAULT_BADGES } from "../domain/milestones";
import { computeShares, convertMinor, SplitError, type SplitMethod, type Currency } from "../domain/finance";
import { canTransition, type SosStatus } from "../domain/safety";

let counter = 0;
export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(counter++).toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;

export interface Toast {
  id: string;
  kind: "success" | "error" | "info";
  text: string;
}

interface UiState {
  sessionUserId: string | null;
  online: boolean;
  toasts: Toast[];
  demoRemoved: boolean;
}

export type State = Seed & UiState & Actions;

interface Actions {
  login(userId: string): void;
  logout(): void;
  toast(kind: Toast["kind"], text: string): void;
  dismissToast(id: string): void;
  setOnline(v: boolean): void;

  tickSim(realDtMs: number): void;
  setSim(p: Partial<T.SimState>): void;
  resetTodayRide(): void;

  requestCheckin(type: T.CheckinType, dueInMin: number): void;
  submitCheckin(response: T.CheckinResponse, message?: string, requestId?: string): void;
  activateSos(type: T.IncidentType, message?: string): string | undefined;
  advanceIncident(id: string, to: SosStatus, note: string): void;
  createRegroup(name: string, routeKm: number): void;

  createRouteDraft(change: string, excludedWaypointIds: string[]): void;
  submitRoute(id: string): void;
  approveRoute(id: string): void;
  rejectRoute(id: string): void;
  publishRoute(id: string): void;
  acknowledgeRoute(id: string): void;
  addPoi(p: Omit<T.Poi, "id" | "updatedAt" | "lat" | "lng" | "source" | "verification">): void;
  setPoiVerification(id: string, v: T.Verification): void;

  addActivity(dayId: string, a: Omit<T.Activity, "id">): void;
  toggleActivity(dayId: string, activityId: string): void;
  removeActivity(dayId: string, activityId: string): void;
  setPlanStatus(dayId: string, status: T.PlanStatus): void;
  updateDayNotes(dayId: string, notes: string): void;
  addSuggestion(dayId: string, text: string): void;
  voteSuggestion(dayId: string, sgId: string): void;
  resolveSuggestion(dayId: string, sgId: string, status: "accepted" | "rejected"): void;

  sendMessage(channelId: string, text: string, replyTo?: string): void;
  react(messageId: string, emoji: string): void;
  togglePin(messageId: string): void;
  createPoll(channelId: string, question: string, options: string[]): void;
  vote(pollId: string, optionId: string): void;
  closePollAndAnnounce(pollId: string): void;
  publishAnnouncement(title: string, body: string, priority: T.Announcement["priority"]): void;
  acknowledgeAnnouncement(id: string): void;

  addExpense(input: {
    title: string; date: string; category: T.ExpenseCategory; amountMinor: number; currency: Currency; rate: string; rateSource: string;
    payerId: string; method: SplitMethod; participants: string[]; values: Record<string, number>; paymentMethod: T.Expense["paymentMethod"]; note?: string;
  }): boolean;
  setExpenseStatus(id: string, status: T.Expense["status"]): void;
  recordPayment(p: Omit<T.Payment, "id" | "at" | "verified">): void;

  addEquipment(i: Omit<T.EquipmentItem, "id">): void;
  inventoryTxn(itemId: string, kind: T.InventoryTx["kind"], qty: number, note?: string): void;
  addAccommodation(a: Omit<T.Accommodation, "id">): void;
  setAccommodationStatus(id: string, status: T.Accommodation["status"], bookingRef?: string): void;

  setDocStatus(id: string, status: T.TravelDoc["status"]): void;
  toggleBorderItem(id: string): void;

  updateConsent(riderId: string, patch: Partial<Omit<T.Consent, "history">>): void;
  setRole(userId: string, role: Role): void;
  setFlag(flag: keyof T.FeatureFlags, v: boolean): void;
  updateSettings(p: Partial<T.Settings>): void;
  markNoticesRead(): void;
  resetDemo(): void;
  removeDemoData(): void;
}

const ROUTE_CUM = () => cumulativeKm(WAYPOINTS);

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const me = () => {
        const s = get();
        return s.users.find((u) => u.id === s.sessionUserId);
      };
      /** Permission check that surfaces a toast instead of silently failing. */
      const guard = (p: Permission): T.User | null => {
        const u = me();
        try {
          assertCan(u?.role, p);
          return u!;
        } catch (e) {
          get().toast("error", (e as Error).message);
          return null;
        }
      };
      const audit = (actorId: string, action: string, target: string) =>
        set((s) => ({ audit: [{ id: uid("au"), at: Date.now(), actorId, action, target }, ...s.audit].slice(0, 500) }));
      const notify = (n: Omit<T.Notice, "id" | "at" | "readBy">) =>
        set((s) => ({ notices: [{ ...n, id: uid("n"), at: Date.now(), readBy: [] }, ...s.notices].slice(0, 200) }));
      const queue = (kind: T.SyncOp["kind"], refId: string, opId: string) =>
        set((s) => (s.online ? s : { syncQueue: [...s.syncQueue, { opId, kind, refId, createdAt: Date.now(), attempts: 0 }] }));

      return {
        ...buildSeed(Date.now()),
        sessionUserId: null,
        online: true,
        toasts: [],
        demoRemoved: false,

        login: (userId) => {
          set({ sessionUserId: userId });
          audit(userId, "session.login", "Demo sign-in");
        },
        logout: () => set({ sessionUserId: null }),
        toast: (kind, text) => {
          const id = uid("t");
          set((s) => ({ toasts: [...s.toasts, { id, kind, text }] }));
          setTimeout(() => get().dismissToast(id), kind === "error" ? 6000 : 3500);
        },
        dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

        setOnline: (v) => {
          if (v) {
            const q = get().syncQueue;
            // Idempotent flush: each op id applied at most once.
            const applied = new Set<string>();
            set((s) => ({
              online: true,
              syncQueue: [],
              messages: s.messages.map((m) => (q.some((o) => o.opId === m.opId) ? { ...m, sync: "synced" } : m)),
              checkins: s.checkins.map((c) => (q.some((o) => o.refId === c.id) ? { ...c, sync: "synced" } : c)),
              expenses: s.expenses.map((e) => (q.some((o) => o.opId === e.opId) ? { ...e, sync: "synced" } : e)),
              incidents: s.incidents.map((i) =>
                i.status === "pending-transmission"
                  ? { ...i, status: "sent-to-server", updates: [...i.updates, { at: Date.now(), by: "system", status: "sent-to-server", note: "Transmitted after connectivity returned" }] }
                  : i,
              ),
            }));
            q.forEach((o) => applied.add(o.opId));
            if (q.length) get().toast("success", `Synchronised ${applied.size} pending operation${applied.size === 1 ? "" : "s"}.`);
          } else {
            set({ online: false });
            get().toast("info", "Offline mode: new records are saved locally and queued.");
          }
        },

        // ---------------- Simulator (demonstration only) ----------------
        tickSim: (realDtMs) => {
          const s = get();
          if (!s.sim.running || s.demoRemoved) return;
          const dtS = (realDtMs / 1000) * s.sim.multiplier;
          const now = Date.now();
          const cum = ROUTE_CUM();
          const day = s.days.find((d) => d.day === s.expedition.currentDay);
          if (!day || day.restDay) return;
          const endKm = cum[day.toWp];
          const live = { ...s.live };
          const active = Object.values(live).filter((l) => l.status === "riding");
          const mean = active.length ? active.reduce((a, l) => a + l.progressKm, 0) / active.length : 0;
          const newAwards: T.Achievement[] = [];
          const existing = new Set(s.achievements.map((a) => a.key));
          for (const r of s.riders) {
            const l = { ...live[r.id] };
            if (s.sim.offlineRider === r.id) continue; // no transmissions; position goes stale
            const activeSos = s.incidents.some((i) => i.riderId === r.id && !["resolved", "cancelled"].includes(i.status));
            if (l.status === "riding" && !activeSos && s.sim.pausedRider !== r.id) {
              let speed = 19 + (mean - l.progressKm) * 0.6 + (Math.random() - 0.5) * 3;
              speed = Math.max(13, Math.min(27, speed));
              if (s.sim.separationRider === r.id) speed = 7 + Math.random() * 2;
              const dKm = (speed * dtS) / 3600;
              const newProg = Math.min(endKm, l.progressKm + dKm);
              const moved = newProg - l.progressKm;
              l.progressKm = newProg;
              l.todayKm += moved;
              l.totalKm += moved;
              l.movingMin += dtS / 60;
              l.speedKmh = Math.round(speed * 10) / 10;
              if (newProg >= endKm) {
                l.status = "arrived";
                l.speedKmh = 0;
              }
            } else if (s.sim.pausedRider === r.id && l.status === "riding") {
              l.status = "resting";
              l.speedKmh = 0;
            } else if (s.sim.pausedRider !== r.id && l.status === "resting") {
              l.status = "riding";
            } else {
              l.speedKmh = 0;
            }
            if (l.status === "resting") l.restMin += dtS / 60;
            let pos = pointAlong(WAYPOINTS, l.progressKm);
            if (s.sim.deviationRider === r.id) pos = offsetKm(pos, 2.6, 1.4);
            const proj = projectOntoRoute(WAYPOINTS, pos);
            l.lat = pos.lat;
            l.lng = pos.lng;
            l.offRouteKm = proj.offRouteKm;
            l.accuracyM = 6 + Math.round(Math.random() * 14);
            l.battery = Math.max(1, l.battery - dtS / 600);
            if (s.sim.lowBatteryRider === r.id) l.battery = Math.min(l.battery, 14);
            l.updatedAt = now;
            live[r.id] = l;
            for (const a of newDistanceAwards(s.expedition.id, r.id, l.totalKm, existing, now)) {
              existing.add(a.key);
              newAwards.push(a);
            }
          }
          set({ live, achievements: newAwards.length ? [...s.achievements, ...newAwards] : s.achievements });
          for (const a of newAwards) {
            const r = s.riders.find((x) => x.id === a.riderId)!;
            const b = DEFAULT_BADGES.find((x) => x.id === a.badgeId)!;
            notify({ title: `${r.name.split(" ")[0]} earned ${b.name}`, body: `${b.description}. (Simulated GPS)`, priority: "info", category: "milestone", href: "/milestones", audience: "all" });
          }
        },
        setSim: (p) => {
          const u = guard("simulator.control");
          if (!u) return;
          set((s) => ({ sim: { ...s.sim, ...p } }));
          audit(u.id, "simulator.update", JSON.stringify(p));
        },
        resetTodayRide: () => {
          const u = guard("simulator.control");
          if (!u) return;
          const fresh = buildSeed(Date.now());
          set((s) => ({
            live: fresh.live,
            sim: { running: true, multiplier: s.sim.multiplier },
            achievements: s.achievements.filter((a) => fresh.achievements.some((f) => f.key === a.key)),
          }));
          get().toast("success", "Today's simulated ride restarted.");
        },

        // ---------------- Safety ----------------
        requestCheckin: (type, dueInMin) => {
          const u = guard("safety.request-checkin");
          if (!u) return;
          const now = Date.now();
          const req: T.CheckinRequest = { id: uid("cr"), type, createdBy: u.id, createdAt: now, dueAt: now + dueInMin * 60_000, riderIds: get().expedition.riderIds };
          set((s) => ({ checkinRequests: [req, ...s.checkinRequests] }));
          notify({ title: "Safety check-in requested", body: `Respond within ${dueInMin} min.`, priority: "important", category: "checkin", href: "/safety", audience: "all" });
          audit(u.id, "checkin.request", type);
          get().toast("success", "Check-in request sent to all riders (in-app).");
        },
        submitCheckin: (response, message, requestId) => {
          const u = guard("safety.checkin");
          if (!u?.riderId) {
            if (u) get().toast("error", "Only riders can submit their own check-in.");
            return;
          }
          const l = get().live[u.riderId];
          const c: T.Checkin = { id: uid("ck"), riderId: u.riderId, requestId, type: requestId ? get().checkinRequests.find((r) => r.id === requestId)?.type ?? "scheduled" : "scheduled", response, message, at: Date.now(), lat: l?.lat, lng: l?.lng, accuracyM: l?.accuracyM, sync: get().online ? "synced" : "pending" };
          set((s) => ({ checkins: [c, ...s.checkins] }));
          queue("checkin", c.id, c.id);
          if (response === "assistance" || response === "unwell" || response === "bike-issue")
            notify({ title: `${u.name} needs attention`, body: `Check-in response: ${response}${message ? ` — ${message}` : ""}`, priority: "important", category: "checkin", href: "/safety", audience: "leaders" });
          get().toast("success", get().online ? "Check-in sent." : "Check-in saved locally; will sync when online.");
        },
        activateSos: (type, message) => {
          const u = guard("safety.sos");
          if (!u?.riderId) {
            if (u) get().toast("error", "SOS is activated by a rider from their own device.");
            return;
          }
          const l = get().live[u.riderId];
          const now = Date.now();
          const inc: T.Incident = {
            id: uid("inc"), riderId: u.riderId, type, status: "pending-transmission", demo: true, createdAt: now, lat: l?.lat, lng: l?.lng, accuracyM: l?.accuracyM, locationAt: l?.updatedAt ?? undefined, battery: l ? Math.round(l.battery) : undefined, message, acknowledgements: [],
            updates: [
              { at: now, by: u.id, status: "created", note: "Incident saved locally on device" },
              { at: now, by: "system", status: "pending-transmission", note: get().online ? "Attempting delivery" : "No connection: queued for transmission" },
            ],
          };
          set((s) => ({ incidents: [inc, ...s.incidents] }));
          audit(u.id, "sos.activate", `${type} (DEMO)`);
          if (get().online) {
            setTimeout(() => {
              set((s) => ({
                incidents: s.incidents.map((i) => (i.id === inc.id && i.status === "pending-transmission" ? { ...i, status: "sent-to-server", updates: [...i.updates, { at: Date.now(), by: "system", status: "sent-to-server", note: "Server received the incident (demo server)" }] } : i)),
              }));
              notify({ title: `SOS (TEST): ${u.name}`, body: `${type}${message ? ` — ${message}` : ""}. Demo incident: no real contacts notified.`, priority: "emergency", category: "sos", href: "/safety", audience: "leaders" });
            }, 1200);
          }
          return inc.id;
        },
        advanceIncident: (id, to, note) => {
          const inc = get().incidents.find((i) => i.id === id);
          if (!inc) return;
          const u = me();
          const own = u?.riderId === inc.riderId;
          // Riders may cancel their own SOS; everything else needs safety.manage.
          if (!(own && to === "cancelled")) {
            if (!guard("safety.manage")) return;
          }
          if (!canTransition(inc.status, to)) {
            get().toast("error", `Cannot move incident from "${inc.status}" to "${to}".`);
            return;
          }
          const now = Date.now();
          set((s) => ({
            incidents: s.incidents.map((i) =>
              i.id === id
                ? { ...i, status: to, acknowledgements: to === "acknowledged" ? [...i.acknowledgements, { by: u!.id, at: now }] : i.acknowledgements, updates: [...i.updates, { at: now, by: u!.id, status: to, note }] }
                : i,
            ),
          }));
          audit(u!.id, `incident.${to}`, id);
        },
        createRegroup: (name, routeKm) => {
          const u = guard("safety.request-checkin");
          if (!u) return;
          const p = pointAlong(WAYPOINTS, routeKm);
          set((s) => ({ pois: [{ id: uid("poi"), name, category: "regroup", lat: p.lat, lng: p.lng, routeKm: Math.round(routeKm), description: "Regrouping point set by leader.", source: "Leader", verification: "verified", updatedAt: Date.now() }, ...s.pois] }));
          notify({ title: "Regroup point set", body: `${name} at route km ${Math.round(routeKm)}.`, priority: "important", category: "regroup", href: "/team", audience: "all" });
          audit(u.id, "regroup.create", name);
          get().toast("success", "Regrouping point created and riders notified.");
        },

        // ---------------- Routes ----------------
        createRouteDraft: (change, excluded) => {
          const u = guard("route.edit");
          if (!u) return;
          const s = get();
          const pub = s.routes.find((r) => r.status === "published");
          const wps = WAYPOINTS.filter((w) => !excluded.includes(w.id) || w.kind !== "city");
          const v = Math.max(...s.routes.map((r) => r.version)) + 1;
          set({ routes: [...s.routes, { id: uid("rv"), version: v, createdBy: u.id, createdAt: Date.now(), change, status: "draft", waypoints: wps, acknowledgedBy: [] }] });
          audit(u.id, "route.draft", `v${v} (based on v${pub?.version ?? "-"})`);
          get().toast("success", `Draft route v${v} saved. It does not affect the published route.`);
        },
        submitRoute: (id) => {
          const u = guard("route.edit");
          if (!u) return;
          set((s) => ({ routes: s.routes.map((r) => (r.id === id && r.status === "draft" ? { ...r, status: "pending-approval" } : r)) }));
          audit(u.id, "route.submit", id);
        },
        approveRoute: (id) => {
          const u = guard("route.approve");
          if (!u) return;
          set((s) => ({ routes: s.routes.map((r) => (r.id === id && r.status === "pending-approval" ? { ...r, status: "approved", approvedBy: u.id } : r)) }));
          audit(u.id, "route.approve", id);
        },
        rejectRoute: (id) => {
          const u = guard("route.approve");
          if (!u) return;
          set((s) => ({ routes: s.routes.map((r) => (r.id === id && ["pending-approval", "draft"].includes(r.status) ? { ...r, status: "rejected" } : r)) }));
          audit(u.id, "route.reject", id);
        },
        publishRoute: (id) => {
          const u = guard("route.approve");
          if (!u) return;
          const r = get().routes.find((x) => x.id === id);
          if (r?.status !== "approved") {
            get().toast("error", "Only an approved route version can be published.");
            return;
          }
          set((s) => ({
            routes: s.routes.map((x) => (x.id === id ? { ...x, status: "published", publishedAt: Date.now(), acknowledgedBy: [] } : x.status === "published" ? { ...x, status: "superseded" } : x)),
          }));
          notify({ title: `Route v${r.version} published`, body: `${r.change} Please review and acknowledge. Downloaded offline routes are not replaced until you update them.`, priority: "important", category: "route", href: "/route", audience: "all" });
          audit(u.id, "route.publish", `v${r.version}`);
          get().toast("success", `Route v${r.version} published. Riders asked to acknowledge.`);
        },
        acknowledgeRoute: (id) => {
          const u = me();
          if (!u?.riderId) return;
          set((s) => ({ routes: s.routes.map((r) => (r.id === id && !r.acknowledgedBy.includes(u.riderId!) ? { ...r, acknowledgedBy: [...r.acknowledgedBy, u.riderId!] } : r)) }));
          get().toast("success", "Route acknowledged.");
        },
        addPoi: (p) => {
          const u = guard("route.view");
          if (!u) return;
          const pos = pointAlong(WAYPOINTS, p.routeKm);
          const leader = u.role === "leader";
          set((s) => ({ pois: [{ ...p, id: uid("poi"), lat: pos.lat, lng: pos.lng, source: leader ? "Leader" : `Report by ${u.name}`, verification: leader ? "verified" : "unverified-report", updatedAt: Date.now() }, ...s.pois] }));
          audit(u.id, "poi.add", p.name);
          get().toast("success", leader ? "Point of interest added." : "Added as an unverified rider report.");
        },
        setPoiVerification: (id, v) => {
          const u = guard("route.approve");
          if (!u) return;
          set((s) => ({ pois: s.pois.map((p) => (p.id === id ? { ...p, verification: v, updatedAt: Date.now() } : p)) }));
          audit(u.id, "poi.verify", `${id} → ${v}`);
        },

        // ---------------- Itinerary ----------------
        addActivity: (dayId, a) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, activities: [...d.activities, { ...a, id: uid("act") }].sort((x, y) => x.time.localeCompare(y.time)), status: d.status === "published" || d.status === "approved" ? "revised" : d.status } : d)) }));
          audit(u.id, "itinerary.activity.add", `${dayId}: ${a.title}`);
        },
        toggleActivity: (dayId, actId) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, activities: d.activities.map((a) => (a.id === actId ? { ...a, done: !a.done } : a)) } : d)) }));
        },
        removeActivity: (dayId, actId) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, activities: d.activities.filter((a) => a.id !== actId), status: d.status === "published" ? "revised" : d.status } : d)) }));
        },
        setPlanStatus: (dayId, status) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          const d = get().days.find((x) => x.id === dayId)!;
          set((s) => ({ days: s.days.map((x) => (x.id === dayId ? { ...x, status } : x)) }));
          if (status === "published") notify({ title: `Day ${d.day} plan published`, body: d.title, priority: "standard", category: "itinerary", href: "/itinerary", audience: "all" });
          audit(u.id, `itinerary.${status}`, `Day ${d.day}`);
        },
        updateDayNotes: (dayId, notes) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, notes } : d)) }));
        },
        addSuggestion: (dayId, text) => {
          const u = guard("itinerary.suggest");
          if (!u?.riderId) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, suggestions: [...d.suggestions, { id: uid("sg"), by: u.riderId!, text, at: Date.now(), votes: [u.riderId!], status: "open" }] } : d)) }));
          get().toast("success", "Suggestion sent to the leader.");
        },
        voteSuggestion: (dayId, sgId) => {
          const u = guard("itinerary.suggest");
          if (!u?.riderId) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, suggestions: d.suggestions.map((g) => (g.id === sgId ? { ...g, votes: g.votes.includes(u.riderId!) ? g.votes.filter((v) => v !== u.riderId) : [...g.votes, u.riderId!] } : g)) } : d)) }));
        },
        resolveSuggestion: (dayId, sgId, status) => {
          const u = guard("itinerary.edit");
          if (!u) return;
          set((s) => ({ days: s.days.map((d) => (d.id === dayId ? { ...d, suggestions: d.suggestions.map((g) => (g.id === sgId ? { ...g, status } : g)) } : d)) }));
          audit(u.id, `itinerary.suggestion.${status}`, sgId);
        },

        // ---------------- Communication ----------------
        sendMessage: (channelId, text, replyTo) => {
          const u = guard("messages.post");
          if (!u) return;
          const ch = get().channels.find((c) => c.id === channelId);
          if (ch?.official && u.role !== "leader") {
            get().toast("error", "Only the expedition leader posts in Official Announcements.");
            return;
          }
          const t = text.trim();
          if (!t) return;
          const opId = uid("op");
          const msg: T.Message = { id: uid("m"), opId, channelId, authorId: u.id, text: t.slice(0, 2000), at: Date.now(), reactions: {}, replyTo, sync: get().online ? "synced" : "pending" };
          set((s) => ({ messages: [...s.messages, msg] }));
          queue("message", msg.id, opId);
        },
        react: (messageId, emoji) => {
          const u = guard("messages.post");
          if (!u) return;
          set((s) => ({
            messages: s.messages.map((m) => {
              if (m.id !== messageId) return m;
              const cur = m.reactions[emoji] ?? [];
              return { ...m, reactions: { ...m.reactions, [emoji]: cur.includes(u.id) ? cur.filter((x) => x !== u.id) : [...cur, u.id] } };
            }),
          }));
        },
        togglePin: (messageId) => {
          const u = guard("announcements.publish");
          if (!u) return;
          set((s) => ({ messages: s.messages.map((m) => (m.id === messageId ? { ...m, pinned: !m.pinned } : m)) }));
        },
        createPoll: (channelId, question, options) => {
          const u = guard("messages.post");
          if (!u) return;
          const opts = options.map((o) => o.trim()).filter(Boolean);
          if (!question.trim() || opts.length < 2) {
            get().toast("error", "A poll needs a question and at least two options.");
            return;
          }
          set((s) => ({ polls: [{ id: uid("p"), channelId, question: question.trim(), options: opts.map((label, i) => ({ id: `o${i + 1}`, label })), votes: {}, createdBy: u.id, createdAt: Date.now(), closed: false }, ...s.polls] }));
        },
        vote: (pollId, optionId) => {
          const u = guard("messages.post");
          if (!u) return;
          set((s) => ({ polls: s.polls.map((p) => (p.id === pollId && !p.closed ? { ...p, votes: { ...p.votes, [u.id]: optionId } } : p)) }));
        },
        closePollAndAnnounce: (pollId) => {
          const u = guard("announcements.publish");
          if (!u) return;
          const p = get().polls.find((x) => x.id === pollId);
          if (!p) return;
          const tally = p.options.map((o) => ({ o, n: Object.values(p.votes).filter((v) => v === o.id).length })).sort((a, b) => b.n - a.n);
          const annId = uid("an");
          set((s) => ({
            polls: s.polls.map((x) => (x.id === pollId ? { ...x, closed: true, announcementId: annId } : x)),
            announcements: [{ id: annId, title: `Decision: ${p.question}`, body: `Agreed: ${tally[0].o.label} (${tally[0].n} of ${Object.keys(p.votes).length} votes).`, by: u.id, at: Date.now(), acknowledgedBy: [u.id], priority: "standard" }, ...s.announcements],
          }));
          get().toast("success", "Poll closed and the decision announced.");
        },
        publishAnnouncement: (title, body, priority) => {
          const u = guard("announcements.publish");
          if (!u) return;
          if (!title.trim()) return get().toast("error", "Announcement needs a title.");
          set((s) => ({ announcements: [{ id: uid("an"), title: title.trim(), body: body.trim(), by: u.id, at: Date.now(), acknowledgedBy: [u.id], priority }, ...s.announcements] }));
          notify({ title: `Announcement: ${title}`, body, priority: priority === "important" ? "important" : "standard", category: "announcement", href: "/messages", audience: "all" });
          audit(u.id, "announcement.publish", title);
        },
        acknowledgeAnnouncement: (id) => {
          const u = me();
          if (!u) return;
          set((s) => ({ announcements: s.announcements.map((a) => (a.id === id && !a.acknowledgedBy.includes(u.id) ? { ...a, acknowledgedBy: [...a.acknowledgedBy, u.id] } : a)) }));
        },

        // ---------------- Finance ----------------
        addExpense: (input) => {
          const u = guard("expenses.create");
          if (!u) return false;
          if (!input.title.trim()) {
            get().toast("error", "Give the expense a title.");
            return false;
          }
          try {
            const reportingMinor = input.currency === "INR" ? input.amountMinor : convertMinor(input.amountMinor, input.rate);
            const sharesOriginal = computeShares({ method: input.method, totalMinor: input.amountMinor, payerId: input.payerId, participants: input.participants, values: input.values });
            // Re-split in reporting currency so shares always sum exactly.
            const shares =
              input.currency === "INR"
                ? sharesOriginal
                : input.method === "sponsor"
                  ? {}
                  : computeShares({
                      method: "custom",
                      totalMinor: reportingMinor,
                      payerId: input.payerId,
                      participants: Object.keys(sharesOriginal),
                      values: (() => {
                        const keys = Object.keys(sharesOriginal).sort();
                        const out: Record<string, number> = {};
                        let acc = 0;
                        keys.forEach((k, i) => {
                          out[k] = i === keys.length - 1 ? reportingMinor - acc : Math.floor((sharesOriginal[k] * reportingMinor) / input.amountMinor);
                          acc += out[k];
                        });
                        return out;
                      })(),
                    });
            const e: T.Expense = { ...input, id: uid("e"), opId: uid("op"), reportingMinor, shares, status: u.role === "leader" ? "approved" : "submitted", createdBy: u.id, createdAt: Date.now(), sync: get().online ? "synced" : "pending" };
            set((s) => ({ expenses: [e, ...s.expenses] }));
            queue("expense", e.id, e.opId);
            audit(u.id, "expense.create", `${input.title}`);
            get().toast("success", e.status === "approved" ? "Expense recorded." : "Expense submitted for leader approval.");
            return true;
          } catch (err) {
            get().toast("error", err instanceof SplitError ? err.message : (err as Error).message);
            return false;
          }
        },
        setExpenseStatus: (id, status) => {
          const u = guard("expenses.approve");
          if (!u) return;
          set((s) => ({ expenses: s.expenses.map((e) => (e.id === id ? { ...e, status } : e)) }));
          audit(u.id, `expense.${status}`, id);
        },
        recordPayment: (p) => {
          const u = guard("expenses.create");
          if (!u) return;
          if (p.amountMinor <= 0 || p.fromId === p.toId) return get().toast("error", "Enter a positive amount between two different members.");
          set((s) => ({ payments: [{ ...p, id: uid("pay"), at: Date.now(), verified: false }, ...s.payments] }));
          audit(u.id, "payment.record", `${p.fromId} → ${p.toId}`);
          get().toast("success", "Payment recorded (manual record, not a verified bank transaction).");
        },

        // ---------------- Logistics ----------------
        addEquipment: (i) => {
          const u = guard("logistics.edit");
          if (!u) return;
          const item = { ...i, id: uid("eq") };
          set((s) => ({ equipment: [item, ...s.equipment], inventoryTx: [{ id: uid("tx"), itemId: item.id, kind: "add", qty: i.qty, by: u.id, at: Date.now(), note: "Initial stock" }, ...s.inventoryTx] }));
          audit(u.id, "equipment.add", i.name);
        },
        inventoryTxn: (itemId, kind, qty, note) => {
          const u = guard("logistics.edit");
          if (!u) return;
          const item = get().equipment.find((e) => e.id === itemId);
          if (!item || qty <= 0 || !Number.isInteger(qty)) return get().toast("error", "Quantity must be a whole number above zero.");
          const delta = kind === "add" || kind === "return" ? qty : -qty;
          if (item.qty + delta < 0) return get().toast("error", `Only ${item.qty} ${item.unit} in stock.`);
          set((s) => ({
            equipment: s.equipment.map((e) => (e.id === itemId ? { ...e, qty: e.qty + delta, condition: kind === "damage" ? "damaged" : e.condition } : e)),
            inventoryTx: [{ id: uid("tx"), itemId, kind, qty, by: u.id, at: Date.now(), note }, ...s.inventoryTx],
          }));
          if (item.qty + delta < item.minQty) notify({ title: `Low stock: ${item.name}`, body: `${item.qty + delta} ${item.unit} left (minimum ${item.minQty}).`, priority: "standard", category: "equipment", href: "/logistics", audience: "leaders" });
        },
        addAccommodation: (a) => {
          const u = guard("logistics.edit");
          if (!u) return;
          if (a.status === "confirmed" && !a.bookingRef) return get().toast("error", "A booking can only be marked confirmed with a booking reference.");
          set((s) => ({ accommodations: [...s.accommodations, { ...a, id: uid("ac") }] }));
          audit(u.id, "accommodation.add", a.name);
        },
        setAccommodationStatus: (id, status, bookingRef) => {
          const u = guard("logistics.edit");
          if (!u) return;
          const a = get().accommodations.find((x) => x.id === id);
          const ref = bookingRef ?? a?.bookingRef;
          if (status === "confirmed" && !ref) return get().toast("error", "Record the booking reference before marking it confirmed.");
          set((s) => ({ accommodations: s.accommodations.map((x) => (x.id === id ? { ...x, status, bookingRef: ref } : x)) }));
          audit(u.id, `accommodation.${status}`, a?.name ?? id);
        },

        setDocStatus: (id, status) => {
          const u = guard("documents.edit");
          if (!u) return;
          set((s) => ({ documents: s.documents.map((d) => (d.id === id ? { ...d, status } : d)) }));
          audit(u.id, `document.${status}`, id);
        },
        toggleBorderItem: (id) => {
          const u = guard("documents.edit");
          if (!u) return;
          set((s) => ({ border: s.border.map((b) => (b.id === id ? { ...b, done: !b.done, verifiedAt: !b.done ? Date.now() : undefined, verifiedBy: !b.done ? u.id : undefined } : b)) }));
          audit(u.id, "border.toggle", id);
        },

        // ---------------- Admin / settings ----------------
        updateConsent: (riderId, patch) => {
          const u = me();
          if (u?.riderId !== riderId) return get().toast("error", "Only the rider can change their own consent.");
          set((s) => ({
            riders: s.riders.map((r) =>
              r.id === riderId ? { ...r, consent: { ...r.consent, ...patch, history: [{ at: Date.now(), change: Object.entries(patch).map(([k, v]) => `${k} → ${v}`).join(", ") }, ...r.consent.history] } } : r,
            ),
          }));
          audit(u.id, "consent.update", Object.keys(patch).join(", "));
          get().toast("success", "Privacy preference saved.");
        },
        setRole: (userId, role) => {
          const u = guard("admin.manage");
          if (!u) return;
          set((s) => ({ users: s.users.map((x) => (x.id === userId ? { ...x, role } : x)) }));
          audit(u.id, "role.assign", `${userId} → ${role}`);
        },
        setFlag: (flag, v) => {
          const u = guard("admin.manage");
          if (!u) return;
          set((s) => ({ flags: { ...s.flags, [flag]: v } }));
          audit(u.id, "flag.set", `${flag}=${v}`);
        },
        updateSettings: (p) => {
          const u = me();
          if (!u || (u.role !== "leader" && u.role !== "super-admin")) return get().toast("error", "Only the leader or an admin can change expedition thresholds.");
          set((s) => ({ settings: { ...s.settings, ...p } }));
          audit(u.id, "settings.update", JSON.stringify(p));
        },
        markNoticesRead: () => {
          const u = me();
          if (!u) return;
          set((s) => ({ notices: s.notices.map((n) => (n.readBy.includes(u.id) ? n : { ...n, readBy: [...n.readBy, u.id] })) }));
        },
        resetDemo: () => {
          const sess = get().sessionUserId;
          set({ ...buildSeed(Date.now()), sessionUserId: sess, online: true, demoRemoved: false });
          get().toast("success", "Demonstration data restored.");
        },
        removeDemoData: () => {
          const u = guard("admin.manage");
          if (!u) return;
          set((s) => ({
            demoRemoved: true,
            live: {},
            dailyLogs: [],
            checkins: [],
            checkinRequests: [],
            incidents: [],
            achievements: [],
            messages: [],
            polls: [],
            announcements: [],
            expenses: [],
            payments: [],
            equipment: [],
            inventoryTx: [],
            accommodations: [],
            documents: [],
            notices: [],
            pois: [],
            sim: { ...s.sim, running: false },
            audit: [{ id: uid("au"), at: Date.now(), actorId: u.id, action: "demo.remove", target: "All demonstration records" }, ...s.audit],
          }));
          get().toast("info", "Demonstration records removed. Restore them from Admin → Demo data.");
        },
      };
    },
    {
      name: "beyond-miles-demo-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { toasts, ...rest } = s;
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== "function")) as Partial<State>;
      },
    },
  ),
);

export const useMe = () =>
  useStore((s) => s.users.find((u) => u.id === s.sessionUserId));
