import type { MealTemplate } from "../../lib/nutrition/mealTemplates";
import { templateSummary } from "../../lib/nutrition/mealTemplates";

interface MealTemplatePickerModalProps {
  open: boolean;
  templates: MealTemplate[];
  mealSlotLabel?: string;
  onSelect: (template: MealTemplate) => void;
  onClose: () => void;
}

export function MealTemplatePickerModal({
  open,
  templates,
  mealSlotLabel,
  onSelect,
  onClose,
}: MealTemplatePickerModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card template-picker-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Load meal template</h2>
        {mealSlotLabel ? (
          <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
            Apply to {mealSlotLabel}
          </p>
        ) : null}
        <p className="muted" style={{ fontSize: "0.8125rem" }}>
          Templates are saved to your coach library and can be reused across clients.
        </p>

        {templates.length === 0 ? (
          <div className="template-picker-empty">No meal templates yet. Save a meal as a template first.</div>
        ) : (
          <div className="template-picker-list">
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                className="template-picker-row"
                onClick={() => onSelect(template)}
              >
                <span className="template-picker-row-title">{template.name}</span>
                <span className="template-picker-row-meta">{templateSummary(template)}</span>
              </button>
            ))}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "1rem" }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
