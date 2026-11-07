import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { parseConnection, type KitchenConnection } from "./connection";
// Keep snapshots in call order: an older slow write must never replace a newer one.
let stateWrites: Promise<boolean> = Promise.resolve(true);
export const readState = async () => {
  try {
    await stateWrites;
    return JSON.parse(
      (await AsyncStorage.getItem("kind-kitchen-mobile-v1")) || "null",
    );
  } catch {
    return null;
  }
};
export const saveState = (data: unknown): Promise<boolean> => {
  let snapshot: string;
  try {
    snapshot = JSON.stringify(data);
    if (typeof snapshot !== "string") return Promise.resolve(false);
  } catch {
    return Promise.resolve(false);
  }
  stateWrites = stateWrites.then(async () => {
    try {
      await AsyncStorage.setItem("kind-kitchen-mobile-v1", snapshot);
      return true;
    } catch {
      return false;
    }
  });
  return stateWrites;
};
let webToken = "";
export const readToken = async () =>
  Platform.OS === "web"
    ? webToken || readWebValue("kind-kitchen-token")
    : SecureStore.getItemAsync("kind-kitchen-token");
export async function saveToken(token: string) {
  if (Platform.OS === "web") {
    webToken = token;
    writeWebValue("kind-kitchen-token", token);
    return;
  }
  if (token) await SecureStore.setItemAsync("kind-kitchen-token", token);
  else await SecureStore.deleteItemAsync("kind-kitchen-token");
}

function readWebValue(key: string): string | null {
  try {
    return typeof sessionStorage === "undefined"
      ? null
      : sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeWebValue(key: string, value: string) {
  if (typeof sessionStorage !== "undefined") sessionStorage.setItem(key, value);
}
export async function readConnection(): Promise<KitchenConnection | null> {
  try {
    const raw =
      Platform.OS === "web"
        ? readWebValue("kind-kitchen-connection-v2")
        : await SecureStore.getItemAsync("kind-kitchen-connection-v2");
    return raw ? parseConnection(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export async function saveConnection(connection: KitchenConnection) {
  const valid = parseConnection(connection);
  if (!valid) throw new Error("Invalid kitchen connection.");
  const raw = JSON.stringify(valid);
  if (Platform.OS === "web") writeWebValue("kind-kitchen-connection-v2", raw);
  else await SecureStore.setItemAsync("kind-kitchen-connection-v2", raw);
}
