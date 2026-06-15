import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY = "yourpt_onboarding_complete";

export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_KEY);
    return value === "1";
  } catch {
    return false;
  }
}

export async function markOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_KEY, "1");
}

export async function clearOnboardingFlag(): Promise<void> {
  await AsyncStorage.removeItem(ONBOARDING_KEY);
}
