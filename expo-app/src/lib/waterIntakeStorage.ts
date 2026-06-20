import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_PREFIX = "gymTracker.waterIntake";

export const WATER_STEP_LITERS = 0.5;
export const DEFAULT_WATER_GOAL_LITERS = 4.5;
export const MAX_WATER_LITERS = 4.5;

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function storageKey(date: string): string {
  return `${STORAGE_PREFIX}.${date}`;
}

function stepsFromLiters(liters: number): number {
  return Math.round(liters / WATER_STEP_LITERS);
}

export function clampWaterLiters(liters: number): number {
  const maxSteps = stepsFromLiters(MAX_WATER_LITERS);
  const steps = Math.max(0, Math.min(maxSteps, stepsFromLiters(liters)));
  return steps * WATER_STEP_LITERS;
}

export function formatWaterLiters(liters: number): string {
  const value = clampWaterLiters(liters);
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export async function getWaterLiters(date = todayISO()): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(date));
    if (!raw) return 0;
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) return 0;
    return clampWaterLiters(value);
  } catch {
    return 0;
  }
}

export async function setWaterLiters(liters: number, date = todayISO()): Promise<void> {
  const safe = clampWaterLiters(liters);
  await AsyncStorage.setItem(storageKey(date), String(safe));
}
