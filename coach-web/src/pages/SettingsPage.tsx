import { PlaceholderBanner } from "../components/PlaceholderBanner";
import { useAuth } from "../auth";

export function SettingsPage() {
  const { user } = useAuth();

  return (
    <>
      <PlaceholderBanner />

      <div className="settings-section">
        <h3>Coach profile</h3>
        <div className="panel">
          <div className="panel-body settings-grid">
            <div className="field">
              <label htmlFor="display-name">Display name</label>
              <input id="display-name" defaultValue={user?.displayName ?? "James Carter"} />
            </div>
            <div className="field">
              <label htmlFor="username">Username</label>
              <input id="username" defaultValue={user?.username ?? "james"} />
            </div>
            <div className="field">
              <label htmlFor="coach-code">Your coach code</label>
              <input
                id="coach-code"
                defaultValue={user?.coachCode ?? ""}
                readOnly
              />
              <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.35rem" }}>
                Share this code so clients can link to you when they sign up.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" style={{ justifySelf: "start" }}>
              Save profile
            </button>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Notifications</h3>
        <div className="panel">
          <div className="panel-body settings-grid">
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked />
              New daily check-in submitted
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked />
              New weekly check-in with photos
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" defaultChecked />
              New client message
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <input type="checkbox" />
              Payment received (placeholder)
            </label>
            <p className="muted" style={{ fontSize: "0.8125rem", margin: 0 }}>
              In-app notifications only — no email or push in this phase.
            </p>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Client app customisation (future)</h3>
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Clients retain full control of their app: homepage layout, hidden tabs, labels, check-in
              fields, theme, colours, and logo. Coach-suggested defaults will be optional overrides in a
              later release.
            </p>
            <ul style={{ color: "var(--text-secondary)", paddingLeft: "1.25rem" }}>
              <li>Homepage module layout</li>
              <li>Hide / rename navigation items</li>
              <li>Theme and accent colour</li>
              <li>Custom logo (white-label)</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="settings-section">
        <h3>Team & access</h3>
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Admin accounts can access this coach portal. One coach per client; coaches may have
              unlimited clients.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
