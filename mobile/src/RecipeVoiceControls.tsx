import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  active: boolean;
  status: "off" | "listening" | "processing" | "paused" | "error";
  speaking: boolean;
  error: string | null;
  heard: string;
  response: string;
  large: boolean;
  onStart: () => void;
  onStop: () => void;
  onPauseReading: () => void;
};

export default function RecipeVoiceControls(p: Props) {
  const text = [styles.text, p.large && styles.large];
  const status = p.speaking ? p.error ? "Reading to you. Use Pause reading." : "Reading to you. You can interrupt." : p.status === "listening" ? "Listening. Say a command." : p.status === "processing" ? "Checking what you said…" : p.status === "paused" ? "Getting ready to listen." : "Microphone off.";
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>Talk to your recipe</Text>
      <Text style={text}>{p.active ? status : 'Use your voice for each step. Tap below to allow the microphone.'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={p.active ? "Stop listening" : "Start talking to my recipe"} onPress={p.active ? p.onStop : p.onStart} style={[styles.button, p.active && styles.stop]}>
        <Text style={[styles.buttonText, p.large && styles.large]}>{p.active ? "Turn microphone off" : "Turn microphone on"}</Text>
      </Pressable>
      {p.speaking && <Pressable accessibilityRole="button" onPress={p.onPauseReading} style={[styles.button, styles.pause]}><Text style={[styles.pauseText, p.large && styles.large]}>Pause reading</Text></Pressable>}
      {p.active && (!p.speaking || !p.error) && <Text style={styles.hint}>{p.speaking ? 'To interrupt, say “Hey Kitchen, pause”. You can also say “Hey Kitchen, next step” or “Hey Kitchen, repeat”. Recognition may take a few seconds.' : 'Say “done”, “repeat”, or “what can I say”.'}</Text>}
      {!!p.heard && <Text style={text}>You said: “{p.heard}”</Text>}
      {!!p.response && <Text accessibilityLiveRegion="polite" style={text}>{p.response}</Text>}
      {!!p.error && <Text accessibilityRole="alert" style={text}>{p.error}</Text>}
      {!p.active && <Text style={styles.hint}>With your permission, short voice recordings are sent for speech recognition. You can turn the microphone off at any time.</Text>}
    </View>
  );
}
const styles = StyleSheet.create({
  panel: { backgroundColor: "#EAF2F9", borderRadius: 18, padding: 16, gap: 9, marginBottom: 18 },
  title: { color: "#243D56", fontSize: 20, lineHeight: 27, fontWeight: "600" },
  text: { color: "#243D56", fontSize: 16, lineHeight: 24 },
  hint: { color: "#536C80", fontSize: 14, lineHeight: 21 },
  large: { fontSize: 21, lineHeight: 29 },
  button: { minHeight: 50, justifyContent: "center", alignItems: "center", backgroundColor: "#315E83", borderRadius: 13, padding: 12 },
  stop: { backgroundColor: "#536C80" },
  pause: { backgroundColor: "#D9E7F2", borderWidth: 1, borderColor: "#B8CFDF" },
  pauseText: { color: "#243D56", fontSize: 17, lineHeight: 24, fontWeight: "600", textAlign: "center" },
  buttonText: { color: "white", fontSize: 17, lineHeight: 24, fontWeight: "600", textAlign: "center" },
});
