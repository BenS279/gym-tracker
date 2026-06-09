import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "gymTracker.authToken.v1";
const REFRESH_KEY = "gymTracker.refreshToken.v1";

/** In-memory copy so the first API call after login does not wait on async storage. */
let memoryToken: string | null = null;
let memoryRefresh: string | null = null;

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

async function readPersistedRefresh(): Promise<string | null> {
  try {
    if (Platform.OS === "web") {
      return await AsyncStorage.getItem(REFRESH_KEY);
    }
    return await SecureStore.getItemAsync(REFRESH_KEY);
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

export async function getStoredRefreshToken(): Promise<string | null> {
  if (memoryRefresh) {
    return memoryRefresh;
  }
  memoryRefresh = await readPersistedRefresh();
  return memoryRefresh;
}

export async function setStoredAuthToken(token: string): Promise<void> {
  memoryToken = token;
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function setStoredRefreshToken(token: string | null): Promise<void> {
  memoryRefresh = token;
  try {
    if (Platform.OS === "web") {
      if (token) await AsyncStorage.setItem(REFRESH_KEY, token);
      else await AsyncStorage.removeItem(REFRESH_KEY);
      return;
    }
    if (token) await SecureStore.setItemAsync(REFRESH_KEY, token);
    else await SecureStore.deleteItemAsync(REFRESH_KEY);
  } catch {
    /* ignore */
  }
}

export async function clearStoredAuthToken(): Promise<void> {
  memoryToken = null;
  memoryRefresh = null;
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.multiRemove([TOKEN_KEY, REFRESH_KEY]);
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_KEY);
  } catch {
    /* ignore */
  }
}
