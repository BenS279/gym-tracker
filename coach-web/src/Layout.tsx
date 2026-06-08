import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "./auth";
import { fetchDashboard } from "./api";
import { Avatar } from "./components/Avatar";
import {
  IconBell,
  IconClipboard,
  IconDashboard,
  IconDumbbell,
  IconForms,
  IconMessage,
  IconPlus,
  IconSearch,
  IconSettings,
  IconUsers,
} from "./components/icons";

const NAV_BASE = [
  { to: "/", label: "Dashboard", icon: IconDashboard, end: true },
  { to: "/clients", label: "Clients", icon: IconUsers },
  { to: "/check-ins", label: "Check-ins", icon: IconClipboard, badgeKey: "checkIns" as const },
  { to: "/weekly-check-ins", label: "Weekly check-ins", icon: IconClipboard },
  { to: "/messaging", label: "Messaging", icon: IconMessage },
  { to: "/forms", label: "Forms", icon: IconForms },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/clients": { title: "Clients", subtitle: "Manage your roster and open client profiles." },
  "/check-ins": { title: "Check-ins", subtitle: "Review daily submissions from clients." },
  "/weekly-check-ins": {
    title: "Weekly check-ins",
    subtitle: "Review weekly submissions and set the check-in day.",
  },
  "/messaging": { title: "Messaging", subtitle: "In-app conversations with clients." },
  "/forms": { title: "Forms", subtitle: "Design daily and weekly check-in forms." },
  "/settings": { title: "Settings", subtitle: "Coach account and portal preferences." },
};

function coachFirstName(displayName: string | undefined, username: string | undefined): string {
  const fromDisplay = displayName?.trim().split(/\s+/)[0];
  if (fromDisplay) return fromDisplay;
  if (username) return username;
  return "Coach";
}

export function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [checkInsBadge, setCheckInsBadge] = useState<number | null>(null);

  useEffect(() => {
    fetchDashboard()
      .then((data) => {
        const n = data.stats.checkInsRecent;
        setCheckInsBadge(n > 0 ? n : null);
      })
      .catch(() => setCheckInsBadge(null));
  }, [pathname]);

  const navItems = useMemo(
    () =>
      NAV_BASE.map((item) => {
        if (item.badgeKey === "checkIns" && checkInsBadge != null) {
          return { ...item, badge: checkInsBadge, badgeVariant: "accent" as const };
        }
        return item;
      }),
    [checkInsBadge]
  );

  const pageKey = pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
  const pageMeta =
    pageKey === "/"
      ? {
          title: "Coach Dashboard",
          subtitle: `Welcome back, ${coachFirstName(user?.displayName, user?.username)}! Here's what's happening with your clients today.`,
        }
      : (PAGE_META[pageKey] ?? {
          title: "Coach",
          subtitle: "",
        });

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
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <item.icon />
              {item.label}
              {"badge" in item && item.badge != null ? (
                <span className={`nav-badge ${item.badgeVariant ?? ""}`}>{item.badge}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-profile">
          <Avatar name={user?.displayName ?? "Coach"} hue={265} size="sm" />
          <div>
            <strong style={{ fontSize: "0.875rem" }}>{user?.displayName ?? "Coach"}</strong>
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
