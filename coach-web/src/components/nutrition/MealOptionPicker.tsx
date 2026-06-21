import {
  hasAlternative,
  mealOptionChoices,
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

  if (!hasAlternative(meal)) {
    return <h4 className="nu-meal-title">{primaryLabel}</h4>;
  }

  const choices = mealOptionChoices(meal);

  return (
    <div className="nu-meal-option-picker" role="group" aria-label="Meal option">
      {choices.map(({ key, label }) => (
        <button
          key={key === "primary" ? "primary" : `alt-${key}`}
          type="button"
          className={`nu-meal-option-segment${active === key ? " is-active" : ""}`}
          aria-pressed={active === key}
          onClick={() => onSelectOption(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
