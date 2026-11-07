import { Asset } from "expo-asset";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Platform } from "react-native";

const chime = require("../assets/timer-chime.wav");
// The silent lead-in lets Safari unlock this same, unmuted element in the
// Start Timer gesture without sounding the completion chime at the start.
const CHIME_START_SECONDS = 1;
let browserPlayer: HTMLAudioElement | undefined;
let nativePlayer: ReturnType<typeof createAudioPlayer> | undefined;
let revision = 0;

function webPlayer() {
  if (!browserPlayer) {
    browserPlayer = new Audio(Asset.fromModule(chime).uri);
    browserPlayer.preload = "auto";
    browserPlayer.loop = false;
    browserPlayer.setAttribute("playsinline", "true");
  }
  return browserPlayer;
}

function phonePlayer() {
  if (!nativePlayer) {
    nativePlayer = createAudioPlayer(chime, { updateInterval: 250 });
    nativePlayer.loop = false;
  }
  return nativePlayer;
}

function configureNativeAudio() {
  // Match voice.ts; do not deactivate the shared audio session or change routing.
  return setAudioModeAsync({
    playsInSilentMode: true,
    allowsRecording: false,
    shouldPlayInBackground: false,
    interruptionMode: "doNotMix",
  });
}

/** Stop/dismiss/navigation: cancel pending work and pause; retain Safari's unlock. */
export function stopTimerSound(): void {
  revision++;
  try {
    browserPlayer?.pause();
    if (browserPlayer) browserPlayer.currentTime = 0;
  } catch {
    // Seeking can be unavailable before the bundled asset finishes loading.
  }
  try {
    nativePlayer?.pause();
  } catch {
    // A disposed or interrupted player must not break the timer controls.
  }
}

/**
 * Call directly inside Start/Restart Timer's press handler, before any await.
 * Resolves false if audio is unavailable; the visual countdown must still work.
 */
export function prepareTimerSound(): Promise<boolean> {
  stopTimerSound();
  const ticket = revision;
  try {
    if (Platform.OS === "web") {
      const player = webPlayer();
      // Do not mute: Safari's permission to play audible media is per element.
      // play() is deliberately invoked synchronously while the gesture is active.
      player.muted = false;
      player.currentTime = 0;
      return player.play().then(
        () => {
          if (ticket !== revision) return false;
          try {
            player.pause();
            player.currentTime = CHIME_START_SECONDS;
            return true;
          } catch {
            return false;
          }
        },
        () => false,
      );
    }
    phonePlayer();
    return configureNativeAudio().then(
      () => ticket === revision,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

/** Play once at the foreground timer's transition to zero; never loops. */
export async function playTimerSound(): Promise<boolean> {
  const ticket = ++revision;
  try {
    if (Platform.OS === "web") {
      const player = webPlayer();
      player.pause();
      player.currentTime = CHIME_START_SECONDS;
      await player.play();
      return ticket === revision;
    }
    const player = phonePlayer();
    await configureNativeAudio();
    if (ticket !== revision) return false;
    player.pause();
    await player.seekTo(CHIME_START_SECONDS);
    if (ticket !== revision) return false;
    player.play();
    return true;
  } catch {
    return false;
  }
}

/** App teardown only. Ordinary dismiss/restart should use stopTimerSound(). */
export function disposeTimerSound(): void {
  stopTimerSound();
  if (browserPlayer) {
    try {
      browserPlayer.removeAttribute("src");
      browserPlayer.load();
    } catch {
      // The browser may already be tearing down its document.
    }
    browserPlayer = undefined;
  }
  try {
    nativePlayer?.release();
  } catch {
    // Teardown remains idempotent.
  }
  nativePlayer = undefined;
}
