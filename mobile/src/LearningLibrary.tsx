import React, { useMemo, useState } from "react";
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Term } from "./types";
import { searchLearningTerms } from "./learningSearch";
import VisualGuide from "./VisualGuide";

export default function LearningLibrary({ terms, onSelect, onBack, initialQuery = "", large = false }: {
  terms: Term[]; onSelect: (term: Term) => void; onBack?: () => void; initialQuery?: string; large?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const results = useMemo(() => searchLearningTerms(terms, query), [terms, query]);
  return <View>
    {onBack && <Pressable accessibilityRole="button" onPress={onBack} style={s.back}><Text style={s.link}>← Back to my cooking step</Text></Pressable>}
    <View style={s.hero}>
      <View pointerEvents="none" style={s.sun} /><View pointerEvents="none" style={s.ring} />
      <Text style={s.kicker}>YOUR KITCHEN FIELD GUIDE</Text>
      <Text accessibilityRole="header" style={s.title}>Little skills.{"\n"}More confidence.</Text>
      <Text style={s.caption}>Choose a picture. Learn at your pace.</Text>
    </View>
    <View style={s.search}><TextInput accessibilityLabel="Search kitchen skills" value={query} onChangeText={setQuery} placeholder="Find a skill, like tablespoon" placeholderTextColor="#647B8B" maxLength={80} returnKeyType="search" onSubmitEditing={() => Keyboard.dismiss()} style={[s.input, large && s.large]} />{!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear skill search" onPress={() => setQuery("")} style={s.clear}><Text style={s.link}>×</Text></Pressable>}</View>
    <View style={s.filters}>{[{ title: "All skills", q: "" }, { title: "Measurements", q: "measuring" }, { title: "Mix & prepare", q: "mix" }].map(filter => <Pressable accessibilityRole="button" key={filter.title} accessibilityState={{ selected: query === filter.q }} onPress={() => setQuery(filter.q)} style={[s.chip, query === filter.q && s.chipSelected]}><Text style={[s.chipText, query === filter.q && { color: "white" }]}>{filter.title}</Text></Pressable>)}</View>
    <Text style={s.count} accessibilityLiveRegion="polite">{results.length} skills · available offline</Text>
    <View style={s.grid}>{results.map(term => <Pressable key={`${term.id}:${term.title}`} accessibilityRole="button" accessibilityLabel={`Learn about ${term.title}`} onPress={() => { Keyboard.dismiss(); onSelect(term); }} style={[s.card, large && { width: "100%" }]}>
      <View style={s.thumb}><VisualGuide kind={term.visual} title={term.title} instruction={term.description} size={128} thumbnail /></View>
      <Text style={[s.cardTitle, large && s.large]}>{term.title}</Text>
      <Text style={s.learn}>Show me →</Text>
    </Pressable>)}</View>
    {results.length === 0 && <View style={s.empty}><Text style={s.cardTitle}>No matching skill yet</Text><Text style={s.caption}>Try “cup” or “stir”.</Text><Pressable accessibilityRole="button" onPress={() => setQuery("")} style={s.back}><Text style={s.link}>See all skills →</Text></Pressable></View>}
  </View>;
}
const s = StyleSheet.create({
  back: { minHeight: 48, justifyContent: "center" }, link: { color: "#315E83", fontSize: 16, fontWeight: "600", lineHeight: 24 },
  hero: { padding: 22, borderRadius: 28, backgroundColor: "#DCECF7", borderWidth: 1, borderColor: "#C8DEED", overflow: "hidden", marginBottom: 22 },
  sun: { position: "absolute", width: 42, height: 42, borderRadius: 22, backgroundColor: "#F5E4B8", right: 22, top: 30 }, ring: { position: "absolute", width: 290, height: 290, borderRadius: 150, borderWidth: 1, borderColor: "#FFFFFFB0", right: -170, top: -70 },
  kicker: { color: "#4D718C", fontSize: 10, lineHeight: 16, letterSpacing: 1.6, fontWeight: "700", marginBottom: 12 },
  title: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontStyle: "italic", fontSize: 33, lineHeight: 38, color: "#243D56" }, caption: { color: "#536C80", fontSize: 15, lineHeight: 23, marginTop: 10 },
  search: { flexDirection: "row", borderWidth: 1, borderColor: "#C8DEED", backgroundColor: "white", borderRadius: 17, alignItems: "center" }, input: { flex: 1, minWidth: 0, minHeight: 56, padding: 15, fontSize: 16, color: "#243D56" }, clear: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  filters: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }, chip: { paddingHorizontal: 13, paddingVertical: 13, borderRadius: 22, backgroundColor: "#E5EFF7" }, chipSelected: { backgroundColor: "#315E83" }, chipText: { color: "#315E83", fontSize: 13, fontWeight: "600" },
  count: { fontSize: 13, lineHeight: 21, color: "#536C80", marginVertical: 18 }, grid: { flexDirection: "row", flexWrap: "wrap", gap: 13 }, card: { width: "47%", flexGrow: 1, padding: 12, backgroundColor: "white", borderWidth: 1, borderColor: "#CCDDEA", borderRadius: 23, gap: 10 }, thumb: { height: 118, backgroundColor: "#EAF2F9", borderRadius: 17, overflow: "hidden", justifyContent: "center", alignItems: "center" }, cardTitle: { fontSize: 18, lineHeight: 25, fontWeight: "600", color: "#243D56" }, learn: { color: "#315E83", fontSize: 14, lineHeight: 22, fontWeight: "600" }, large: { fontSize: 24, lineHeight: 33 }, empty: { backgroundColor: "#EAF2F9", borderRadius: 22, padding: 20 },
});
