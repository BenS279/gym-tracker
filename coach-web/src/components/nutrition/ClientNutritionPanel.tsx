import { useState } from "react";
import type { MealPlanDay } from "../../lib/nutrition/mealPlanDay";
import { ClientMealPlanEditor } from "./ClientMealPlanEditor";
import { ClientRoadmapEditor } from "./ClientRoadmapEditor";

type Section = "training" | "rest" | "roadmap";

type Props = {
  clientId: string;
};

export function ClientNutritionPanel({ clientId }: Props) {
  const [section, setSection] = useState<Section>("training");

  return (
    <div className="panel">
      <div className="panel-body">
        <div className="tabs nu-section-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            className={`tab${section === "training" ? " active" : ""}`}
            onClick={() => setSection("training")}
          >
            Training meals
          </button>
          <button
            type="button"
            role="tab"
            className={`tab${section === "rest" ? " active" : ""}`}
            onClick={() => setSection("rest")}
          >
            Rest meals
          </button>
          <button
            type="button"
            role="tab"
            className={`tab${section === "roadmap" ? " active" : ""}`}
            onClick={() => setSection("roadmap")}
          >
            Roadmap
          </button>
        </div>

        {section === "roadmap" ? (
          <ClientRoadmapEditor clientId={clientId} />
        ) : (
          <ClientMealPlanEditor
            clientId={clientId}
            planDay={section as MealPlanDay}
          />
        )}
      </div>
    </div>
  );
}
