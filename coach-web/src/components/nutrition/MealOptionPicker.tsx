import {
  hasAlternative,
  resolveActiveOption,
  type MealOptionKey,
  type MealWithOptions,
} from "../../lib/nutrition/mealVariants";

interface MealOptionPickerProps {
  meal: MealWithOptions;
  onSelectOption: (option: MealOptionKey) => void;
}

export function MealOptionPicker({ meal, onSelectOption }: MealOptionPickerProps) {
  const active = resolveActiveOption(meal);
  const primaryLabel = meal.name;
  const altLabel = meal.alternative?.name ?? "Alternative";

  if (!hasAlternative(meal)) {
    return <h4 className="nu-meal-title">{primaryLabel}</h4>;
  }

  return (
    <div className="nu-meal-option-picker" role="group" aria-label="Meal option">
      <button
        type="button"
        className={`nu-meal-option-segment${active === "primary" ? " is-active" : ""}`}
        aria-pressed={active === "primary"}
        onClick={() => onSelectOption("primary")}
      >
        {primaryLabel}
      </button>
      <button
        type="button"
        className={`nu-meal-option-segment${active === "alternative" ? " is-active" : ""}`}
        aria-pressed={active === "alternative"}
        onClick={() => onSelectOption("alternative")}
      >
        {altLabel}
      </button>
    </div>
  );
}
