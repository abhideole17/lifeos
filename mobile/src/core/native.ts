import { fetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";
import { LifeosApi } from "./api";

export const SERVER =
  process.env.EXPO_PUBLIC_API_URL || "https://lifeos-kya9.onrender.com";
const key =
  __DEV__ && process.env.EXPO_PUBLIC_NATIVE_SMOKE === "1"
    ? "lifeos.qa.session.v1"
    : "lifeos.session.v1";
export const api = new LifeosApi(SERVER, fetch as typeof globalThis.fetch, {
  read: () => SecureStore.getItemAsync(key),
  write: (value) => SecureStore.setItemAsync(key, value),
  clear: () => SecureStore.deleteItemAsync(key),
});
