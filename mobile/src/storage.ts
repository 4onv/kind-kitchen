import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
export const readState = async () => {
  try {
    return JSON.parse(
      (await AsyncStorage.getItem("kind-kitchen-mobile-v1")) || "null",
    );
  } catch {
    return null;
  }
};
export const saveState = async (data: unknown) => {
  try {
    await AsyncStorage.setItem("kind-kitchen-mobile-v1", JSON.stringify(data));
  } catch {}
};
let webToken = "";
export const readToken = async () =>
  Platform.OS === "web"
    ? webToken
    : SecureStore.getItemAsync("kind-kitchen-token");
export async function saveToken(token: string) {
  if (Platform.OS === "web") {
    webToken = token;
    return;
  }
  if (token) await SecureStore.setItemAsync("kind-kitchen-token", token);
  else await SecureStore.deleteItemAsync("kind-kitchen-token");
}
