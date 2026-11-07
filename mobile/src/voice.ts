import * as Speech from "expo-speech";

export function deviceSpeak(text: string, slow: boolean, onDone: () => void) {
  Speech.speak(text, {
    language: "en-CA",
    rate: slow ? 0.8 : 1,
    onDone,
    onError: onDone,
  });
}
