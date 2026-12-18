"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  LayoutDashboard, MapPinned, Route, CalendarDays, ShieldAlert, MessagesSquare, Award, Wallet, Package, FileText, BarChart3, Heart,
  Settings2, Settings, Search, LayoutGrid, Bell, MoreHorizontal, Mountain, Download, ChevronsLeft, ChevronsRight, Menu, X, Wifi, WifiOff,
  LogOut, RotateCcw, type LucideIcon,
} from "lucide-react";
import { useStore, useMe } from "@/lib/data/store";
import { can, ROLE_LABEL, type Permission } from "@/lib/domain/rbac";
import { cx, IconButton, Toasts, Skeleton, Badge, Button } from "./ui";
import { RightPanel } from "./RightPanel";
import { SosLauncher } from "./SosLauncher";
import { SearchModal } from "./SearchModal";
import { formatAge } from "@/lib/domain/tracking";
import { downloadDailyReport } from "@/lib/reports";
import { useNow } from "@/lib/data/derive";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  perm: Permission;
}

export const NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard, perm: "overview.view" },
  { href: "/team", label: "Live Team Map", icon: MapPinned, perm: "team.view" },
  { href: "/route", label: "Route", icon: Route, perm: "route.view" },
  { href: "/itinerary", label: "Itinerary", icon: CalendarDays, perm: "itinerary.view" },
  { href: "/safety", label: "Safety", icon: ShieldAlert, perm: "safety.view" },
  { href: "/messages", label: "Messages", icon: MessagesSquare, perm: "messages.view" },
  { href: "/milestones", label: "Milestones", icon: Award, perm: "milestones.view" },
  { href: "/expenses", label: "Expenses", icon: Wallet, perm: "expenses.view" },
  { href: "/logistics", label: "Logistics", icon: Package, perm: "logistics.view" },
  { href: "/documents", label: "Documents", icon: FileText, perm: "documents.view" },
  { href: "/reports", label: "Reports", icon: BarChart3, perm: "reports.view" },
  { href: "/family", label: "Family Portal", icon: Heart, perm: "family.view" },
  { href: "/admin", label: "Administration", icon: Settings2, perm: "admin.view" },
  { href: "/settings", label: "Settings", icon: Settings, perm: "settings.view" },
];

export function permFor(path: string): Permission | undefined {
  const match = NAV.filter((n) => (n.href === "/" ? path === "/" : path === n.href || path.startsWith(n.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
  return match?.perm;
}

function useMounted() {
  const [m, setM] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setM(true), []);
  return m;
}

export function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const me = useMe();
  const router = useRouter();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState(true);
  const [search, setSearch] = useState(false);
  const tick = useStore((s) => s.tickSim);

  useEffect(() => {
    if (mounted && !me) router.replace("/login");
  }, [mounted, me, router]);

  // GPS simulator heartbeat (demonstration mode only).
  useEffect(() => {
    if (!mounted) return;
    const t = setInterval(() => tick(2000), 2000);
    return () => clearInterval(t);
  }, [mounted, tick]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setDrawer(false), [path]);

  if (!mounted || !me) return <ShellSkeleton />;

  const required = permFor(path);
  const allowed = required ? can(me.role, required) : true;
  const showPanel = panel && path === "/";

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} drawer={drawer} setDrawer={setDrawer} />
      <div className={cx("transition-[padding] duration-300", collapsed ? "lg:pl-[88px]" : "lg:pl-[288px]", showPanel && "xl:pr-[372px]")}>
        <main className="mx-auto max-w-[1400px] px-4 pb-24 pt-5 md:px-10 md:pt-9">
          <TopBar onMenu={() => setDrawer(true)} onSearch={() => setSearch(true)} panel={panel} setPanel={setPanel} />
          <div key={path} className="page-in">
            {allowed ? children : <Forbidden />}
          </div>
        </main>
      </div>
      {showPanel && <RightPanel />}
      {can(me.role, "safety.sos") && <SosLauncher />}
      <SearchModal open={search} onClose={() => setSearch(false)} />
      <Toasts />
    </div>
  );
}

function Forbidden() {
  return (
    <div className="rounded-[26px] bg-white p-10 text-center shadow-[var(--shadow-card)]">
      <h1 className="text-[24px] font-bold">Not available for your role</h1>
      <p className="mt-2 text-muted">Access is enforced by role. Ask the expedition leader or an administrator if you need this view.</p>
      <Link href="/" className="mt-6 inline-block font-medium text-brand">
        Back to Overview
      </Link>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-canvas">
      <div className="hidden w-[288px] bg-white p-7 lg:block">
        <Skeleton className="h-14 w-14" />
        <div className="mt-10 space-y-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <Skeleton key={i} className="h-10" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-10">
        <Skeleton className="h-12 w-64" />
        <div className="mt-8 grid grid-cols-12 gap-6">
          <Skeleton className="col-span-12 h-56 md:col-span-5" />
          <Skeleton className="col-span-12 h-56 md:col-span-7" />
          <Skeleton className="col-span-12 h-64 md:col-span-7" />
          <Skeleton className="col-span-12 h-64 md:col-span-5" />
        </div>
      </div>
    </div>
  );
}

