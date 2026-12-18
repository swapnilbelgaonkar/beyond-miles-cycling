// Role-based access control. The same table guards navigation (UI) and every
// store mutation (the stand-in for backend enforcement in this demo phase).

export type Role = "super-admin" | "leader" | "cyclist" | "support" | "family";

export const ROLE_LABEL: Record<Role, string> = {
  "super-admin": "Super Admin",
  leader: "Expedition Leader",
  cyclist: "Cyclist",
  support: "Support Crew",
  family: "Family Viewer",
};

export type Permission =
  | "overview.view"
  | "team.view"
  | "route.view"
  | "route.edit"
  | "route.approve"
  | "itinerary.view"
  | "itinerary.edit"
  | "itinerary.suggest"
  | "safety.view"
  | "safety.checkin"
  | "safety.sos"
  | "safety.manage"
  | "safety.request-checkin"
  | "messages.view"
  | "messages.post"
  | "announcements.publish"
  | "milestones.view"
  | "expenses.view"
  | "expenses.create"
  | "expenses.approve"
  | "logistics.view"
  | "logistics.edit"
  | "documents.view"
  | "documents.edit"
  | "reports.view"
  | "family.view"
  | "admin.view"
  | "admin.manage"
  | "simulator.control"
  | "settings.view";

const ALL: Permission[] = [
  "overview.view", "team.view", "route.view", "route.edit", "route.approve", "itinerary.view", "itinerary.edit",
  "itinerary.suggest", "safety.view", "safety.checkin", "safety.sos", "safety.manage", "safety.request-checkin",
  "messages.view", "messages.post", "announcements.publish", "milestones.view", "expenses.view", "expenses.create",
  "expenses.approve", "logistics.view", "logistics.edit", "documents.view", "documents.edit", "reports.view",
  "family.view", "admin.view", "admin.manage", "simulator.control", "settings.view",
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  // Super Admin manages the platform but is NOT automatically given private
  // conversations or medical data (no messages.view, no safety.manage).
  "super-admin": new Set<Permission>([
    "overview.view", "team.view", "route.view", "itinerary.view", "milestones.view", "reports.view", "admin.view",
    "admin.manage", "simulator.control", "settings.view", "logistics.view", "documents.view",
  ]),
  leader: new Set<Permission>(ALL.filter((p) => p !== "admin.manage" && p !== "admin.view" && p !== "family.view")),
  cyclist: new Set<Permission>([
    "overview.view", "team.view", "route.view", "itinerary.view", "itinerary.suggest", "safety.view", "safety.checkin",
    "safety.sos", "messages.view", "messages.post", "milestones.view", "expenses.view", "expenses.create",
    "logistics.view", "documents.view", "reports.view", "settings.view",
  ]),
  support: new Set<Permission>([
    "overview.view", "team.view", "route.view", "itinerary.view", "safety.view", "safety.manage", "logistics.view",
    "logistics.edit", "settings.view",
  ]),
  family: new Set<Permission>(["family.view", "settings.view"]),
};

export function can(role: Role | undefined, p: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].has(p);
}

export class PermissionError extends Error {
  constructor(role: Role | undefined, p: Permission) {
    super(`${role ? ROLE_LABEL[role] : "Signed-out user"} is not allowed to perform "${p}".`);
  }
}

export function assertCan(role: Role | undefined, p: Permission): void {
  if (!can(role, p)) throw new PermissionError(role, p);
}

export type LocationShare = "exact" | "approximate" | "delayed" | "none";
