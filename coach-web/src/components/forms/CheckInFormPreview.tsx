import type { FormField } from "../../lib/checkInForm";
import { enabledFields } from "../../lib/checkInForm";

interface CheckInFormPreviewProps {
  fields: FormField[];
  title: string;
  subtitle?: string;
}

export function CheckInFormPreview({ fields, title, subtitle }: CheckInFormPreviewProps) {
  const active = enabledFields(fields);

  return (
    <div className="form-builder-preview">
      <h3 style={{ margin: "0 0 0.35rem", fontSize: "1rem" }}>{title}</h3>
      {subtitle ? (
        <p className="muted" style={{ marginTop: 0, fontSize: "0.8125rem" }}>
          {subtitle}
        </p>
      ) : null}
      {active.length === 0 ? (
        <p className="muted" style={{ fontSize: "0.875rem" }}>
          No fields are enabled. Enable at least one field for clients to see on the form.
        </p>
      ) : (
        <div className="form-preview-fields">
          {active.map((field) => (
            <div key={field.key} className="form-preview-field">
              <label>{field.label}</label>
              {field.type === "toggle" ? (
                <div className="form-preview-toggle">
                  <span className="badge muted">Yes</span>
                  <span className="badge muted">No</span>
                </div>
              ) : field.type === "scale" ? (
                <div className="form-preview-scale">
                  {Array.from({ length: 10 }, (_, i) => (
                    <span key={i + 1} className="scale-chip">
                      {i + 1}
                    </span>
                  ))}
                </div>
              ) : field.type === "photos" ? (
                <div className="photo-placeholder">Upload photo</div>
              ) : field.type === "textarea" ? (
                <textarea
                  readOnly
                  placeholder={field.placeholder || ""}
                  rows={3}
                  style={{ resize: "vertical" }}
                />
              ) : (
                <input
                  readOnly
                  type={field.type === "number" ? "number" : "text"}
                  placeholder={field.placeholder || ""}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
