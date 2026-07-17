import { useCallback, useEffect, useState } from "react";
import {
  DAILY_FIELD_INPUT_TYPES,
  WEEKLY_FIELD_INPUT_TYPES,
  createCustomField,
  FIELD_TYPE_LABELS,
  fieldShowsPlaceholder,
  fieldsToPayload,
  getDefaultFields,
  getDefaultWeeklyFields,
  isCustomField,
  isLockedDailyField,
  isValidFieldType,
  MAX_CUSTOM_FIELDS,
  normalizeFields,
  type FormField,
} from "../../lib/checkInForm";
import { CheckInFormPreview } from "./CheckInFormPreview";

interface CheckInFormEditorProps {
  formKind: "daily" | "weekly";
  title: string;
  previewSubtitle: string;
  loadFields: () => Promise<{ fields: unknown }>;
  saveFields: (payload: { fields: Record<string, unknown>[] }) => Promise<{ fields: unknown }>;
}

export function CheckInFormEditor({
  formKind,
  title,
  previewSubtitle,
  loadFields,
  saveFields,
}: CheckInFormEditorProps) {
  const weekly = formKind === "weekly";
  const fieldTypes = weekly ? WEEKLY_FIELD_INPUT_TYPES : DAILY_FIELD_INPUT_TYPES;
  const [fields, setFields] = useState<FormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const res = await loadFields();
      setFields(normalizeFields(res.fields, weekly));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load form.");
      setFields(weekly ? getDefaultWeeklyFields() : getDefaultFields());
    } finally {
      setLoading(false);
    }
  }, [loadFields, weekly]);

  useEffect(() => {
    void load();
  }, [load]);

  function updateField(index: number, patch: Partial<FormField>) {
    setFields((prev) => {
      const next = prev.slice();
      const current = next[index];
      if (!current || (!weekly && isLockedDailyField(current))) return prev;
      if (patch.type && isValidFieldType(patch.type, weekly)) {
        next[index] = { ...current, ...patch, type: patch.type };
      } else {
        next[index] = { ...current, ...patch };
      }
      return next;
    });
  }

  function moveField(index: number, direction: -1 | 1) {
    const field = fields[index];
    if (field && !weekly && isLockedDailyField(field)) return;
    const target = index + direction;
    if (target < 0 || target >= fields.length) return;
    const targetField = fields[target];
    if (targetField && !weekly && isLockedDailyField(targetField)) return;
    const copy = fields.slice();
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFields(copy.map((field, order) => ({ ...field, order })));
  }

  function deleteField(index: number) {
    const field = fields[index];
    if (!field || !isCustomField(field)) return;
    if (!window.confirm(`Remove "${field.label}" from this form?`)) return;
    setFields((prev) =>
      prev.filter((_, i) => i !== index).map((f, order) => ({ ...f, order }))
    );
    setMessage("Field removed. Save form to apply.");
    setError("");
  }

  function addField() {
    const customCount = fields.filter(isCustomField).length;
    if (customCount >= MAX_CUSTOM_FIELDS) {
      setError(`Maximum of ${MAX_CUSTOM_FIELDS} custom fields.`);
      setMessage("");
      return;
    }
    const existingKeys = new Set(fields.map((f) => f.key));
    setFields((prev) => [
      ...prev,
      createCustomField({ label: "New field", type: "text" }, existingKeys),
    ]);
    setMessage("New field added. Set its label and type, then save.");
    setError("");
  }

  function resetDefaults() {
    setFields(weekly ? getDefaultWeeklyFields() : getDefaultFields());
    setMessage("Reset to defaults. Save form to apply.");
    setError("");
  }

  async function save() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await saveFields({ fields: fieldsToPayload(fields) });
      setFields(normalizeFields(res.fields, weekly));
      setMessage(`${title} saved for all clients.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save form.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="empty-state">Loading {title.toLowerCase()}…</div>;
  }

  return (
    <div className="dashboard-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
      <section className="panel">
        <div className="panel-header" style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
          <h2>{title}</h2>
          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addField}>
              Add field
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetDefaults}>
              Reset defaults
            </button>
            <button type="button" className="btn btn-sm" disabled={saving} onClick={() => void save()}>
              {saving ? "Saving…" : "Save form"}
            </button>
          </div>
        </div>
        <div className="panel-body">
          <p className="muted" style={{ marginTop: 0, fontSize: "0.8125rem" }}>
            One shared form for every client on your roster. Coached clients cannot edit these in
            their app settings.
            {!weekly ? (
              <>
                {" "}
                Bodyweight, Steps, Cardio completed, and Trained today are fixed — they power weekly
                progress and cannot be changed.
              </>
            ) : null}
          </p>
          <div className="table-wrap">
            <table className="data-table form-editor-table">
              <thead>
                <tr>
                  <th>Label</th>
                  <th>Input type</th>
                  <th>Placeholder</th>
                  <th>Show</th>
                  <th>Order</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((field, idx) => {
                  const locked = !weekly && isLockedDailyField(field);
                  return (
                  <tr key={field.key} className={locked ? "form-editor-row-locked" : undefined}>
                    <td>
                      {locked ? (
                        <span title="Fixed field">{field.label}</span>
                      ) : (
                        <input
                          className="form-inline-input"
                          value={field.label}
                          onChange={(e) => updateField(idx, { label: e.target.value })}
                        />
                      )}
                    </td>
                    <td>
                      {locked ? (
                        <span className="muted">{FIELD_TYPE_LABELS[field.type]}</span>
                      ) : (
                        <select
                          className="form-inline-input"
                          value={field.type}
                          onChange={(e) =>
                            updateField(idx, { type: e.target.value as FormField["type"] })
                          }
                        >
                          {fieldTypes.map((t) => (
                            <option key={t} value={t}>
                              {FIELD_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>
                      {locked ? (
                        <span className="muted">{field.placeholder || "—"}</span>
                      ) : fieldShowsPlaceholder(field.type) ? (
                        <input
                          className="form-inline-input"
                          value={field.placeholder || ""}
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                        />
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={field.enabled}
                        disabled={locked}
                        onChange={(e) => updateField(idx, { enabled: e.target.checked })}
                      />
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "0.25rem" }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={locked || idx === 0}
                          onClick={() => moveField(idx, -1)}
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={locked || idx === fields.length - 1}
                          onClick={() => moveField(idx, 1)}
                        >
                          Down
                        </button>
                        {isCustomField(field) ? (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => deleteField(idx)}
                          >
                            Delete
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {message ? (
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.75rem" }}>
              {message}
            </p>
          ) : null}
          {error ? <p className="error">{error}</p> : null}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Preview</h2>
        </div>
        <div className="panel-body">
          <CheckInFormPreview fields={fields} title={title} subtitle={previewSubtitle} />
        </div>
      </section>
    </div>
  );
}
