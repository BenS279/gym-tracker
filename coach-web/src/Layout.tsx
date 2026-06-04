import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./auth";
import { COACH_USER } from "./mock/data";
import { Avatar } from "./components/Avatar";
import {
  IconBell,
  IconClipboard,
  IconDashboard,
  IconDumbbell,
  IconForms,
  IconMessage,
  IconNutrition,
  IconPlus,
  IconPrograms,
  IconSearch,
  IconSettings,
  IconUsers,
} from "./components/icons";

const NAV = [
  { to: "/", label: "Dashboard", icon: IconDashboard, end: true },
  { to: "/clients", label: "Clients", icon: IconUsers },
  { to: "/check-ins", label: "Check-ins", icon: IconClipboard, badge: 8, badgeVariant: "danger" as const },
  { to: "/programs", label: "Programs", icon: IconPrograms },
  { to: "/nutrition", label: "Nutrition", icon: IconNutrition },
  { to: "/messaging", label: "Messaging", icon: IconMessage, badge: 3, badgeVariant: "accent" as const },
  { to: "/forms", label: "Forms", icon: IconForms },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Coach Dashboard",
    subtitle: `Welcome back, ${COACH_USER.displayName.split(" ")[0]}! Here's what's happening with your clients today.`,
  },
  "/clients": { title: "Clients", subtitle: "Manage your roster and open client profiles." },
  "/check-ins": { title: "Check-ins", subtitle: "Review daily and weekly submissions from clients." },
  "/programs": { title: "Programs", subtitle: "Workout plans across your clients." },
  "/nutrition": { title: "Nutrition", subtitle: "Meal plans, macros, and coaching roadmaps." },
  "/messaging": { title: "Messaging", subtitle: "In-app conversations with clients." },
  "/forms": { title: "Forms", subtitle: "Design daily and weekly check-in forms." },
  "/settings": { title: "Settings", subtitle: "Coach account and portal preferences." },
};

export function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const pageKey = pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
  const pageMeta = PAGE_TITLES[pageKey] ?? PAGE_TITLES["/"];

  return (
    <div className="coach-shell">
      <aside className="coach-sidebar">
        <div className="brand-row">
          <div className="brand-icon">
            <IconDumbbell size={22} />
          </div>
          <div>
            <p className="brand-title">Gym Tracker</p>
            <p className="brand-sub">Coach</p>
          </div>
        </div>

        <nav className="nav-section" aria-label="Coach navigation">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <item.icon />
              {item.label}
              {item.badge != null ? (
                <span className={`nav-badge ${item.badgeVariant}`}>{item.badge}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-profile">
          <Avatar name={user?.displayName ?? COACH_USER.displayName} hue={265} size="sm" />
          <div>
            <strong style={{ fontSize: "0.875rem" }}>{user?.displayName ?? COACH_USER.displayName}</strong>
            <div className="muted" style={{ fontSize: "0.75rem" }}>
              Coach
            </div>
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: "0.5rem" }} onClick={logout}>
          Sign out
        </button>
      </aside>

      <div className="coach-main-wrap">
        <header className="coach-topbar">
          <div className="topbar-title-block">
            <h1>{pageMeta.title}</h1>
            <p>{pageMeta.subtitle}</p>
          </div>
          <div className="topbar-search">
            <label style={{ position: "relative", display: "block" }}>
              <span style={{ position: "absolute", left: 10, top: 10, color: "var(--muted)" }}>
                <IconSearch />
              </span>
              <input type="search" placeholder="Search clients…" aria-label="Search clients" />
            </label>
          </div>
          <div className="topbar-actions">
            <button type="button" className="btn">
              <IconPlus /> Add Client
            </button>
            <button type="button" className="icon-btn" aria-label="Notifications">
              <IconBell />
              <span className="dot" aria-hidden />
            </button>
            <NavLink to="/settings" className="icon-btn" aria-label="Settings">
              <IconSettings />
            </NavLink>
          </div>
        </header>

        <main className="coach-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
