import * as Speech from "expo-speech";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { fetchWithTimeout } from "./network";

export async function elevenAudio(
  base: string,
  token: string,
  text: string,
  slow: boolean,
  signal: AbortSignal,
) {
  const response = await fetchWithTimeout(
    `${base.replace(/\/$/, "")}/narrate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ text, slow }),
      signal,
    },
    35000,
  );
  if (!response.ok)
    throw Error("Device voice is being used. ElevenLabs is not available.");
  const bytes = await response.arrayBuffer();
  if (Platform.OS === "web")
    return URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  const file = new File(Paths.cache, `kind-kitchen-${Date.now()}.mp3`);
  file.create({ overwrite: true });
  file.write(new Uint8Array(bytes));
  return file.uri;
}
export function deviceSpeak(text: string, slow: boolean, onDone: () => void) {
  Speech.speak(text, {
    language: "en-CA",
    rate: slow ? 0.8 : 1,
    onDone,
    onError: onDone,
  });
}
export function discardAudio(uri: string) {
  try {
    if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
    else if (uri.startsWith("file:")) new File(uri).delete();
  } catch {}
}
