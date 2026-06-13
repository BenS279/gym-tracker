import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api";
import { canOpenCoachDashboard, openCoachDashboard } from "../lib/coachImpersonate";

interface UserRow {
  id: string;
  username: string;
  displayName: string;
  role: "user" | "coach" | "admin";
  status: string;
  mustResetPassword?: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  deletedAt: string | null;
}

function StatusBadge({ status, deletedAt }: { status: string; deletedAt: string | null }) {
  if (deletedAt) return <span className="badge badge-deleted">deleted</span>;
  if (status === "blocked") return <span className="badge badge-blocked">blocked</span>;
  return <span className="badge badge-active">{status}</span>;
}

export function UsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [q, setQ] = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [openingCoachId, setOpeningCoachId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (includeDeleted) params.set("includeDeleted", "1");
      const data = await apiFetch<{ users: UserRow[] }>(`/users?${params}`);
      setUsers(data.users);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load users.");
    }
  }, [q, includeDeleted]);

  useEffect(() => {
    load();
  }, [load]);

  async function onOpenCoachDashboard(user: UserRow) {
    setError("");
    setOpeningCoachId(user.id);
    try {
      await openCoachDashboard(user.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open coach dashboard.");
    } finally {
      setOpeningCoachId(null);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    try {
      await apiFetch("/users", {
        method: "POST",
        body: {
          username: newUsername.trim(),
          password: newPassword,
          displayName: newDisplayName.trim() || newUsername.trim(),
          email: newEmail.trim() || undefined,
        },
      });
      setShowCreate(false);
      setNewUsername("");
      setNewPassword("");
      setNewDisplayName("");
      setNewEmail("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Users</h1>
        <button type="button" className="btn" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? "Cancel" : "Create user"}
        </button>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {showCreate ? (
        <form className="card" onSubmit={onCreate}>
          <h2>New user</h2>
          <div className="field">
            <label>Username</label>
            <input value={newUsername} onChange={(e) => setNewUsername(e.target.value)} required />
          </div>
          <div className="field">
            <label>Display name</label>
            <input value={newDisplayName} onChange={(e) => setNewDisplayName(e.target.value)} />
          </div>
          <div className="field">
            <label>Email (for password reset)</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          <div className="field">
            <label>Password (min 6)</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <button type="submit" className="btn">
            Create
          </button>
        </form>
      ) : null}

      <div className="card">
        <div className="field">
          <label>Search</label>
          <input
            placeholder="Username or name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <label className="muted">
          <input
            type="checkbox"
            checked={includeDeleted}
            onChange={(e) => setIncludeDeleted(e.target.checked)}
          />{" "}
          Show soft-deleted
        </label>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Type</th>
              <th>Status</th>
              <th>Last login</th>
              <th>Last active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <div>
                      <strong>{u.displayName}</strong>
                      <br />
                      <span className="muted">@{u.username}</span>
                    </div>
                    {canOpenCoachDashboard(u) ? (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: "0.25rem 0.5rem", fontSize: "0.8rem" }}
                        disabled={openingCoachId === u.id}
                        title="Open coach dashboard as this coach (admin only)"
                        onClick={() => void onOpenCoachDashboard(u)}
                      >
                        {openingCoachId === u.id ? "Opening…" : "Coach dashboard"}
                      </button>
                    ) : null}
                  </div>
                </td>
                <td>{u.role}</td>
                <td>
                  <StatusBadge status={u.status} deletedAt={u.deletedAt} />
                  {u.mustResetPassword ? (
                    <>
                      <br />
                      <span className="badge badge-blocked">reset pwd</span>
                    </>
                  ) : null}
                </td>
                <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "—"}</td>
                <td>{u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleString() : "—"}</td>
                <td>
                  <Link to={`/users/${u.id}`}>View</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
