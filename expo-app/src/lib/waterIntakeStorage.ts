import AsyncStorage from "@react-native-async-storage/async-storage";

const STORAGE_PREFIX = "gymTracker.waterIntake";

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function storageKey(date: string): string {
  return `${STORAGE_PREFIX}.${date}`;
}

export async function getWaterGlasses(date = todayISO()): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(date));
    if (!raw) return 0;
    const value = parseInt(raw, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export async function setWaterGlasses(count: number, date = todayISO()): Promise<void> {
  const safe = Math.max(0, Math.min(99, Math.round(count)));
  await AsyncStorage.setItem(storageKey(date), String(safe));
}

export const DEFAULT_WATER_GOAL_GLASSES = 8;
