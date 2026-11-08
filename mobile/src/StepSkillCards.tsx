import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Term } from "./types";
import VisualGuide from "./VisualGuide";

export default function StepSkills({ skills, onSelect, onLearn, large }: { skills: Term[]; onSelect: (term: Term) => void; onLearn: () => void; large: boolean }) {
  if (!skills.length) return null;
  return <View style={s.panel}>
    <Text accessibilityRole="header" style={s.title}>A little help with this step?</Text>
    {skills.map(term => <Pressable key={term.id} accessibilityRole="button" accessibilityLabel={`Show me ${term.title}`} onPress={() => onSelect(term)} style={s.skill}>
      <View style={s.thumb}><VisualGuide kind={term.visual} title={term.title} instruction={term.description} size={64} thumbnail /></View>
      <View style={{ flex: 1 }}><Text style={[s.name, large && s.large]}>{term.title}</Text><Text style={s.link}>Show me →</Text></View>
    </Pressable>)}
    <Pressable accessibilityRole="button" onPress={onLearn} style={s.more}><Text style={s.link}>Open the Learn page →</Text></Pressable>
  </View>;
}
const s = StyleSheet.create({
  panel: { marginVertical: 20, borderWidth: 1, borderColor: "#CCDDEA", backgroundColor: "#EDF4FA", borderRadius: 24, padding: 16 },
  title: { color: "#243D56", fontSize: 19, lineHeight: 27, fontWeight: "600", marginBottom: 6 },
  skill: { minHeight: 80, flexDirection: "row", alignItems: "center", gap: 13, marginTop: 10, borderRadius: 17, padding: 10, backgroundColor: "#FFFFFF" },
  thumb: { width: 64, height: 62, borderRadius: 12, backgroundColor: "#EAF2F9", overflow: "hidden", justifyContent: "center", alignItems: "center" },
  name: { fontSize: 18, lineHeight: 25, color: "#243D56", fontWeight: "600" }, link: { color: "#315E83", fontSize: 15, lineHeight: 23, fontWeight: "600" }, more: { minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 8 }, large: { fontSize: 24, lineHeight: 33 },
});
