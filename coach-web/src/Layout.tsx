import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./auth";
import { isImpersonationSession } from "./lib/adminHandoff";
import { coachBillingBlockedMessage, isCoachBillingLocked } from "./lib/billingAccess";
import { TrialBanner } from "./components/billing/TrialBanner";
import { fetchDashboard, fetchMessageUnreadTotal } from "./api";
import { AddClientModal } from "./components/AddClientModal";
import { Avatar } from "./components/Avatar";
import {
  IconClipboard,
  IconDashboard,
  IconDumbbell,
  IconForms,
  IconMail,
  IconMenu,
  IconMessage,
  IconPhone,
  IconPlus,
  IconSearch,
  IconSettings,
  IconUsers,
} from "./components/icons";

const NAV_BASE = [
  { to: "/", label: "Dashboard", icon: IconDashboard, end: true },
  { to: "/clients", label: "Clients", icon: IconUsers },
  {
    to: "/check-ins",
    label: "Daily check-ins",
    icon: IconClipboard,
  },
  {
    to: "/weekly-check-ins",
    label: "Weekly check-ins",
    icon: IconClipboard,
    badgeKey: "weeklyCheckIns" as const,
  },
  { to: "/content", label: "Client content", icon: IconDumbbell },
  { to: "/messaging", label: "Messaging", icon: IconMessage, badgeKey: "messaging" as const },
  { to: "/forms", label: "Forms", icon: IconForms },
  { to: "/emails", label: "Emails", icon: IconMail },
  { to: "/app", label: "Client app", icon: IconPhone },
  { to: "/settings", label: "Settings", icon: IconSettings },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/clients": { title: "Clients", subtitle: "Manage your roster and open client profiles." },
  "/check-ins": {
    title: "Daily check-ins",
    subtitle: "Recent daily submissions from your clients.",
  },
  "/weekly-check-ins": {
    title: "Weekly check-ins",
    subtitle: "Weekly submissions awaiting your review.",
  },
  "/content": {
    title: "Client content",
    subtitle: "Challenges and resources for your clients' member app.",
  },
  "/messaging": { title: "Messaging", subtitle: "In-app conversations with clients." },
  "/forms": { title: "Forms", subtitle: "Design daily and weekly check-in forms for all clients." },
  "/emails": {
    title: "Emails",
    subtitle: "Personalise automated client and billing emails for your portal.",
  },
  "/app": {
    title: "Client app",
    subtitle: "Customise the member app experience for all clients on your roster.",
  },
  "/settings": { title: "Settings", subtitle: "Coach account and portal preferences." },
};

function coachFirstName(displayName: string | undefined, username: string | undefined): string {
  const fromDisplay = displayName?.trim().split(/\s+/)[0];
  if (fromDisplay) return fromDisplay;
  if (username) return username;
  return "Coach";
}

type NavItem = {
  to: string;
  label: string;
  icon: (props: { size?: number; className?: string }) => JSX.Element;
  end?: boolean;
  badge?: number;
  badgeVariant?: "accent" | "danger";
};

