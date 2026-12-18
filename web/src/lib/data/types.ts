import type { Role, LocationShare } from "../domain/rbac";
import type { Currency, SplitMethod } from "../domain/finance";
import type { SosStatus } from "../domain/safety";
import type { ZoneId } from "../domain/time";
import type { Achievement, TeamCompletionRule } from "../domain/milestones";

export type ID = string;

export interface User {
  id: ID;
  name: string;
  email: string;
  role: Role;
  riderId?: ID; // set for cyclists and the leader
  followsRiderIds?: ID[]; // family viewers
  demo: true;
}

export interface Consent {
  teamLocation: boolean;
  supportLocation: boolean;
  familyLocation: LocationShare;
  wellness: boolean;
  photos: boolean;
  ai: boolean;
  history: { at: number; change: string }[];
}

export interface Rider {
  id: ID;
  name: string;
  initials: string;
  color: string;
  city: string;
  bike: string;
  bikeType: string;
  bloodGroup?: string;
  emergencyContact: { name: string; relation: string; phone: string };
  dailyTargetKm: number;
  consent: Consent;
}

export type RiderStatus =
  | "ready"
  | "riding"
  | "resting"
  | "paused"
  | "arrived"
  | "offline"
  | "location-disabled"
  | "gps-unavailable"
  | "checkin-overdue"
  | "assistance"
  | "sos";

export interface LiveStatus {
  riderId: ID;
  lat: number;
  lng: number;
  accuracyM: number;
  speedKmh: number;
  battery: number;
  updatedAt: number | null;
  status: RiderStatus;
  progressKm: number; // along planned route
  offRouteKm: number;
  todayKm: number; // validated cycling distance today
  totalKm: number; // validated cycling distance for the expedition
  movingMin: number;
  restMin: number;
}

export interface Waypoint {
  id: ID;
  name: string;
  lat: number;
  lng: number;
  elevM: number;
  region: string;
  country: "India" | "Bhutan";
  kind: "city" | "border" | "destination" | "start";
}

export type RouteStatus = "draft" | "pending-approval" | "approved" | "published" | "superseded" | "rejected";

export interface RouteVersion {
  id: ID;
  version: number;
  createdBy: ID;
  createdAt: number;
  change: string;
  status: RouteStatus;
  waypoints: Waypoint[];
  acknowledgedBy: ID[];
  approvedBy?: ID;
  publishedAt?: number;
}

export type PoiCategory =
  | "water" | "restaurant" | "grocery" | "accommodation" | "hospital" | "pharmacy" | "police" | "repair"
  | "charging" | "atm" | "attraction" | "rest" | "border" | "regroup" | "shelter" | "hazard";

export type Verification = "verified" | "provider-estimate" | "unverified-report";

export interface Poi {
  id: ID;
  name: string;
  category: PoiCategory;
  lat: number;
  lng: number;
  routeKm: number;
  description: string;
  contact?: string;
  source: string;
  verification: Verification;
  updatedAt: number;
}

export type ActivityType =
  | "wake" | "breakfast" | "briefing" | "inspection" | "ride-start" | "water" | "food" | "milestone" | "lunch"
  | "regroup" | "arrival" | "recovery" | "maintenance" | "dinner" | "meeting" | "rest";

export interface Activity {
  id: ID;
  time: string; // HH:mm local
  type: ActivityType;
  title: string;
  done?: boolean;
}

export type PlanStatus = "draft" | "approved" | "published" | "revised" | "completed";

export interface DayPlan {
  id: ID;
  day: number;
  date: string; // YYYY-MM-DD local
  zone: ZoneId;
  title: string;
  fromWp: number;
  toWp: number;
  plannedKm: number;
  plannedGainM: number;
  departure: string;
  arrival: string;
  restDay: boolean;
  status: PlanStatus;
  accommodationId?: ID;
  notes: string;
  activities: Activity[];
  suggestions: { id: ID; by: ID; text: string; at: number; votes: ID[]; status: "open" | "accepted" | "rejected" }[];
}

export type CheckinType = "morning" | "departure" | "scheduled" | "milestone" | "food" | "regroup" | "arrival" | "evening";
export type CheckinResponse = "safe" | "break" | "assistance" | "bike-issue" | "unwell" | "arrived" | "custom";

export interface Checkin {
  id: ID;
  riderId: ID;
  requestId?: ID;
  type: CheckinType;
  response: CheckinResponse;
  message?: string;
  at: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  sync: "synced" | "pending";
}

export interface CheckinRequest {
  id: ID;
  type: CheckinType;
  createdBy: ID;
  createdAt: number;
  dueAt: number;
  riderIds: ID[];
}

export type IncidentType = "accident" | "medical" | "breakdown" | "lost" | "security" | "weather" | "stranded" | "other";

export interface Incident {
  id: ID;
  riderId: ID;
  type: IncidentType;
  status: SosStatus;
  demo: boolean;
  createdAt: number;
  lat?: number;
  lng?: number;
  accuracyM?: number;
  locationAt?: number;
  battery?: number;
  message?: string;
  acknowledgements: { by: ID; at: number }[];
  updates: { at: number; by: ID; status: SosStatus; note: string }[];
}

export interface Channel {
  id: ID;
  name: string;
  description: string;
  official?: boolean;
}