function Sidebar({ collapsed, setCollapsed, drawer, setDrawer }: { collapsed: boolean; setCollapsed: (v: boolean) => void; drawer: boolean; setDrawer: (v: boolean) => void }) {
  const me = useMe()!;
  const path = usePathname();
  const items = NAV.filter((n) => can(me.role, n.perm));
  const state = useStore.getState;
  return (
    <>
      {drawer && <div className="fixed inset-0 z-40 bg-[rgba(22,20,45,0.28)] backdrop-blur-[4px] lg:hidden" onClick={() => setDrawer(false)} />}
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-white transition-[width,transform] duration-300 ease-[var(--ease-ui)]",
          collapsed ? "lg:w-[88px]" : "lg:w-[288px]",
          "w-[288px]",
          drawer ? "translate-x-0 shadow-[var(--shadow-lift)]" : "-translate-x-full lg:translate-x-0",
        )}
        aria-label="Main navigation"
      >
        <div className={cx("flex items-center gap-3 px-6 pb-6 pt-7", collapsed && "lg:justify-center lg:px-0")}>
          <div className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-[17px] bg-brand text-white shadow-[var(--shadow-brand)]">
            <Mountain size={26} strokeWidth={1.8} aria-hidden />
          </div>
          <div className={cx("min-w-0", collapsed && "lg:hidden")}>
            <div className="text-[18px] font-bold tracking-[-0.3px] text-ink">Beyond Miles</div>
            <div className="text-[12px] text-muted">Expedition Portal</div>
          </div>
          <button className="ml-auto text-muted lg:hidden" onClick={() => setDrawer(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <nav className="thin-scroll flex-1 overflow-y-auto px-4">
          <ul className="space-y-1">
            {items.map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
              return (
                <li key={n.href}>
                  <Link
                    href={n.href}
                    title={collapsed ? n.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "group flex h-[48px] items-center gap-[15px] rounded-[12px] px-3.5 text-[15px] font-medium transition duration-200 ease-[var(--ease-ui)] hover:translate-x-[3px] hover:bg-hover hover:text-brand-dark",
                      active ? "bg-brand-tint font-semibold text-brand" : "text-muted",
                      collapsed && "lg:justify-center lg:px-0 lg:hover:translate-x-0",
                    )}
                  >
                    <n.icon size={21} strokeWidth={1.8} className={cx("shrink-0 transition", active ? "text-brand" : "text-faint group-hover:text-brand")} aria-hidden />
                    <span className={cx(collapsed && "lg:hidden")}>{n.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {!collapsed && can(me.role, "reports.view") && (
          <div className="m-4 hidden rounded-[24px] bg-brand-tint p-5 lg:block">
            <svg viewBox="0 0 220 70" className="mb-3 h-[64px] w-full" aria-hidden>
              <path d="M0 62 L48 22 L78 44 L118 8 L162 50 L188 30 L220 62 Z" fill="#e4defd" />
              <path d="M0 62 L60 38 L96 54 L140 26 L220 62 Z" fill="#cfc4fb" />
              <path d="M6 60 C 50 56, 70 40, 110 44 S 170 30, 214 20" fill="none" stroke="#5b38f5" strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
              <circle cx="214" cy="20" r="5" fill="#5b38f5" />
            </svg>
            <div className="text-[16px] font-semibold text-ink">Daily Report</div>
            <p className="mt-1 text-[13px] text-muted">Today&apos;s team status, distances and check-ins as CSV.</p>
            <Button size="lg" className="mt-4 w-full" icon={Download} onClick={() => downloadDailyReport(state())}>
              Download
            </Button>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="mx-4 mb-5 hidden h-10 items-center justify-center gap-2 rounded-[12px] text-[13px] text-muted transition hover:bg-hover hover:text-brand lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight size={18} /> : <><ChevronsLeft size={18} /> Collapse</>}
        </button>
      </aside>
    </>
  );
}

function TopBar({ onMenu, onSearch, panel, setPanel }: { onMenu: () => void; onSearch: () => void; panel: boolean; setPanel: (v: boolean) => void }) {
  const me = useMe()!;
  const [open, setOpen] = useState<"notif" | "more" | null>(null);
  const notices = useStore((s) => s.notices);
  const online = useStore((s) => s.online);
  const pending = useStore((s) => s.syncQueue.length);
  const setOnline = useStore((s) => s.setOnline);
  const logout = useStore((s) => s.logout);
  const resetDemo = useStore((s) => s.resetDemo);
  const markRead = useStore((s) => s.markNoticesRead);
  const router = useRouter();
  const path = usePathname();
  const now = useNow(30_000);

  const visible = useMemo(
    () =>
      notices.filter((n) => n.audience === "all" || (n.audience === "leaders" && ["leader", "support"].includes(me.role)) || (Array.isArray(n.audience) && n.audience.includes(me.id))),
    [notices, me],
  );
  const unread = visible.filter((n) => !n.readBy.includes(me.id)).length;
  const close = useCallback(() => setOpen(null), []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-popover]")) close();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, close]);

  const prioTone = { emergency: "sos", important: "warn", standard: "brand", info: "neutral" } as const;

  return (
    <div className="mb-7 flex items-center gap-2">
      <IconButton icon={Menu} label="Open menu" onClick={onMenu} className="lg:hidden" />
      <button onClick={onSearch} className="group flex h-11 items-center gap-3 rounded-[14px] px-2 text-[15px] text-muted transition hover:text-brand" aria-label="Search (Ctrl+K)">
        <Search size={20} strokeWidth={1.8} aria-hidden />
        <span>Search</span>
        <kbd className="hidden rounded-md bg-white px-1.5 py-0.5 text-[11px] text-faint shadow-[var(--shadow-card)] md:inline">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        <span className={cx("hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium sm:flex", online ? "bg-ok-soft text-ok-strong" : "bg-warn-soft text-[#a15f00]")}>
          {online ? <Wifi size={14} aria-hidden /> : <WifiOff size={14} aria-hidden />}
          {online ? "Online · synced" : `Offline · ${pending} pending`}
        </span>
        {path === "/" && (
          <button
            onClick={() => setPanel(!panel)}
            className="hidden h-11 items-center gap-2 rounded-[14px] bg-white px-4 text-[14px] font-medium text-ink-2 shadow-[var(--shadow-card)] transition hover:-translate-y-px hover:bg-hover hover:text-brand xl:flex"
          >
            <LayoutGrid size={18} strokeWidth={1.8} aria-hidden />
            {panel ? "Hide activity" : "Show activity"}
          </button>
        )}
        <div className="relative" data-popover>
          <IconButton icon={Bell} label="Notifications" badge={unread > 0} onClick={() => setOpen(open === "notif" ? null : "notif")} />
          {open === "notif" && (
            <div className="modal-in absolute right-0 top-12 z-40 w-[min(92vw,380px)] rounded-[18px] bg-white p-2 shadow-[0_24px_60px_rgba(22,20,45,0.16)]">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[15px] font-semibold">Notifications</span>
                <button className="text-[13px] font-medium text-brand" onClick={markRead}>
                  Mark all read
                </button>
              </div>
              <ul className="thin-scroll max-h-[420px] overflow-y-auto">
                {visible.length === 0 && <li className="px-3 py-6 text-center text-[14px] text-muted">You&apos;re all caught up.</li>}
                {visible.slice(0, 30).map((n) => {
                  const unreadN = !n.readBy.includes(me.id);
                  return (
                    <li key={n.id}>
                      <button
                        onClick={() => {
                          close();
                          router.push(can(me.role, permFor(n.href) ?? "overview.view") ? n.href : "/");
                        }}
                        className={cx("flex w-full gap-3 rounded-[12px] px-3 py-2.5 text-left transition hover:bg-hover", unreadN && "bg-brand-tint")}
                      >
                        <span className={cx("mt-1.5 h-2 w-2 shrink-0 rounded-full", unreadN ? "bg-brand" : "bg-transparent")} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[14px] font-medium text-ink-2">{n.title}</span>
                            {n.priority !== "info" && <Badge tone={prioTone[n.priority]}>{n.priority}</Badge>}
                          </span>
                          <span className="block text-[13px] text-muted">{n.body}</span>
                          <span className="tnum block text-[11px] text-faint">{formatAge(now - n.at)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
        <div className="relative" data-popover>
          <IconButton icon={MoreHorizontal} label="More options" onClick={() => setOpen(open === "more" ? null : "more")} />
          {open === "more" && (
            <div className="modal-in absolute right-0 top-12 z-40 w-[280px] rounded-[14px] bg-white p-2 shadow-[0_24px_60px_rgba(22,20,45,0.16)]">
              <div className="px-3 py-2">
                <div className="text-[14px] font-semibold">{me.name}</div>
                <div className="text-[12px] text-muted">{ROLE_LABEL[me.role]} · demo account</div>
              </div>
              <MenuItem icon={online ? WifiOff : Wifi} onClick={() => { setOnline(!online); close(); }}>
                {online ? "Simulate offline mode" : "Reconnect & sync"}
              </MenuItem>
              <MenuItem icon={RotateCcw} onClick={() => { resetDemo(); close(); }}>
                Reset demonstration data
              </MenuItem>
              <MenuItem icon={LogOut} onClick={() => { logout(); router.replace("/login"); }}>
                Switch account
              </MenuItem>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MenuItem({ icon: Icon, children, onClick }: { icon: LucideIcon; children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 w-full items-center gap-3 rounded-[10px] px-3 text-[14px] text-ink-2 transition hover:bg-[#f4f1ff] hover:text-brand">
      <Icon size={17} strokeWidth={1.8} aria-hidden />
      {children}
    </button>
  );
}

