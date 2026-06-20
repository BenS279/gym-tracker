import type { MealPlanDay } from "../../lib/nutrition/mealPlanDay";
import {
  dayTemplateSummary,
  dayTemplatesForPlanDay,
  type NutritionDayTemplate,
} from "../../lib/nutrition/nutritionDayTemplates";
import { MEAL_PLAN_DAY_LABELS } from "../../lib/nutrition/mealPlanDay";

interface NutritionDayTemplatePickerModalProps {
  open: boolean;
  planDay: MealPlanDay;
  templates: NutritionDayTemplate[];
  onSelect: (template: NutritionDayTemplate) => void;
  onClose: () => void;
}

export function NutritionDayTemplatePickerModal({
  open,
  planDay,
  templates,
  onSelect,
  onClose,
}: NutritionDayTemplatePickerModalProps) {
  if (!open) return null;

  const filtered = dayTemplatesForPlanDay(templates, planDay);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card template-picker-modal" onClick={(e) => e.stopPropagation()}>
        <h2>Load day template</h2>
        <p className="muted" style={{ marginTop: 0, fontSize: "0.875rem" }}>
          Replace the current {MEAL_PLAN_DAY_LABELS[planDay].toLowerCase()} with a saved template.
        </p>
        <p className="muted" style={{ fontSize: "0.8125rem" }}>
          This updates the editor only — tap Save all meals when you are ready to apply it to the
          client.
        </p>

        {filtered.length === 0 ? (
          <div className="template-picker-empty">
            No {MEAL_PLAN_DAY_LABELS[planDay].toLowerCase()} templates yet. Save the current day as
            a template first.
          </div>
        ) : (
          <div className="template-picker-list">
            {filtered.map((template) => (
              <button
                key={template.id}
                type="button"
                className="template-picker-row"
                onClick={() => onSelect(template)}
              >
                <span className="template-picker-row-title">{template.name}</span>
                <span className="template-picker-row-meta">{dayTemplateSummary(template)}</span>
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