function CoachNavLink({
  item,
  className,
  onNavigate,
}: {
  item: NavItem;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        `${className ?? "nav-link"}${isActive ? " active" : ""}`
      }
    >
      <item.icon size={18} />
      {item.label}
      {item.badge != null ? (
        <span className={`nav-badge ${item.badgeVariant ?? ""}`}>{item.badge}</span>
      ) : null}
    </NavLink>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const billingLocked = isCoachBillingLocked(user);
  const [weeklyCheckInsBadge, setWeeklyCheckInsBadge] = useState<number | null>(null);
  const [messagingBadge, setMessagingBadge] = useState<number | null>(null);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [clientSearch, setClientSearch] = useState("");
  const mobileNavRef = useRef<HTMLDivElement>(null);

  const refreshBadge = useCallback(() => {
    if (billingLocked) {
      setWeeklyCheckInsBadge(null);
      setMessagingBadge(null);
      return;
    }
    fetchDashboard()
      .then((data) => {
        const n = data.stats.weeklyCheckInsRecent;
        setWeeklyCheckInsBadge(n > 0 ? n : null);
      })
      .catch(() => setWeeklyCheckInsBadge(null));
    fetchMessageUnreadTotal()
      .then((n) => setMessagingBadge(n > 0 ? n : null))
      .catch(() => setMessagingBadge(null));
  }, [billingLocked]);

  useEffect(() => {
    if (billingLocked) return;
    refreshBadge();
  }, [pathname, refreshBadge, billingLocked]);

  useEffect(() => {
    const onRefresh = () => refreshBadge();
    window.addEventListener("coach-dashboard-refresh", onRefresh);
    window.addEventListener("coach-messages-refresh", onRefresh);
    return () => {
      window.removeEventListener("coach-dashboard-refresh", onRefresh);
      window.removeEventListener("coach-messages-refresh", onRefresh);
    };
  }, [refreshBadge]);

  useEffect(() => {
    if (billingLocked) return;
    const timer = window.setInterval(() => refreshBadge(), 15_000);
    return () => window.clearInterval(timer);
  }, [billingLocked, refreshBadge]);

  useEffect(() => {
    if (pathname.startsWith("/clients")) {
      setClientSearch(searchParams.get("q") ?? "");
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (mobileNavRef.current?.contains(event.target as Node)) return;
      setMobileNavOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [mobileNavOpen]);

  const navItems = useMemo((): NavItem[] => {
    if (billingLocked) {
      return [{ to: "/settings", label: "Billing", icon: IconSettings, end: true }];
    }
    return NAV_BASE.map((item) => {
      if (item.badgeKey === "weeklyCheckIns" && weeklyCheckInsBadge != null) {
        return { ...item, badge: weeklyCheckInsBadge, badgeVariant: "accent" as const };
      }
      if (item.badgeKey === "messaging" && messagingBadge != null) {
        return { ...item, badge: messagingBadge, badgeVariant: "danger" as const };
      }
      return item;
    });
  }, [billingLocked, weeklyCheckInsBadge, messagingBadge]);

  const adminSupportSession = isImpersonationSession();
  const pageKey = pathname === "/" ? "/" : `/${pathname.split("/")[1]}`;
  const pageMeta = billingLocked
    ? {
        title: "Renew subscription",
        subtitle: coachBillingBlockedMessage(user),
      }
    : pageKey === "/"
      ? {
          title: "Coach Dashboard",
          subtitle: `Welcome back, ${coachFirstName(user?.displayName, user?.username)}! Here's what's happening with your clients today.`,
        }
      : (PAGE_META[pageKey] ?? {
          title: "Coach",
          subtitle: "",
        });

  function submitClientSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = clientSearch.trim();
    navigate(q ? `/clients?q=${encodeURIComponent(q)}` : "/clients");
  }

  return (
    <div className="coach-shell">
      <aside className="coach-sidebar">
        <div className="brand-row">
          <div className="brand-icon">
            <IconDumbbell size={22} />
          </div>
          <div>
            <p className="brand-title">YourPT.app</p>
            <p className="brand-sub">Coach</p>
          </div>
        </div>

        <nav className="nav-section coach-sidebar-nav" aria-label="Coach navigation">
          {navItems.map((item) => (
            <CoachNavLink key={item.to} item={item} />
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
          <div className="topbar-search-wrap">
            <div className="coach-mobile-nav-menu" ref={mobileNavRef}>
              <button
                type="button"
                className="icon-btn coach-mobile-nav-toggle"
                aria-label="Open navigation menu"
                aria-expanded={mobileNavOpen}
                aria-haspopup="menu"
                onClick={() => setMobileNavOpen((open) => !open)}
              >
                <IconMenu />
              </button>
              {mobileNavOpen ? (
                <nav className="coach-mobile-nav-dropdown" aria-label="Coach navigation">
                  {navItems.map((item) => (
                    <CoachNavLink
                      key={`mobile-${item.to}`}
                      item={item}
                      className="coach-mobile-nav-link"
                      onNavigate={() => setMobileNavOpen(false)}
                    />
                  ))}
                </nav>
              ) : null}
            </div>
            <div className="topbar-search">
              {billingLocked ? null : (
                <form onSubmit={submitClientSearch} style={{ position: "relative", display: "block" }}>
                  <span style={{ position: "absolute", left: 10, top: 10, color: "var(--muted)" }}>
                    <IconSearch />
                  </span>
                  <input
                    type="search"
                    placeholder="Search clients…"
                    aria-label="Search clients"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                  />
                </form>
              )}
            </div>
          </div>
          <div className="topbar-actions">
            {billingLocked ? null : (
            <button type="button" className="btn" onClick={() => setAddClientOpen(true)}>
              <IconPlus /> Add Client
            </button>
            )}
            <NavLink to="/settings" className="icon-btn" aria-label="Settings">
              <IconSettings />
            </NavLink>
          </div>
        </header>

        {billingLocked ? (
          <div
            className="insight-banner"
            style={{ margin: "0 1.5rem", marginTop: "0.75rem", borderColor: "var(--danger, #c62828)" }}
          >
            <p style={{ margin: 0 }}>
              <strong>{coachBillingBlockedMessage(user)}</strong> Your coach portal and client access
              are paused until billing is restored.
            </p>
          </div>
        ) : null}

        {adminSupportSession ? (
          <div className="insight-banner" style={{ margin: "0 1.5rem", marginTop: "0.75rem" }}>
            <p>
              <strong>Admin support session</strong> — you are signed in as{" "}
              {user?.displayName ?? "this coach"} to configure their portal and branding. Changes
              apply to their live account.
            </p>
          </div>
        ) : null}

        <main className="coach-content">
          {!billingLocked &&
          user?.role === "coach" &&
          user.subscription?.showTrialBanner &&
          user.subscription.trialCountdownText ? (
            <div style={{ marginBottom: "0.75rem" }}>
              <TrialBanner
                trialCountdownText={user.subscription.trialCountdownText}
                trialDaysRemaining={user.subscription.trialDaysRemaining ?? null}
              />
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>

      <AddClientModal
        open={!billingLocked && addClientOpen}
        onClose={() => setAddClientOpen(false)}
        onCreated={() => {
          window.dispatchEvent(new CustomEvent("coach-clients-refresh"));
          window.dispatchEvent(new CustomEvent("coach-dashboard-refresh"));
        }}
      />
    </div>
  );
}
