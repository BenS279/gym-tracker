import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY_PREFIX = "yourpt_onboarding_complete";

function onboardingKey(userId: string): string {
  return `${ONBOARDING_KEY_PREFIX}:${userId}`;
}

export async function hasCompletedOnboarding(userId: string): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(onboardingKey(userId));
    return value === "1";
  } catch {
    return false;
  }
}

export async function markOnboardingComplete(userId: string): Promise<void> {
  await AsyncStorage.setItem(onboardingKey(userId), "1");
}

export async function clearOnboardingFlag(userId: string): Promise<void> {
  await AsyncStorage.removeItem(onboardingKey(userId));
}
