import { FormEvent, useEffect, useState } from "react";

interface SaveTemplateNameModalProps {
  open: boolean;
  title: string;
  description?: string;
  defaultName: string;
  busy?: boolean;
  onClose: () => void;
  onSave: (name: string) => void | Promise<void>;
}

export function SaveTemplateNameModal({
  open,
  title,
  description,
  defaultName,
  busy = false,
  onClose,
  onSave,
}: SaveTemplateNameModalProps) {
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    if (open) setName(defaultName);
  }, [open, defaultName]);

  if (!open) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    await onSave(trimmed);
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => void onSubmit(e)}
      >
        <h2>{title}</h2>
        {description ? (
          <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
            {description}
          </p>
        ) : null}
        <div className="field">
          <label htmlFor="template-name">Template name</label>
          <input
            id="template-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            maxLength={80}
          />
        </div>
        <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn" disabled={busy || !name.trim()}>
            {busy ? "Saving…" : "Save template"}
          </button>
        </div>
      </form>
    </div>
  );
}
