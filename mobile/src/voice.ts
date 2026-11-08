import * as Speech from "expo-speech";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { createVoiceController, type VoiceOptions } from "./voiceController";
import { narrationAllowsRecording } from "./voiceAudioMode";

export type { VoiceOptions } from "./voiceController";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
let fileSequence = 0;
const cancelled = () =>
  Object.assign(new Error("Narration stopped."), { name: "AbortError" });
const checkActive = (signal: AbortSignal) => {
  if (signal.aborted) throw cancelled();
};

async function requestAudio(
  text: string,
  options: VoiceOptions,
  signal: AbortSignal,
) {
  checkActive(signal);
  if (text.length > 1800)
    throw new Error("Use device voice for longer instructions.");
  const url = new URL(`${options.base!.replace(/\/+$/, "")}/narrate`);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Invalid narration server.");
  }
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener("abort", abort, { once: true });
  const timeout = setTimeout(abort, 35_000);
  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      signal: request.signal,
      headers: {
        Authorization: `Bearer ${options.token}`,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({ text, slow: options.slow === true }),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("audio/")
    ) {
      throw new Error("Server narration is unavailable.");
    }
    if (Number(response.headers.get("content-length")) > MAX_AUDIO_BYTES) {
      throw new Error("Narration is too large.");
    }
    const audio = new Uint8Array(await response.arrayBuffer());
    checkActive(signal);
    if (!audio.length || audio.length > MAX_AUDIO_BYTES)
      throw new Error("Invalid narration audio.");
    return audio;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abort);
    request.abort();
  }
}

async function playAudio(audio: Uint8Array, signal: AbortSignal) {
  checkActive(signal);
  await setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: narrationAllowsRecording(),
    allowsBackgroundRecording: false,
    shouldRouteThroughEarpiece: false,
    shouldPlayInBackground: false,
    interruptionMode: "doNotMix",
  });
  checkActive(signal);
  let file: File | undefined;
  let objectUrl: string | undefined;
  let player: ReturnType<typeof createAudioPlayer> | undefined;
  let listener: { remove: () => void } | undefined;
  let abortPlayback: (() => void) | undefined;
  let loadTimeout: ReturnType<typeof setTimeout> | undefined;
  let playbackTimeout: ReturnType<typeof setTimeout> | undefined;
  try {
    let uri: string;
    if (Platform.OS === "web") {
      objectUrl = URL.createObjectURL(
        new Blob([audio.slice().buffer], { type: "audio/mpeg" }),
      );
      uri = objectUrl;
    } else {
      file = new File(
        Paths.cache,
        `kind-kitchen-voice-${Date.now()}-${++fileSequence}.mp3`,
      );
      await file.write(audio);
      uri = file.uri;
    }
    checkActive(signal);
    player = createAudioPlayer({ uri }, { updateInterval: 100 });
    const currentPlayer = player;
    await new Promise<void>((resolve, reject) => {
      abortPlayback = () => {
        try {
          currentPlayer.pause();
        } catch {
          /* The player may already be released. */
        }
        reject(cancelled());
      };
      signal.addEventListener("abort", abortPlayback, { once: true });
      loadTimeout = setTimeout(
        () => reject(new Error("Narration could not load.")),
        10_000,
      );
      playbackTimeout = setTimeout(
        () => reject(new Error("Narration playback stalled.")),
        240_000,
      );
      listener = currentPlayer.addListener("playbackStatusUpdate", (status) => {
        if (status.error) reject(new Error("Narration could not play."));
        else if (status.didJustFinish) resolve();
        if (status.isLoaded) clearTimeout(loadTimeout);
      });
      checkActive(signal);
      currentPlayer.play();
    });
  } finally {
    clearTimeout(loadTimeout);
    clearTimeout(playbackTimeout);
    if (abortPlayback) signal.removeEventListener("abort", abortPlayback);
    try {
      listener?.remove();
    } catch {
      /* Already disposed. */
    }
    try {
      player?.pause();
    } catch {
      /* Already stopped. */
    }
    try {
      player?.release();
    } catch {
      /* Already released. */
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (file) {
      try {
        await file.delete();
      } catch {
        /* Cache cleanup must not restart narration. */
      }
    }
  }
}

const voice = createVoiceController({
  requestAudio,
  playAudio,
  stopDevice: () => Speech.stop(),
  speakDevice: (text, slow, done) =>
    Speech.speak(text, {
      language: "en-CA",
      rate: slow ? 0.8 : 1,
      onDone: done,
      onError: done,
      onStopped: done,
    }),
});

/** Resolves after narration finishes or is cancelled. Provider keys stay on the server. */
export const speak = voice.speak;
/** Call on STOP, navigation, and unmount; cancels pending requests and active playback. */
export const stop = voice.stop;

/** Compatibility for screens that have not enabled server narration. */
export function deviceSpeak(text: string, slow: boolean, onDone: () => void) {
  return speak(text, { enabled: false, slow, onDone });
}
