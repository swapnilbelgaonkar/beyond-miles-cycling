// DEMONSTRATION DATA. Every record here is fictional sample data for exploring
// the portal. The route is an illustrative straight-line corridor between
// towns, NOT a verified, legal or safe cycling route. Remove before production.

import { cumulativeKm, pointAlong } from "../domain/geo";
import { computeShares, toMinor } from "../domain/finance";
import { newDistanceAwards } from "../domain/milestones";
import type * as T from "./types";

const DAY = 86_400_000;

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const WAYPOINTS: T.Waypoint[] = [
  { id: "wp0", name: "Pune", lat: 18.5204, lng: 73.8567, elevM: 560, region: "Maharashtra", country: "India", kind: "start" },
  { id: "wp1", name: "Ahmednagar", lat: 19.0948, lng: 74.748, elevM: 650, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp2", name: "Aurangabad", lat: 19.8762, lng: 75.3433, elevM: 568, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp3", name: "Jalna", lat: 19.841, lng: 75.8864, elevM: 500, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp4", name: "Akola", lat: 20.7002, lng: 77.0082, elevM: 290, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp5", name: "Amravati", lat: 20.9374, lng: 77.7796, elevM: 343, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp6", name: "Nagpur", lat: 21.1458, lng: 79.0882, elevM: 310, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp7", name: "Bhandara", lat: 21.1667, lng: 79.65, elevM: 245, region: "Maharashtra", country: "India", kind: "city" },
  { id: "wp8", name: "Durg", lat: 21.1904, lng: 81.2849, elevM: 300, region: "Chhattisgarh", country: "India", kind: "city" },
  { id: "wp9", name: "Raipur", lat: 21.2514, lng: 81.6296, elevM: 298, region: "Chhattisgarh", country: "India", kind: "city" },
  { id: "wp10", name: "Bilaspur", lat: 22.0797, lng: 82.1409, elevM: 264, region: "Chhattisgarh", country: "India", kind: "city" },
  { id: "wp11", name: "Ambikapur", lat: 23.1181, lng: 83.1956, elevM: 623, region: "Chhattisgarh", country: "India", kind: "city" },
  { id: "wp12", name: "Ranchi", lat: 23.3441, lng: 85.3096, elevM: 651, region: "Jharkhand", country: "India", kind: "city" },
  { id: "wp13", name: "Dhanbad", lat: 23.7957, lng: 86.4304, elevM: 222, region: "Jharkhand", country: "India", kind: "city" },
  { id: "wp14", name: "Durgapur", lat: 23.5204, lng: 87.3119, elevM: 65, region: "West Bengal", country: "India", kind: "city" },
  { id: "wp15", name: "Malda", lat: 25.0108, lng: 88.1411, elevM: 30, region: "West Bengal", country: "India", kind: "city" },
  { id: "wp16", name: "Siliguri", lat: 26.7271, lng: 88.3953, elevM: 122, region: "West Bengal", country: "India", kind: "city" },
  { id: "wp17", name: "Phuentsholing", lat: 26.8516, lng: 89.3884, elevM: 293, region: "Chukha", country: "Bhutan", kind: "border" },
  { id: "wp18", name: "Thimphu", lat: 27.4728, lng: 89.639, elevM: 2334, region: "Thimphu", country: "Bhutan", kind: "destination" },
];

export const RIDER_COLORS = ["#5B38F5", "#E639CF", "#1FA971", "#E08A00", "#2F7BEA", "#F16A91"];

const consent = (family: T.Consent["familyLocation"]): T.Consent => ({
  teamLocation: true,
  supportLocation: true,
  familyLocation: family,
  wellness: true,
  photos: true,
  ai: false,
  history: [],
});