export interface Message {
  id: ID;
  opId: ID;
  channelId: ID;
  authorId: ID;
  text: string;
  at: number;
  pinned?: boolean;
  replyTo?: ID;
  reactions: Record<string, ID[]>;
  sync: "synced" | "pending";
  link?: { kind: "day" | "waypoint" | "incident"; id: ID; label: string };
}

export interface Poll {
  id: ID;
  channelId: ID;
  question: string;
  options: { id: ID; label: string }[];
  votes: Record<ID, ID>;
  createdBy: ID;
  createdAt: number;
  closed: boolean;
  announcementId?: ID;
}

export interface Announcement {
  id: ID;
  title: string;
  body: string;
  by: ID;
  at: number;
  acknowledgedBy: ID[];
  priority: "standard" | "important";
}

export type ExpenseCategory =
  | "accommodation" | "food" | "hydration" | "repairs" | "equipment" | "medical" | "transport" | "permits"
  | "insurance" | "communication" | "misc";

export interface Expense {
  id: ID;
  opId: ID;
  date: string;
  title: string;
  category: ExpenseCategory;
  amountMinor: number;
  currency: Currency;
  rate: string; // to INR
  rateSource: string;
  reportingMinor: number; // INR minor units
  payerId: ID;
  method: SplitMethod;
  participants: ID[];
  values: Record<ID, number>;
  shares: Record<ID, number>; // INR minor units
  paymentMethod: "cash" | "upi" | "bank" | "card" | "other";
  status: "submitted" | "approved" | "rejected";
  createdBy: ID;
  createdAt: number;
  note?: string;
  sync: "synced" | "pending";
}

export interface Payment {
  id: ID;
  fromId: ID;
  toId: ID;
  amountMinor: number;
  method: Expense["paymentMethod"];
  at: number;
  note?: string;
  /** Manually recorded; never marked as a verified bank transaction. */
  verified: false;
}

export type EquipmentCategory =
  | "safety" | "spares" | "tools" | "clothing" | "electronics" | "charging" | "first-aid" | "water" | "nutrition"
  | "documents" | "camping";

export interface EquipmentItem {
  id: ID;
  name: string;
  category: EquipmentCategory;
  qty: number;
  unit: string;
  minQty: number;
  ownerId: ID | "shared";
  condition: "good" | "worn" | "damaged";
  notes?: string;
}

export interface InventoryTx {
  id: ID;
  itemId: ID;
  kind: "add" | "consume" | "issue" | "return" | "damage";
  qty: number;
  by: ID;
  at: number;
  note?: string;
}

export interface Accommodation {
  id: ID;
  name: string;
  type: "hotel" | "guesthouse" | "homestay" | "dharamshala" | "camp";
  town: string;
  contact: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
  totalMinor: number;
  advanceMinor: number;
  status: "proposed" | "shortlisted" | "confirmed" | "checked-in" | "completed" | "cancelled";
  bikeStorage: boolean;
  charging: boolean;
  food: boolean;
  bookingRef?: string;
  notes?: string;
}

export interface TravelDoc {
  id: ID;
  ownerId: ID;
  type: "passport" | "voter-id" | "entry-permit" | "route-permit" | "insurance" | "bike" | "medical" | "other";
  label: string;
  reference: string; // masked
  issuer: string;
  expiry?: string;
  status: "pending" | "verified" | "expired" | "missing";
  access: "owner" | "leader" | "team";
}

export interface BorderItem {
  id: ID;
  label: string;
  detail: string;
  done: boolean;
  verifiedAt?: number;
  verifiedBy?: ID;
  officialLink?: string;
}

export interface AuditEntry {
  id: ID;
  at: number;
  actorId: ID;
  action: string;
  target: string;
}

export interface Notice {
  id: ID;
  at: number;
  title: string;
  body: string;
  priority: "info" | "standard" | "important" | "emergency";
  category: string;
  href: string;
  readBy: ID[];
  audience: "all" | "leaders" | ID[];
}

export interface SyncOp {
  opId: ID;
  kind: "message" | "checkin" | "expense";
  refId: ID;
  createdAt: number;
  attempts: number;
}

export interface DailyLog {
  riderId: ID;
  day: number;
  km: number;
  movingMin: number;
  restMin: number;
  gainM: number;
  avgKmh: number;
}

export interface Settings {
  teamRule: TeamCompletionRule;
  maxGapKm: number;
  maxOffRouteKm: number;
  graceMin: number;
  supportAfterMin: number;
  lowBatteryPct: number;
  zone: ZoneId;
  units: "metric";
}

export interface FeatureFlags {
  aiAssistant: boolean;
  wearables: boolean;
  smsFallback: boolean;
  satelliteMaps: boolean;
  familyPortal: boolean;
  sponsorModule: boolean;
}

export interface SimState {
  running: boolean;
  multiplier: number; // sim seconds per real second
  separationRider?: ID;
  offlineRider?: ID;
  deviationRider?: ID;
  lowBatteryRider?: ID;
  pausedRider?: ID;
}

export interface Expedition {
  id: ID;
  name: string;
  tagline: string;
  description: string;
  status: "draft" | "planning" | "ready" | "active" | "paused" | "completed" | "cancelled" | "archived";
  start: string;
  end: string;
  leaderId: ID;
  riderIds: ID[];
  currentDay: number;
  budgetMinor: number;
  budgetByCategory: Partial<Record<ExpenseCategory, number>>;
  countries: string[];
  demo: true;
}

export type { Achievement };
