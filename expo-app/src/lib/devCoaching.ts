import AsyncStorage from "@react-native-async-storage/async-storage";
import type { AuthUser, MemberCoachingInfo } from "./authTypes";

const ENABLED_KEY = "gymTrackerDevCoachingEnabled";
const COACHED_KEY = "gymTrackerDevCoachingSimulateCoached";
const MANAGES_KEY = "gymTrackerDevCoachingSimulateManages";

export interface DevCoachingSettings {
  enabled: boolean;
  simulateCoached: boolean;
  simulateCoachManagesPlans: boolean;
}

const DEFAULT_SETTINGS: DevCoachingSettings = {
  enabled: false,
  simulateCoached: false,
  simulateCoachManagesPlans: true,
};

export async function loadDevCoaching(): Promise<DevCoachingSettings> {
  try {
    const enabled = (await AsyncStorage.getItem(ENABLED_KEY)) === "1";
    if (!enabled) return { ...DEFAULT_SETTINGS };
    const simulateCoached = (await AsyncStorage.getItem(COACHED_KEY)) === "1";
    const managesRaw = await AsyncStorage.getItem(MANAGES_KEY);
    const simulateCoachManagesPlans = managesRaw === null ? true : managesRaw === "1";
    return { enabled: true, simulateCoached, simulateCoachManagesPlans };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveDevCoaching(settings: DevCoachingSettings): Promise<void> {
  try {
    if (settings.enabled) {
      await AsyncStorage.setItem(ENABLED_KEY, "1");
      await AsyncStorage.setItem(COACHED_KEY, settings.simulateCoached ? "1" : "0");
      await AsyncStorage.setItem(
        MANAGES_KEY,
        settings.simulateCoachManagesPlans ? "1" : "0"
      );
    } else {
      await AsyncStorage.removeItem(ENABLED_KEY);
      await AsyncStorage.removeItem(COACHED_KEY);
      await AsyncStorage.removeItem(MANAGES_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function applyDevCoachingOverlay(
  user: AuthUser,
  settings: DevCoachingSettings
): AuthUser {
  if (!settings.enabled) return user;

  const coaching: MemberCoachingInfo = settings.simulateCoached
    ? {
        isCoached: true,
        coachManagesPlans: settings.simulateCoachManagesPlans,
        coachDisplayName: "Test Coach",
      }
    : {
        isCoached: false,
        coachManagesPlans: false,
        coachDisplayName: null,
      };

  return { ...user, coaching };
}

export async function statusText(settings: DevCoachingSettings): Promise<string> {
  if (!settings.enabled) {
    return "Coaching override is off — using your real coach link from the server.";
  }
  if (settings.simulateCoached) {
    const lock = settings.simulateCoachManagesPlans
      ? "Coach manages plans (locked)."
      : "Coach linked but you can still edit plans.";
    return `Simulating coached member. ${lock}`;
  }
  return "Simulating no coach — full self-serve editing.";
}
