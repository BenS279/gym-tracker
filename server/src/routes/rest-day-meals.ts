import { syncRestMealsToCoachingRoadmap } from "../services/roadmap-sync.js";
import { createDayMealsRoutes } from "./day-meals-routes.js";

export const restDayMealsRoutes = createDayMealsRoutes({
  table: "rest_day_meals",
  syncToRoadmap: syncRestMealsToCoachingRoadmap,
  mealPlanKind: "rest",
});
