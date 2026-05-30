import AsyncStorage from "@react-native-async-storage/async-storage";
import { toISO } from "./date";

const STORAGE_KEY = "gymTrackerDevDate";
const ENABLED_KEY = "gymTrackerDevModeEnabled";

function isValidDate(iso: unknown): iso is string {
  return typeof iso === "string" && /^\d{4}-\d{2}-\d{2}$/.test(iso);
}

export function realTodayISO(): string {
  return toISO(new Date());
}

export async function isEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ENABLED_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function setEnabled(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await AsyncStorage.setItem(ENABLED_KEY, "1");
    } else {
      await AsyncStorage.removeItem(ENABLED_KEY);
    }
  } catch {
    /* ignore */
  }
}

export async function getStoredOverride(): Promise<string | null> {
  try {
    const v = await AsyncStorage.getItem(STORAGE_KEY);
    return isValidDate(v) ? v : null;
  } catch {
    return null;
  }
}

export async function getOverride(): Promise<string | null> {
  if (!(await isEnabled())) return null;
  return getStoredOverride();
}

export async function setOverride(iso: string | null): Promise<void> {
  if (!(await isEnabled())) return;
  try {
    if (iso && isValidDate(iso)) {
      await AsyncStorage.setItem(STORAGE_KEY, iso);
    } else {
      await AsyncStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* ignore */
  }
}

export async function clearOverride(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export async function isSimulating(): Promise<boolean> {
  const enabled = await isEnabled();
  const stored = await getStoredOverride();
  return enabled && stored != null;
}

export async function todayISO(): Promise<string> {
  const override = await getOverride();
  return override ?? realTodayISO();
}

export async function withFetchHeaders(
  headers: Record<string, string> = {}
): Promise<Record<string, string>> {
  const out = { ...headers };
  if (await isSimulating()) {
    const stored = await getStoredOverride();
    if (stored) {
      out["X-Dev-Date"] = stored;
    }
  }
  return out;
}

export async function statusText(): Promise<string> {
  if (!(await isEnabled())) {
    return "Developer mode is off.";
  }
  const stored = await getStoredOverride();
  if (stored) {
    return `Simulating ${stored} (real date: ${realTodayISO()})`;
  }
  return "Developer mode on — using real date until you apply a simulated date.";
}
