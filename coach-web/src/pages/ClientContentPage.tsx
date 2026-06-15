import { useCallback, useEffect, useState } from "react";
import {
  createCoachChallenge,
  deleteCoachChallenge,
  fetchCoachChallenges,
  fetchCoachResources,
  saveCoachResources,
  updateCoachChallenge,
} from "../api";

interface CoachChallenge {
  id: number;
  title: string;
  description: string | null;
  goalType: string;
  goalTarget: number;
  startDate: string;
  endDate: string;
  active: boolean;
  participantCount: number;
}

interface CoachResource {
  id: string;
  title: string;
  description: string | null;
  url: string;
  kind: "link" | "document";
}

function newResourceId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `res_${rand}`;
}

export function ClientContentPage() {
  const [tab, setTab] = useState<"challenges" | "resources">("challenges");
  const [challenges, setChallenges] = useState<CoachChallenge[]>([]);
  const [resources, setResources] = useState<CoachResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [challengeForm, setChallengeForm] = useState({
    title: "",
    description: "",
    goalTarget: "7",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ch, res] = await Promise.all([fetchCoachChallenges(), fetchCoachResources()]);
      setChallenges(ch.challenges);
      setResources(res.resources);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load client content.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createChallenge(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await createCoachChallenge({
        title: challengeForm.title,
        description: challengeForm.description || null,
        goalTarget: Number(challengeForm.goalTarget),
        startDate: challengeForm.startDate,
        endDate: challengeForm.endDate,
      });
      setChallengeForm((f) => ({ ...f, title: "", description: "" }));
      const ch = await fetchCoachChallenges();
      setChallenges(ch.challenges);
      setMessage("Challenge created. Clients can join from their Challenges module.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create challenge.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleChallenge(challenge: CoachChallenge) {
    setSaving(true);
    setError("");
    try {
      const updated = await updateCoachChallenge(challenge.id, { active: !challenge.active });
      setChallenges(updated.challenges);
      setMessage(challenge.active ? "Challenge deactivated." : "Challenge reactivated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update challenge.");
    } finally {
      setSaving(false);
    }
  }

  async function removeChallenge(id: number) {
    if (!confirm("Delete this challenge? Enrolled clients will lose their progress.")) return;
    setSaving(true);
    setError("");
    try {
      const updated = await deleteCoachChallenge(id);
      setChallenges(updated.challenges);
      setMessage("Challenge deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete challenge.");
    } finally {
      setSaving(false);
    }
  }

  function updateResource(index: number, patch: Partial<CoachResource>) {
    setResources((prev) => {
      const next = prev.slice();
      next[index] = { ...next[index], ...patch };
      return next;
    });
  }

  function addResource() {
    setResources((prev) => [
      ...prev,
      { id: newResourceId(), title: "", description: "", url: "", kind: "link" },
    ]);
  }

  function deleteResource(index: number) {
    setResources((prev) => prev.filter((_, i) => i !== index));
  }

  async function saveResources() {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const cleaned = resources
        .map((r) => ({
          ...r,
          title: r.title.trim(),
          url: r.url.trim(),
          description: r.description?.trim() || null,
        }))
        .filter((r) => r.title && r.url);
      const saved = await saveCoachResources(cleaned);
      setResources(saved.resources);
      setMessage("Resources saved. Clients see them in their Resources module.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save resources.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Client content</h1>
          <p>Challenges and resources shown in your clients&apos; member app</p>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: "1.25rem" }}>
        <button
          type="button"
          className={tab === "challenges" ? "tab active" : "tab"}
          onClick={() => setTab("challenges")}
        >
          Challenges
        </button>
        <button
          type="button"
          className={tab === "resources" ? "tab active" : "tab"}
          onClick={() => setTab("resources")}
        >
          Resources
        </button>
      </div>

      {message ? <p className="muted" style={{ marginBottom: "0.75rem" }}>{message}</p> : null}
      {error ? (
        <p className="error" style={{ marginBottom: "0.75rem" }}>
          {error}{" "}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </p>
      ) : null}

      {loading ? (
        <div className="empty-state">Loading…</div>
      ) : tab === "challenges" ? (
        <div className="settings-grid" style={{ gap: "1.5rem" }}>
          <div className="panel">
            <div className="panel-body">
              <h3 style={{ marginTop: 0 }}>Create challenge</h3>
              <form className="settings-grid" onSubmit={(e) => void createChallenge(e)}>
                <div className="field">
                  <label htmlFor="ch-title">Title</label>
                  <input
                    id="ch-title"
                    className="input"
                    value={challengeForm.title}
                    onChange={(e) => setChallengeForm((f) => ({ ...f, title: e.target.value }))}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="ch-desc">Description (optional)</label>
                  <textarea
                    id="ch-desc"
                    className="input"
                    rows={2}
                    value={challengeForm.description}
                    onChange={(e) =>
                      setChallengeForm((f) => ({ ...f, description: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="ch-goal">Check-in goal</label>
                  <input
                    id="ch-goal"
                    className="input"
                    type="number"
                    min={1}
                    max={365}
                    value={challengeForm.goalTarget}
                    onChange={(e) =>
                      setChallengeForm((f) => ({ ...f, goalTarget: e.target.value }))
                    }
                  />
                </div>
                <div className="field-row">
                  <div className="field">
                    <label htmlFor="ch-start">Start date</label>
                    <input
                      id="ch-start"
                      className="input"
                      type="date"
                      value={challengeForm.startDate}
                      onChange={(e) =>
                        setChallengeForm((f) => ({ ...f, startDate: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="ch-end">End date</label>
                    <input
                      id="ch-end"
                      className="input"
                      type="date"
                      value={challengeForm.endDate}
                      onChange={(e) =>
                        setChallengeForm((f) => ({ ...f, endDate: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <button type="submit" className="btn" disabled={saving}>
                  {saving ? "Creating…" : "Create challenge"}
                </button>
              </form>
            </div>
          </div>

          <div className="panel">
            <div className="panel-body">
              <h3 style={{ marginTop: 0 }}>Your challenges</h3>
              {challenges.length === 0 ? (
                <p className="muted">No challenges yet. Create one to motivate clients.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Dates</th>
                        <th>Goal</th>
                        <th>Joined</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {challenges.map((c) => (
                        <tr key={c.id}>
                          <td>{c.title}</td>
                          <td>
                            {c.startDate} – {c.endDate}
                          </td>
                          <td>{c.goalTarget} check-ins</td>
                          <td>{c.participantCount}</td>
                          <td>{c.active ? "Active" : "Inactive"}</td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => void toggleChallenge(c)}
                              disabled={saving}
                            >
                              {c.active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => void removeChallenge(c.id)}
                              disabled={saving}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="panel">
          <div className="panel-body">
            <p className="muted" style={{ marginTop: 0 }}>
              Links and documents for clients. Enable the Resources module in Client app to show
              this list.
            </p>
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
              <button type="button" className="btn btn-secondary" onClick={addResource}>
                Add resource
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void saveResources()}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save resources"}
              </button>
            </div>
            {resources.length === 0 ? (
              <p className="muted">No resources yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>URL</th>
                      <th>Kind</th>
                      <th>Description</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {resources.map((r, idx) => (
                      <tr key={r.id}>
                        <td>
                          <input
                            className="input"
                            value={r.title}
                            placeholder="Title"
                            onChange={(e) => updateResource(idx, { title: e.target.value })}
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            value={r.url}
                            placeholder="https://…"
                            onChange={(e) => updateResource(idx, { url: e.target.value })}
                          />
                        </td>
                        <td>
                          <select
                            className="input"
                            value={r.kind}
                            onChange={(e) =>
                              updateResource(idx, {
                                kind: e.target.value as "link" | "document",
                              })
                            }
                          >
                            <option value="link">Link</option>
                            <option value="document">Document</option>
                          </select>
                        </td>
                        <td>
                          <input
                            className="input"
                            value={r.description ?? ""}
                            placeholder="Optional"
                            onChange={(e) =>
                              updateResource(idx, { description: e.target.value })
                            }
                          />
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => deleteResource(idx)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