export const RIDERS: T.Rider[] = [
  { id: "r1", name: "Rohan Deshpande", initials: "RD", color: RIDER_COLORS[0], city: "Pune", bike: "Trek 520", bikeType: "Touring", bloodGroup: "B+", emergencyContact: { name: "Meera Deshpande", relation: "Sister", phone: "+91 90000 00001" }, dailyTargetKm: 140, consent: consent("exact") },
  { id: "r2", name: "Priya Joshi", initials: "PJ", color: RIDER_COLORS[1], city: "Pune", bike: "Surly Disc Trucker", bikeType: "Touring", bloodGroup: "O+", emergencyContact: { name: "Anil Joshi", relation: "Father", phone: "+91 90000 00002" }, dailyTargetKm: 130, consent: consent("approximate") },
  { id: "r3", name: "Kabir Mehta", initials: "KM", color: RIDER_COLORS[2], city: "Mumbai", bike: "Giant ToughRoad", bikeType: "Gravel", emergencyContact: { name: "Nisha Mehta", relation: "Spouse", phone: "+91 90000 00003" }, dailyTargetKm: 140, consent: consent("exact") },
  { id: "r4", name: "Ananya Patil", initials: "AP", color: RIDER_COLORS[3], city: "Satara", bike: "Fuji Touring", bikeType: "Touring", bloodGroup: "A+", emergencyContact: { name: "Suresh Patil", relation: "Father", phone: "+91 90000 00004" }, dailyTargetKm: 125, consent: consent("delayed") },
  { id: "r5", name: "Vikram Rao", initials: "VR", color: RIDER_COLORS[4], city: "Pune", bike: "Cannondale Topstone", bikeType: "Gravel", emergencyContact: { name: "Lakshmi Rao", relation: "Mother", phone: "+91 90000 00005" }, dailyTargetKm: 140, consent: { ...consent("none"), ai: true } },
  { id: "r6", name: "Sneha Kulkarni", initials: "SK", color: RIDER_COLORS[5], city: "Nashik", bike: "Merida Silex", bikeType: "Gravel", bloodGroup: "AB+", emergencyContact: { name: "Rahul Kulkarni", relation: "Brother", phone: "+91 90000 00006" }, dailyTargetKm: 130, consent: consent("approximate") },
];

export const USERS: T.User[] = [
  { id: "u-admin", name: "Nikhil Sawant", email: "admin@demo.beyondmiles.app", role: "super-admin", demo: true },
  { id: "u-r1", name: "Rohan Deshpande", email: "rohan@demo.beyondmiles.app", role: "leader", riderId: "r1", demo: true },
  { id: "u-r2", name: "Priya Joshi", email: "priya@demo.beyondmiles.app", role: "cyclist", riderId: "r2", demo: true },
  { id: "u-r3", name: "Kabir Mehta", email: "kabir@demo.beyondmiles.app", role: "cyclist", riderId: "r3", demo: true },
  { id: "u-r4", name: "Ananya Patil", email: "ananya@demo.beyondmiles.app", role: "cyclist", riderId: "r4", demo: true },
  { id: "u-r5", name: "Vikram Rao", email: "vikram@demo.beyondmiles.app", role: "cyclist", riderId: "r5", demo: true },
  { id: "u-r6", name: "Sneha Kulkarni", email: "sneha@demo.beyondmiles.app", role: "cyclist", riderId: "r6", demo: true },
  { id: "u-support", name: "Imran Shaikh", email: "support@demo.beyondmiles.app", role: "support", demo: true },
  { id: "u-family", name: "Meera Deshpande", email: "family@demo.beyondmiles.app", role: "family", followsRiderIds: ["r1", "r2", "r3", "r4", "r5", "r6"], demo: true },
];

/** Day plan template: [fromWp, toWp] or "rest" at a waypoint. */
const DAY_LEGS: ([number, number] | ["rest", number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], ["rest", 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12],
  [12, 13], [13, 14], [14, 15], [15, 16], ["rest", 16], [16, 17], [17, 18],
];

export const CURRENT_DAY = 6;

const isoDate = (ms: number) => new Date(ms + 330 * 60_000).toISOString().slice(0, 10);

export interface Seed {
  expedition: T.Expedition;
  users: T.User[];
  riders: T.Rider[];
  live: Record<string, T.LiveStatus>;
  routes: T.RouteVersion[];
  pois: T.Poi[];
  days: T.DayPlan[];
  dailyLogs: T.DailyLog[];
  checkins: T.Checkin[];
  checkinRequests: T.CheckinRequest[];
  incidents: T.Incident[];
  achievements: T.Achievement[];
  channels: T.Channel[];
  messages: T.Message[];
  polls: T.Poll[];
  announcements: T.Announcement[];
  expenses: T.Expense[];
  payments: T.Payment[];
  equipment: T.EquipmentItem[];
  inventoryTx: T.InventoryTx[];
  accommodations: T.Accommodation[];
  documents: T.TravelDoc[];
  border: T.BorderItem[];
  audit: T.AuditEntry[];
  notices: T.Notice[];
  settings: T.Settings;
  flags: T.FeatureFlags;
  sim: T.SimState;
  syncQueue: T.SyncOp[];
}

