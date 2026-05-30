import { syncTrainingMealsToCoachingRoadmap } from "../services/roadmap-sync.js";
import { createDayMealsRoutes } from "./day-meals-routes.js";

export const trainingDayMealsRoutes = createDayMealsRoutes({
  table: "training_day_meals",
  syncToRoadmap: syncTrainingMealsToCoachingRoadmap,
  mealPlanKind: "training",
});
