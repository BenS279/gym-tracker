import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "gymTracker.authToken.v1";

/** In-memory copy so the first API call after login does not wait on async storage. */
let memoryToken: string | null = null;

async function readPersistedToken(): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return await AsyncStorage.getItem(TOKEN_KEY);
    }
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getStoredAuthToken(): Promise<string | null> {
  if (memoryToken) {
    return memoryToken;
  }
  memoryToken = await readPersistedToken();
  return memoryToken;
}

export async function setStoredAuthToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearStoredAuthToken(): Promise<void> {
  memoryToken = null;
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.removeItem(TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}