export function buildSeed(now: number): Seed {
  const rand = rng(20270101);
  const cum = cumulativeKm(WAYPOINTS);
  const startMs = now - (CURRENT_DAY - 1) * DAY;

  const days: T.DayPlan[] = DAY_LEGS.map((leg, i) => {
    const day = i + 1;
    const rest = leg[0] === "rest";
    const from = rest ? (leg[1] as number) : (leg[0] as number);
    const to = leg[1] as number;
    const km = rest ? 0 : Math.round(cum[to] - cum[from]);
    const gain = rest ? 0 : Math.max(120, Math.round(km * 4 + Math.max(0, WAYPOINTS[to].elevM - WAYPOINTS[from].elevM)));
    const zone = WAYPOINTS[from].country === "Bhutan" ? "Asia/Thimphu" : "Asia/Kolkata";
    const hours = km / 18;
    const arrH = 6 + Math.ceil(hours + 1.5);
    const status: T.PlanStatus = day < CURRENT_DAY ? "completed" : day <= CURRENT_DAY + 2 ? "published" : day === 11 ? "revised" : "draft";
    const activities: T.Activity[] = rest
      ? [
          { id: `d${day}a1`, time: "07:30", type: "breakfast", title: "Late breakfast" },
          { id: `d${day}a2`, time: "10:00", type: "maintenance", title: "Full bicycle service" },
          { id: `d${day}a3`, time: "16:00", type: "recovery", title: "Stretching & recovery session" },
          { id: `d${day}a4`, time: "19:30", type: "meeting", title: "Evening team meeting: next leg brief" },
        ]
      : [
          { id: `d${day}a1`, time: "05:00", type: "wake", title: "Wake-up" },
          { id: `d${day}a2`, time: "05:30", type: "breakfast", title: "Breakfast" },
          { id: `d${day}a3`, time: "05:50", type: "inspection", title: "Bicycle inspection & pre-ride checklist" },
          { id: `d${day}a4`, time: "06:00", type: "ride-start", title: `Depart ${WAYPOINTS[from].name}` },
          { id: `d${day}a5`, time: "08:00", type: "water", title: "Water break & regroup" },
          { id: `d${day}a6`, time: "10:30", type: "food", title: "Food stop" },
          { id: `d${day}a7`, time: "13:00", type: "lunch", title: "Lunch" },
          { id: `d${day}a8`, time: `${String(arrH).padStart(2, "0")}:00`, type: "arrival", title: `Arrive ${WAYPOINTS[to].name}` },
          { id: `d${day}a9`, time: "19:00", type: "dinner", title: "Dinner" },
          { id: `d${day}a10`, time: "20:00", type: "meeting", title: "Evening check-in & next-day brief" },
        ];
    if (day < CURRENT_DAY) activities.forEach((a) => (a.done = true));
    return {
      id: `day${day}`,
      day,
      date: isoDate(startMs + i * DAY),
      zone,
      title: rest ? `Rest day in ${WAYPOINTS[from].name}` : `${WAYPOINTS[from].name} → ${WAYPOINTS[to].name}`,
      fromWp: from,
      toWp: to,
      plannedKm: km,
      plannedGainM: gain,
      departure: rest ? "—" : "06:00",
      arrival: rest ? "—" : `${String(arrH).padStart(2, "0")}:00`,
      restDay: rest,
      status,
      notes: day === 11 ? "Revised after road-works report near Bilaspur (unverified). Leader to confirm." : "",
      activities,
      suggestions:
        day === CURRENT_DAY + 1
          ? [{ id: "sg1", by: "r3", text: "Visit Deekshabhoomi in the morning before the bike service.", at: now - 3 * 3_600_000, votes: ["r2", "r6"], status: "open" }]
          : [],
    };
  });

  // Historical daily logs (days before today) with plausible variation.
  const dailyLogs: T.DailyLog[] = [];
  for (const r of RIDERS) {
    for (const d of days.filter((x) => x.day < CURRENT_DAY && !x.restDay)) {
      const km = Math.round((d.plannedKm + (rand() - 0.3) * 6) * 10) / 10;
      const avg = Math.round((17 + rand() * 5) * 10) / 10;
      const moving = Math.round((km / avg) * 60);
      dailyLogs.push({ riderId: r.id, day: d.day, km, movingMin: moving, restMin: Math.round(60 + rand() * 70), gainM: Math.round(d.plannedGainM * (0.9 + rand() * 0.2)), avgKmh: avg });
    }
  }

  const todayStart = cum[5];
  const todayProgress = [62, 60, 64, 58, 61, 59];
  const live: Record<string, T.LiveStatus> = {};
  RIDERS.forEach((r, i) => {
    const prog = todayStart + todayProgress[i];
    const p = pointAlong(WAYPOINTS, prog);
    const past = dailyLogs.filter((l) => l.riderId === r.id).reduce((s, l) => s + l.km, 0);
    live[r.id] = {
      riderId: r.id,
      lat: p.lat,
      lng: p.lng,
      accuracyM: 8 + Math.round(rand() * 10),
      speedKmh: 18 + Math.round(rand() * 5),
      battery: 55 + Math.round(rand() * 35),
      updatedAt: now - Math.round(rand() * 40_000),
      status: "riding",
      progressKm: prog,
      offRouteKm: 0.05,
      todayKm: todayProgress[i] + Math.round(rand() * 20) / 10,
      totalKm: Math.round((past + todayProgress[i]) * 10) / 10,
      movingMin: Math.round((todayProgress[i] / 19) * 60),
      restMin: 25 + Math.round(rand() * 20),
    };
  });

  const achievements: T.Achievement[] = [];
  RIDERS.forEach((r) => {
    let acc = 0;
    const logs = dailyLogs.filter((l) => l.riderId === r.id);
    for (const l of logs) {
      acc += l.km;
      const existing = new Set(achievements.map((a) => a.key));
      const at = startMs + (l.day - 1) * DAY + 14 * 3_600_000;
      achievements.push(...newDistanceAwards("exp-pune-bhutan", r.id, acc, existing, at));
    }
  });

  const routes: T.RouteVersion[] = [
    { id: "rv1", version: 1, createdBy: "u-r1", createdAt: startMs - 40 * DAY, change: "Initial draft corridor via Nagpur and Raipur.", status: "superseded", waypoints: WAYPOINTS.filter((w) => w.id !== "wp7"), acknowledgedBy: RIDERS.map((r) => r.id), approvedBy: "u-r1", publishedAt: startMs - 35 * DAY },
    { id: "rv2", version: 2, createdBy: "u-r1", createdAt: startMs - 20 * DAY, change: "Added Bhandara stop to shorten day 8; avoids expressway approach into Nagpur.", status: "published", waypoints: WAYPOINTS, acknowledgedBy: RIDERS.map((r) => r.id), approvedBy: "u-r1", publishedAt: startMs - 18 * DAY },
  ];

  const poiDefs: [string, T.PoiCategory, number, string, T.Verification, string?][] = [
    ["Highway dhaba (water refill)", "water", cum[5] + 35, "Filtered water available; ask staff.", "unverified-report"],
    ["Talegaon rest area", "rest", cum[5] + 72, "Shaded area with tea stall.", "provider-estimate"],
    ["Karanja district hospital", "hospital", cum[5] + 90, "24h emergency department.", "verified", "+91 70000 10001"],
    ["Cycle repair shop", "repair", cum[5] + 105, "Basic tubes and tyres; touring parts limited.", "unverified-report"],
    ["Regroup: fuel station", "regroup", cum[5] + 80, "Agreed regrouping point for day 6.", "verified"],
    ["Road works, single lane", "hazard", cum[5] + 118, "Reported by Kabir on scouting drive. Ride single file.", "unverified-report"],
    ["Nagpur pharmacy", "pharmacy", cum[6] - 3, "Open 08:00–23:00 (verified by phone).", "verified", "+91 70000 10002"],
    ["Jaigaon–Phuentsholing border gate", "border", cum[17] - 1, "Entry formalities. Check current requirements before departure.", "verified"],
    ["Chukha police post", "police", cum[17] + 30, "Police post on the highway.", "provider-estimate"],
    ["Siliguri ATM cluster", "atm", cum[16] + 1, "Multiple ATMs near the market.", "provider-estimate"],
  ];
  const pois: T.Poi[] = poiDefs.map(([name, category, km, description, verification, contact], i) => {
    const p = pointAlong(WAYPOINTS, km);
    return { id: `poi${i + 1}`, name, category, lat: p.lat, lng: p.lng, routeKm: Math.round(km), description, contact, source: verification === "verified" ? "Leader verified" : verification === "provider-estimate" ? "Map provider" : "Rider report", verification, updatedAt: now - (i + 1) * 5 * 3_600_000 };
  });

  const channels: T.Channel[] = [
    { id: "ch-ann", name: "Official Announcements", description: "Leader announcements only", official: true },
    { id: "ch-gen", name: "General Discussion", description: "Anything expedition related" },
    { id: "ch-route", name: "Route Planning", description: "Routes, roads and alternatives" },
    { id: "ch-itin", name: "Daily Itinerary", description: "Day plans and timings" },
    { id: "ch-food", name: "Food and Hydration", description: "Meals, water, stops" },
    { id: "ch-acc", name: "Accommodation", description: "Stays and bookings" },
    { id: "ch-safety", name: "Health and Safety", description: "Safety notes and incidents" },
    { id: "ch-tech", name: "Bicycle and Technical", description: "Repairs and gear" },
    { id: "ch-exp", name: "Expenses and Logistics", description: "Money and logistics" },
    { id: "ch-mem", name: "Expedition Memories", description: "Photos and stories" },
  ];

  const m = (id: string, ch: string, author: string, text: string, minsAgo: number, extra: Partial<T.Message> = {}): T.Message => ({
    id, opId: `op-${id}`, channelId: ch, authorId: author, text, at: now - minsAgo * 60_000, reactions: {}, sync: "synced", ...extra,
  });
  const messages: T.Message[] = [
    m("m1", "ch-gen", "u-r1", "Morning all. Day 6: Amravati → Nagpur. Regroup at the fuel station around km 80.", 240, { pinned: true, link: { kind: "day", id: "day6", label: "Day 6 plan" } }),
    m("m2", "ch-gen", "u-r3", "Tyres pumped, ready. Headwind forecast after 11:00.", 232, { reactions: { "👍": ["u-r1", "u-r2"] } }),
    m("m3", "ch-gen", "u-r6", "Carrying the shared first-aid kit today.", 225),
    m("m4", "ch-route", "u-r3", "Scouting note: road works near km 118 into Nagpur, single lane. Unverified for now.", 180, { link: { kind: "waypoint", id: "wp6", label: "Approach to Nagpur" } }),
    m("m5", "ch-route", "u-r1", "Thanks. Marked as an unverified hazard. Ride single file there.", 175),
    m("m6", "ch-food", "u-r2", "Bananas and chikki restocked at the last stop.", 90),
    m("m7", "ch-tech", "u-r5", "Rear brake pads at ~40%. Will swap on the rest day in Nagpur.", 60),
    m("m8", "ch-exp", "u-r4", "Added the Amravati guesthouse bill. Equal split across all six.", 30),
    m("m9", "ch-acc", "u-r1", "Nagpur stay confirmed for two nights (days 6–7). Bike storage in the courtyard.", 400),
    m("m10", "ch-mem", "u-r2", "Sunrise over the Wardha river this morning 🌄", 200),
  ];

  const polls: T.Poll[] = [
    { id: "p1", channelId: "ch-itin", question: "Rest day in Nagpur: morning activity?", options: [{ id: "o1", label: "Deekshabhoomi visit" }, { id: "o2", label: "Sleep in" }, { id: "o3", label: "Bike service first" }], votes: { "u-r2": "o1", "u-r3": "o1", "u-r5": "o3", "u-r6": "o2" }, createdBy: "u-r3", createdAt: now - 5 * 3_600_000, closed: false },
  ];

  const announcements: T.Announcement[] = [
    { id: "an1", title: "Route v2 published", body: "Bhandara added as an overnight stop (day 8). Please acknowledge in the Route screen.", by: "u-r1", at: startMs - 18 * DAY, acknowledgedBy: RIDERS.map((r) => `u-${r.id}`), priority: "important" },
    { id: "an2", title: "Day 6 regroup point", body: "Fuel station at route km ~" + Math.round(cum[5] + 80) + ". Wait for everyone before continuing.", by: "u-r1", at: now - 4 * 3_600_000, acknowledgedBy: ["u-r1", "u-r2", "u-r3", "u-r6"], priority: "standard" },
  ];

  const memberIds = RIDERS.map((r) => r.id);
  const exp = (id: string, dayOffset: number, title: string, cat: T.ExpenseCategory, amount: string, payer: string, method: T.Expense["method"] = "equal", currency: T.Expense["currency"] = "INR", participants = memberIds, values: Record<string, number> = {}, pm: T.Expense["paymentMethod"] = "upi"): T.Expense => {
    const amountMinor = toMinor(amount);
    const shares = computeShares({ method, totalMinor: amountMinor, payerId: payer, participants, values });
    return { id, opId: `op-${id}`, date: isoDate(startMs + dayOffset * DAY), title, category: cat, amountMinor, currency, rate: "1.0000", rateSource: currency === "INR" ? "Reporting currency" : "Fixed 1:1 peg (verify)", reportingMinor: amountMinor, payerId: payer, method, participants, values, shares, paymentMethod: pm, status: "approved", createdBy: `u-${payer}`, createdAt: startMs + dayOffset * DAY, sync: "synced" };
  };
  const expenses: T.Expense[] = [
    exp("e1", 0, "Ahmednagar lodge (3 rooms)", "accommodation", "5400", "r1"),
    exp("e2", 0, "Dinner, Ahmednagar", "food", "2160", "r2", "equal", "INR", memberIds, {}, "cash"),
    exp("e3", 1, "Aurangabad hotel", "accommodation", "6300", "r3", "equal", "INR", memberIds, {}, "card"),
    exp("e4", 1, "Tube & tyre levers", "repairs", "680", "r5", "personal"),
    exp("e5", 2, "Electrolyte sachets (team)", "hydration", "1200", "r6"),
    exp("e6", 3, "Akola guesthouse", "accommodation", "4800", "r4"),
    exp("e7", 3, "Lunch dhaba", "food", "1440", "r1", "custom", "INR", memberIds, { r1: 24000, r2: 24000, r3: 24000, r4: 24000, r5: 24000, r6: 24000 }),
    exp("e8", 4, "Amravati guesthouse", "accommodation", "5100", "r4"),
    exp("e9", 4, "Support vehicle fuel", "transport", "3500", "r1", "percentage", "INR", memberIds, { r1: 1667, r2: 1667, r3: 1667, r4: 1667, r5: 1666, r6: 1666 }, "upi"),
    exp("e10", 5, "Bananas & chikki", "food", "420", "r2", "equal", "INR", memberIds, {}, "cash"),
  ];
  expenses[9].status = "submitted";

  const payments: T.Payment[] = [{ id: "pay1", fromId: "r2", toId: "r1", amountMinor: toMinor("900"), method: "upi", at: now - 2 * DAY, note: "Ahmednagar lodge share", verified: false }];

  const equipment: T.EquipmentItem[] = [
    { id: "eq1", name: "Spare inner tubes 700c", category: "spares", qty: 7, unit: "pcs", minQty: 6, ownerId: "shared", condition: "good" },
    { id: "eq2", name: "Brake pads (disc)", category: "spares", qty: 2, unit: "pairs", minQty: 3, ownerId: "shared", condition: "good" },
    { id: "eq3", name: "Chain lube", category: "tools", qty: 1, unit: "bottle", minQty: 1, ownerId: "shared", condition: "good" },
    { id: "eq4", name: "Multi-tool", category: "tools", qty: 3, unit: "pcs", minQty: 2, ownerId: "shared", condition: "good" },
    { id: "eq5", name: "Track pump", category: "tools", qty: 1, unit: "pc", minQty: 1, ownerId: "shared", condition: "worn" },
    { id: "eq6", name: "First-aid kit", category: "first-aid", qty: 2, unit: "kits", minQty: 2, ownerId: "shared", condition: "good" },
    { id: "eq7", name: "ORS / electrolyte sachets", category: "nutrition", qty: 18, unit: "sachets", minQty: 24, ownerId: "shared", condition: "good" },
    { id: "eq8", name: "Power banks 20,000 mAh", category: "charging", qty: 6, unit: "pcs", minQty: 6, ownerId: "shared", condition: "good" },
    { id: "eq9", name: "Rear lights", category: "safety", qty: 6, unit: "pcs", minQty: 6, ownerId: "shared", condition: "good" },
    { id: "eq10", name: "Rain jackets", category: "clothing", qty: 6, unit: "pcs", minQty: 6, ownerId: "shared", condition: "good" },
    { id: "eq11", name: "Spare tyres 700x38", category: "spares", qty: 1, unit: "pc", minQty: 2, ownerId: "shared", condition: "good" },
    { id: "eq12", name: "Water bottles 750 ml", category: "water", qty: 14, unit: "pcs", minQty: 12, ownerId: "shared", condition: "good" },
  ];
  const inventoryTx: T.InventoryTx[] = [
    { id: "tx1", itemId: "eq1", kind: "consume", qty: 2, by: "u-r5", at: now - 3 * DAY, note: "Punctures on day 2" },
    { id: "tx2", itemId: "eq7", kind: "consume", qty: 12, by: "u-r6", at: now - DAY, note: "Hot day" },
    { id: "tx3", itemId: "eq11", kind: "consume", qty: 1, by: "u-r3", at: now - 2 * DAY, note: "Sidewall cut" },
  ];

  const acc = (id: string, name: string, type: T.Accommodation["type"], town: string, dayIdx: number, nights: number, total: string, adv: string, status: T.Accommodation["status"], ref?: string): T.Accommodation => ({
    id, name, type, town, contact: "Front desk", phone: "+91 70000 2" + id.slice(-4).padStart(4, "0"), checkIn: isoDate(startMs + dayIdx * DAY), checkOut: isoDate(startMs + (dayIdx + nights) * DAY), rooms: 3, guests: 6, totalMinor: toMinor(total), advanceMinor: toMinor(adv), status, bikeStorage: true, charging: true, food: type !== "camp", bookingRef: ref,
  });
  const accommodations: T.Accommodation[] = [
    acc("ac1", "Sai Residency", "hotel", "Ahmednagar", 0, 1, "5400", "5400", "completed", "SR-2231"),
    acc("ac2", "Hotel Panchavati", "hotel", "Aurangabad", 1, 1, "6300", "6300", "completed", "HP-889"),
    acc("ac3", "Green Leaf Guesthouse", "guesthouse", "Amravati", 4, 1, "5100", "5100", "completed", "GL-102"),
    acc("ac4", "Orange City Stay", "hotel", "Nagpur", 5, 2, "11800", "4000", "confirmed", "OCS-55871"),
    acc("ac5", "Wainganga Lodge", "guesthouse", "Bhandara", 7, 1, "4200", "0", "shortlisted"),
    acc("ac6", "Durg Cyclists' Homestay", "homestay", "Durg", 8, 1, "3600", "0", "proposed"),
    acc("ac7", "Hill Cart Inn", "hotel", "Siliguri", 16, 2, "9800", "2000", "confirmed", "HCI-4410"),
    acc("ac8", "Druk Guesthouse", "guesthouse", "Thimphu", 19, 2, "14000", "0", "shortlisted"),
  ];
  days.forEach((d) => {
    const a = accommodations.find((x) => x.town === WAYPOINTS[d.toWp].name);
    if (a) d.accommodationId = a.id;
  });

  const documents: T.TravelDoc[] = RIDERS.flatMap((r, i) => [
    { id: `doc-${r.id}-id`, ownerId: r.id, type: i === 4 ? "voter-id" : "passport", label: i === 4 ? "Voter ID" : "Passport", reference: `XXXX${1200 + i}`, issuer: "Government of India", expiry: i === 4 ? undefined : `20${30 + i}-06-30`, status: i === 3 ? "pending" : "verified", access: "leader" } as T.TravelDoc,
    { id: `doc-${r.id}-ins`, ownerId: r.id, type: "insurance", label: "Travel insurance", reference: `POL-XXXX${40 + i}`, issuer: "Demo Insurer", expiry: isoDate(startMs + 40 * DAY), status: i === 5 ? "missing" : "verified", access: "leader" } as T.TravelDoc,
  ]);

  const border: T.BorderItem[] = [
    { id: "b1", label: "Identity document verification", detail: "Each rider's eligible identity document checked against current entry rules.", done: true, verifiedAt: now - 10 * DAY, verifiedBy: "u-r1", officialLink: "https://www.bhutan.travel" },
    { id: "b2", label: "Entry permit requirements", detail: "Record the requirement verified for this team. Do not assume exemptions.", done: false, officialLink: "https://www.immi.gov.bt" },
    { id: "b3", label: "Immigration registration", detail: "Where applicable, at the point of entry.", done: false },
    { id: "b4", label: "Cycling access confirmation", detail: "Confirm that cycling on the planned Bhutan roads is permitted.", done: false },
    { id: "b5", label: "Guide requirement (if applicable)", detail: "Record the verified requirement and the guide's details.", done: false },
    { id: "b6", label: "Tourism / sustainable development fee", detail: "Record the current verified fee, if any, for this team.", done: false },
    { id: "b7", label: "Route permits", detail: "Any route permits beyond Thimphu.", done: false },
    { id: "b8", label: "Travel insurance valid in Bhutan", detail: "5 of 6 riders verified.", done: false },
    { id: "b9", label: "SIM / roaming arrangements", detail: "Roaming or local SIM plan per rider.", done: true, verifiedAt: now - 6 * DAY, verifiedBy: "u-r1" },
    { id: "b10", label: "Currency (BTN) arrangements", detail: "BTN cash plan for the Bhutan leg.", done: false },
    { id: "b11", label: "Timezone change (UTC+5:30 → UTC+6:00)", detail: "Schedules in Bhutan are shown in Bhutan time.", done: true, verifiedAt: now - 6 * DAY, verifiedBy: "u-r1" },
  ];

  const dueEarlier = now - 35 * 60_000;
  const checkinRequests: T.CheckinRequest[] = [
    { id: "cr1", type: "departure", createdBy: "u-r1", createdAt: now - 6 * 3_600_000, dueAt: now - 5.5 * 3_600_000, riderIds: memberIds },
    { id: "cr2", type: "scheduled", createdBy: "u-r1", createdAt: dueEarlier - 30 * 60_000, dueAt: dueEarlier, riderIds: memberIds },
  ];
  const checkins: T.Checkin[] = [
    ...memberIds.map((r, i) => ({ id: `ck-dep-${r}`, riderId: r, requestId: "cr1", type: "departure" as const, response: "safe" as const, at: now - 5.6 * 3_600_000 + i * 60_000, lat: WAYPOINTS[5].lat, lng: WAYPOINTS[5].lng, accuracyM: 12, sync: "synced" as const })),
    ...["r1", "r2", "r3", "r6"].map((r, i) => ({ id: `ck-sch-${r}`, riderId: r, requestId: "cr2", type: "scheduled" as const, response: (i === 2 ? "break" : "safe") as T.CheckinResponse, at: dueEarlier + i * 90_000, accuracyM: 10, sync: "synced" as const })),
  ];

  const incidents: T.Incident[] = [
    { id: "inc1", riderId: "r5", type: "breakdown", status: "resolved", demo: true, createdAt: now - 3 * DAY, lat: 19.9, lng: 75.6, accuracyM: 14, locationAt: now - 3 * DAY, battery: 62, message: "Rear puncture, no spare tube left.", acknowledgements: [{ by: "u-r1", at: now - 3 * DAY + 120_000 }], updates: [
      { at: now - 3 * DAY, by: "u-r5", status: "created", note: "SOS created on device" },
      { at: now - 3 * DAY + 20_000, by: "system", status: "sent-to-server", note: "Received by server" },
      { at: now - 3 * DAY + 120_000, by: "u-r1", status: "acknowledged", note: "Leader acknowledged; Kabir turning back with a spare." },
      { at: now - 3 * DAY + 1_800_000, by: "u-r1", status: "resolved", note: "Tube replaced. Riding again." },
    ] },
  ];

  const notices: T.Notice[] = [
    { id: "n1", at: now - 30 * 60_000, title: "Scheduled check-in overdue", body: "2 riders have not responded to the 30-minute check-in.", priority: "important", category: "checkin", href: "/safety", readBy: [], audience: "leaders" },
    { id: "n2", at: now - 2 * 3_600_000, title: "Ananya earned Endurance", body: "500 km milestone reached.", priority: "info", category: "milestone", href: "/milestones", readBy: [], audience: "all" },
    { id: "n3", at: now - 4 * 3_600_000, title: "Weather: headwind after 11:00", body: "Provider forecast (not a guarantee).", priority: "standard", category: "weather", href: "/route", readBy: [], audience: "all" },
    { id: "n4", at: now - 5 * 3_600_000, title: "Low stock: brake pads", body: "2 pairs left, minimum is 3.", priority: "standard", category: "equipment", href: "/logistics", readBy: [], audience: "leaders" },
  ];

  const audit: T.AuditEntry[] = [
    { id: "au1", at: startMs - 18 * DAY, actorId: "u-r1", action: "route.publish", target: "Route v2" },
    { id: "au2", at: startMs - 30 * DAY, actorId: "u-admin", action: "expedition.create", target: "Pune to Bhutan" },
    { id: "au3", at: startMs - 29 * DAY, actorId: "u-admin", action: "role.assign", target: "Rohan Deshpande → Expedition Leader" },
  ];

  return {
    expedition: {
      id: "exp-pune-bhutan",
      name: "Pune to Bhutan Cycling Expedition",
      tagline: "Six Cyclists. Two Nations. One Journey.",
      description: "A six-rider cycling expedition from Pune, Maharashtra to Thimphu, Bhutan. (Demonstration expedition.)",
      status: "active",
      start: isoDate(startMs),
      end: isoDate(startMs + (days.length - 1) * DAY),
      leaderId: "r1",
      riderIds: memberIds,
      currentDay: CURRENT_DAY,
      budgetMinor: toMinor("420000"),
      budgetByCategory: { accommodation: toMinor("160000"), food: toMinor("90000"), transport: toMinor("60000"), repairs: toMinor("25000"), hydration: toMinor("15000"), permits: toMinor("30000"), misc: toMinor("40000") },
      countries: ["India", "Bhutan"],
      demo: true,
    },
    users: USERS,
    riders: RIDERS,
    live,
    routes,
    pois,
    days,
    dailyLogs,
    checkins,
    checkinRequests,
    incidents,
    achievements,
    channels,
    messages,
    polls,
    announcements,
    expenses,
    payments,
    equipment,
    inventoryTx,
    accommodations,
    documents,
    border,
    audit,
    notices,
    settings: { teamRule: "all-riders", maxGapKm: 8, maxOffRouteKm: 1.5, graceMin: 10, supportAfterMin: 25, lowBatteryPct: 20, zone: "Asia/Kolkata", units: "metric" },
    flags: { aiAssistant: false, wearables: false, smsFallback: false, satelliteMaps: false, familyPortal: true, sponsorModule: false },
    sim: { running: true, multiplier: 30 },
    syncQueue: [],
  };
}
