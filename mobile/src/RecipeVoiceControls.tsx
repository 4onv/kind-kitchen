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
};

export default function RecipeVoiceControls(p: Props) {
  const text = [styles.text, p.large && styles.large];
  const status = p.speaking ? "Reading to you. Microphone paused." : p.status === "listening" ? "Listening. Say a command." : p.status === "processing" ? "Checking what you said…" : p.status === "paused" ? "Microphone paused." : "Microphone off.";
  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>Talk to your recipe</Text>
      <Text style={text}>{p.active ? status : 'Use your voice for each step. Tap below to allow the microphone.'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={p.active ? "Stop listening" : "Start talking to my recipe"} onPress={p.active ? p.onStop : p.onStart} style={[styles.button, p.active && styles.stop]}>
        <Text style={[styles.buttonText, p.large && styles.large]}>{p.active ? "Turn microphone off" : "Turn microphone on"}</Text>
      </Pressable>
      {p.active && <Text style={styles.hint}>Say “done”, “repeat”, or “what can I say”. Speak after the app finishes.</Text>}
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
  buttonText: { color: "white", fontSize: 17, lineHeight: 24, fontWeight: "600", textAlign: "center" },
});
