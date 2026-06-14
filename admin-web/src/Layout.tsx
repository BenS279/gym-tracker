import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "./auth";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/users", label: "Users" },
  { to: "/billing", label: "Billing" },
  { to: "/food", label: "Food DB" },
  { to: "/exercises", label: "Exercises" },
  { to: "/system", label: "System" },
  { to: "/load-test", label: "Load test" },
];

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">YourPT.app</div>
        <div className="brand-sub">Admin Panel</div>
        <nav className="sidebar-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <nav className="bottom-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="muted" style={{ marginTop: "1rem" }}>
          {user?.displayName ?? user?.username}
        </p>
        <button type="button" className="btn btn-secondary" onClick={logout} style={{ marginTop: "0.5rem" }}>
          Sign out
        </button>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
