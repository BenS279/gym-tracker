import { useEffect, useState } from "react";
import { normalizeHex } from "../../lib/themeColors";

type Props = {
  label: string;
  value: string;
  defaultPreview: string;
  hint?: string;
  onChange: (hex: string) => void;
};

export function ThemeColorField({ label, value, defaultPreview, hint, onChange }: Props) {
  const normalized = normalizeHex(value);
  const preview = normalized || defaultPreview;
  const [text, setText] = useState(value);
  const [error, setError] = useState("");

  useEffect(() => {
    setText(value);
    setError("");
  }, [value]);

  function applyHex(hex: string) {
    onChange(hex);
    setText(hex);
    setError("");
  }

  function handleTextBlur() {
    const trimmed = text.trim();
    if (!trimmed) {
      applyHex("");
      return;
    }
    const hex = normalizeHex(trimmed);
    if (!hex) {
      setError("Enter a valid hex colour, e.g. #8b5cf6");
      return;
    }
    applyHex(hex);
  }

  return (
    <div className="field">
      <label>{label}</label>
      <div className="client-app-color-field">
        <input
          type="color"
          className="client-app-color-input"
          value={preview}
          aria-label={`${label} picker`}
          onChange={(e) => {
            const hex = normalizeHex(e.target.value);
            if (hex) applyHex(hex);
          }}
        />
        <input
          type="text"
          className="client-app-color-hex"
          value={text}
          placeholder={`Default (${defaultPreview})`}
          spellCheck={false}
          onChange={(e) => setText(e.target.value)}
          onBlur={handleTextBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
        {normalized ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => applyHex("")}>
            Reset to default
          </button>
        ) : null}
        <span
          className="client-app-color-preview-swatch"
          style={{ background: preview }}
          title="Preview"
        />
      </div>
      {hint ? (
        <p className="muted" style={{ marginTop: "0.35rem" }}>
          {hint}
        </p>
      ) : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
