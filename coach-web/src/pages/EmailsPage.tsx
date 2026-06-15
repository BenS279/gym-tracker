import { useCallback, useEffect, useState } from "react";
import { fetchCoachEmails, saveCoachEmails } from "../api";
import type {
  CoachEmailSettings,
  CoachEmailTemplateKey,
  CoachEmailsPayload,
} from "../types/coachEmails";

function templateDraft(
  payload: CoachEmailsPayload,
  key: CoachEmailTemplateKey
): { subject: string; body: string } {
  const entry = payload.templates.find((t) => t.key === key);
  return {
    subject: entry?.current.subject ?? "",
    body: entry?.current.body ?? "",
  };
}

export function EmailsPage() {
  const [payload, setPayload] = useState<CoachEmailsPayload | null>(null);
  const [activeKey, setActiveKey] = useState<CoachEmailTemplateKey>("client_invite");
  const [drafts, setDrafts] = useState<
    Partial<Record<CoachEmailTemplateKey, { subject: string; body: string }>>
  >({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try {
      const data = await fetchCoachEmails();
      setPayload(data);
      const nextDrafts: Partial<
        Record<CoachEmailTemplateKey, { subject: string; body: string }>
      > = {};
      for (const template of data.templates) {
        nextDrafts[template.key] = {
          subject: template.current.subject,
          body: template.current.body,
        };
      }
      setDrafts(nextDrafts);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load email settings.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const activeMeta = payload?.templates.find((t) => t.key === activeKey) ?? null;
  const activeDraft = drafts[activeKey] ?? { subject: "", body: "" };

  function patchDraft(key: CoachEmailTemplateKey, patch: Partial<{ subject: string; body: string }>) {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? { subject: "", body: "" }), ...patch },
    }));
  }

  function resetActiveToDefault() {
    if (!payload || !activeMeta) return;
    patchDraft(activeKey, {
      subject: activeMeta.default.subject,
      body: activeMeta.default.body,
    });
  }

  async function save() {
    if (!payload) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const settings: CoachEmailSettings = {
        version: 1,
        templates: {},
      };
      for (const template of payload.templates) {
        const draft = drafts[template.key] ?? templateDraft(payload, template.key);
        settings.templates[template.key] = {
          subject: draft.subject,
          body: draft.body,
        };
      }
      const data = await saveCoachEmails(settings);
      setPayload(data);
      setMessage("Email templates saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save email templates.");
    } finally {
      setBusy(false);
    }
  }

  if (!payload) {
    return error ? <p className="error">{error}</p> : <p className="muted">Loading…</p>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Emails</h1>
          <p>
            Personalise automated emails sent to your clients and billing reminders. Links use your
            portal URL{payload.portalUrl ? `: ${payload.portalUrl}` : "."}
          </p>
        </div>
        <button type="button" className="btn" disabled={busy} onClick={() => void save()}>
          {busy ? "Saving…" : "Save all templates"}
        </button>
      </div>

      {error ? <p className="error">{error}</p> : null}
      {message ? <p className="muted">{message}</p> : null}

      <div className="panel" style={{ marginBottom: "1.25rem" }}>
        <div className="panel-body">
          <div className="tabs" role="tablist">
            {payload.templates.map((template) => (
              <button
                key={template.key}
                type="button"
                role="tab"
                className={`tab${activeKey === template.key ? " active" : ""}`}
                onClick={() => setActiveKey(template.key)}
              >
                {template.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeMeta ? (
        <div className="panel">
          <div className="panel-body">
            <p className="muted">{activeMeta.description}</p>

            <div className="field">
              <label htmlFor="email-subject">Subject</label>
              <input
                id="email-subject"
                value={activeDraft.subject}
                onChange={(e) => patchDraft(activeKey, { subject: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="email-body">Email body</label>
              <textarea
                id="email-body"
                rows={14}
                value={activeDraft.body}
                onChange={(e) => patchDraft(activeKey, { body: e.target.value })}
              />
            </div>

            <p className="muted">
              Placeholders:{" "}
              {activeMeta.placeholders.map((p) => `{{${p}}}`).join(", ")}
            </p>

            <div className="actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={resetActiveToDefault}
              >
                Reset this template to default
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
