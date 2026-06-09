import { useCallback, useEffect, useState } from "react";
import {
  checkCoachPortalAvailability,
  deleteCoachPortal,
  fetchCoachPortal,
  saveCoachPortal,
} from "../../api";

export function PortalUrlSection() {
  const [rootDomain, setRootDomain] = useState("yourpt.app");
  const [subdomain, setSubdomain] = useState("");
  const [savedSubdomain, setSavedSubdomain] = useState<string | null>(null);
  const [portalUrl, setPortalUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCoachPortal();
      setRootDomain(data.rootDomain);
      const slug = data.portal?.subdomain ?? "";
      setSubdomain(slug);
      setSavedSubdomain(slug || null);
      setPortalUrl(data.portal?.portalUrl ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load portal settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function checkAvailability() {
    const slug = subdomain.trim();
    if (!slug) {
      setAvailability("Enter a subdomain to check.");
      return;
    }
    setChecking(true);
    setAvailability(null);
    try {
      const result = await checkCoachPortalAvailability(slug);
      setSubdomain(result.subdomain);
      setAvailability(
        result.available
          ? `${result.subdomain}.${rootDomain} is available.`
          : result.reason ?? "Not available."
      );
    } catch (e) {
      setAvailability(e instanceof Error ? e.message : "Could not check availability.");
    } finally {
      setChecking(false);
    }
  }

  async function save() {
    const slug = subdomain.trim();
    if (!slug) {
      setError("Enter a subdomain.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const data = await saveCoachPortal(slug);
      setSavedSubdomain(data.portal.subdomain);
      setPortalUrl(data.portal.portalUrl);
      setSubdomain(data.portal.subdomain);
      setMessage("Portal URL saved. Share this link with your clients.");
      setAvailability(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save portal URL.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!savedSubdomain) return;
    if (!window.confirm(`Remove ${savedSubdomain}.${rootDomain}? Clients will no longer reach your branded portal at this address.`)) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await deleteCoachPortal();
      setSavedSubdomain(null);
      setPortalUrl(null);
      setSubdomain("");
      setMessage("Portal URL removed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove portal.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="panel client-app-portal-panel">
        <div className="panel-body">
          <p className="muted">Loading portal settings…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="panel client-app-portal-panel">
      <div className="panel-header">
        <h2>Client portal URL</h2>
      </div>
      <div className="panel-body">
        <p className="muted" style={{ marginTop: 0 }}>
          Give clients their own branded login at a subdomain of {rootDomain}. Customise the login
          screen in the <strong>Login screen</strong> tab below.
        </p>

        <div className="client-app-portal-input-row">
          <div className="field" style={{ flex: 1, marginBottom: 0 }}>
            <label htmlFor="portal-subdomain">Subdomain</label>
            <div className="client-app-portal-slug-wrap">
              <input
                id="portal-subdomain"
                value={subdomain}
                onChange={(e) => {
                  setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                  setAvailability(null);
                }}
                placeholder="strivecoaching"
                autoComplete="off"
                spellCheck={false}
              />
              <span className="client-app-portal-suffix">.{rootDomain}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => void checkAvailability()}
            disabled={checking || !subdomain.trim()}
          >
            {checking ? "Checking…" : "Check"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void save()}
            disabled={saving || !subdomain.trim()}
          >
            {saving ? "Saving…" : savedSubdomain ? "Update" : "Save"}
          </button>
        </div>

        {availability ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            {availability}
          </p>
        ) : null}

        {portalUrl ? (
          <p style={{ marginTop: "0.75rem" }}>
            Client link:{" "}
            <a href={portalUrl} target="_blank" rel="noreferrer">
              {portalUrl}
            </a>
          </p>
        ) : null}

        {message ? <p className="client-app-banner">{message}</p> : null}
        {error ? <p className="error">{error}</p> : null}

        {savedSubdomain ? (
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: "0.75rem" }}
            onClick={() => void remove()}
            disabled={saving}
          >
            Remove portal URL
          </button>
        ) : null}
      </div>
    </section>
  );
}
