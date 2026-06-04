import { useState } from "react";
import type { MealPlanDay } from "../../lib/nutrition/mealPlanDay";
import { ClientMealPlanEditor } from "./ClientMealPlanEditor";

type Props = {
  clientId: string;
};

export function ClientNutritionPanel({ clientId }: Props) {
  const [planDay, setPlanDay] = useState<MealPlanDay>("training");

  return (
    <div className="panel">
      <div className="panel-body">
        <div className="tabs nu-section-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className={`tab${planDay === "training" ? " active" : ""}`}
            onClick={() => setPlanDay("training")}
          >
            Training meals
          </button>
          <button
            type="button"
            role="tab"
            className={`tab${planDay === "rest" ? " active" : ""}`}
            onClick={() => setPlanDay("rest")}
          >
            Rest meals
          </button>
        </div>

        <ClientMealPlanEditor clientId={clientId} planDay={planDay} />
      </div>
    </div>
  );
}
