import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  fetchWorkoutPreferences,
  saveWorkoutPreferences,
  type WorkoutPreferences,
} from "../lib/workout";
import {
  normalizeBodyweightUnit,
  normalizeWeightUnit,
  type BodyweightUnit,
  type WeightUnit,
} from "../lib/units";
import { useAuth } from "./AuthContext";

interface UnitsContextValue {
  weightUnit: WeightUnit;
  bodyweightUnit: BodyweightUnit;
  loading: boolean;
  refreshUnits: () => Promise<void>;
  saveUnits: (prefs: Partial<Pick<WorkoutPreferences, "weightUnit" | "bodyweightUnit">>) => Promise<void>;
}

const UnitsContext = createContext<UnitsContextValue | null>(null);

export function UnitsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [bodyweightUnit, setBodyweightUnit] = useState<BodyweightUnit>("kg");
  const [loading, setLoading] = useState(true);

  const refreshUnits = useCallback(async () => {
    if (!user) {
      setWeightUnit("kg");
      setBodyweightUnit("kg");
      return;
    }
    const data = await fetchWorkoutPreferences();
    setWeightUnit(normalizeWeightUnit(data.preferences.weightUnit));
    setBodyweightUnit(normalizeBodyweightUnit(data.preferences.bodyweightUnit));
  }, [user]);

  useEffect(() => {
    if (!user) {
      setWeightUnit("kg");
      setBodyweightUnit("kg");
      setLoading(false);
      return;
    }
    setLoading(true);
    refreshUnits()
      .catch(() => {
        setWeightUnit("kg");
        setBodyweightUnit("kg");
      })
      .finally(() => setLoading(false));
  }, [user, refreshUnits]);

  const saveUnits = useCallback(
    async (prefs: Partial<Pick<WorkoutPreferences, "weightUnit" | "bodyweightUnit">>) => {
      await saveWorkoutPreferences(prefs);
      if (prefs.weightUnit != null) {
        setWeightUnit(normalizeWeightUnit(prefs.weightUnit));
      }
      if (prefs.bodyweightUnit != null) {
        setBodyweightUnit(normalizeBodyweightUnit(prefs.bodyweightUnit));
      }
    },
    []
  );

  const value = useMemo(
    () => ({ weightUnit, bodyweightUnit, loading, refreshUnits, saveUnits }),
    [weightUnit, bodyweightUnit, loading, refreshUnits, saveUnits]
  );

  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export function useUnits(): UnitsContextValue {
  const ctx = useContext(UnitsContext);
  if (!ctx) {
    throw new Error("useUnits must be used within UnitsProvider");
  }
  return ctx;
}
