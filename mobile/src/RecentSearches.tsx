import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { mergeSearchHistory, type SearchHistoryItem } from "./searchHistory";

type Props = {
  items: SearchHistoryItem[];
  localItems?: SearchHistoryItem[];
  busy: boolean;
  error: string;
  large: boolean;
  onSearch: (query: string) => void;
  onClear: () => Promise<boolean>;
  onRefresh: () => void;
};

export default function RecentSearches(p: Props) {
  const [filter, setFilter] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const items = mergeSearchHistory(p.items, p.localItems || []);
  const matches = items.filter(item => `${item.originalQuery} ${item.recipeTitle}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const large = p.large && styles.large;
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.heading}>Recent searches</Text>
    <Text style={[styles.description, large]}>Find a meal you looked for before.</Text>
    {items.length > 3 && <TextInput accessibilityLabel="Search recent recipes" placeholder="Find in your searches" placeholderTextColor="#536C80" value={filter} onChangeText={setFilter} style={[styles.input, large]} />}
    {matches.slice(0, showAll || filter.trim() ? 20 : 5).map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Search again for ${item.originalQuery}`} onPress={() => p.onSearch(item.originalQuery)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Text style={[styles.query, large]}>{item.originalQuery}</Text>
      <Text style={[styles.description, large]}>{item.recipeTitle}</Text>
    </Pressable>)}
    {!filter.trim() && matches.length > 5 && <Pressable accessibilityRole="button" onPress={() => setShowAll(value => !value)} style={styles.button}><Text style={[styles.link, large]}>{showAll ? "Show fewer searches" : "Show all recent searches"}</Text></Pressable>}
    {!matches.length && <Text style={[styles.description, large]}>{items.length ? "No matching searches. Try another word." : "Your searches will appear here after you find a recipe."}</Text>}
    {!!p.error && <View><Text accessibilityLiveRegion="polite" style={[styles.description, large]}>{p.error}</Text><Pressable accessibilityRole="button" disabled={p.busy} onPress={p.onRefresh} style={styles.button}><Text style={[styles.link, large]}>Try syncing again</Text></Pressable></View>}
    {!!items.length && !confirmClear && <Pressable accessibilityRole="button" disabled={p.busy} onPress={() => setConfirmClear(true)} style={styles.button}><Text style={[styles.link, large]}>Clear recent searches</Text></Pressable>}
    {confirmClear && <View style={styles.confirm}>
      <Text style={[styles.query, large]}>Clear your recent searches?</Text>
      <Text style={[styles.description, large]}>Your saved recipes will stay.</Text>
      <Pressable accessibilityRole="button" disabled={p.busy} onPress={async () => { if (await p.onClear()) { setConfirmClear(false); setFilter(""); } }} style={styles.button}><Text style={[styles.link, large]}>{p.busy ? "Clearing…" : "Yes, clear searches"}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={p.busy} onPress={() => setConfirmClear(false)} style={styles.button}><Text style={[styles.link, large]}>Keep my searches</Text></Pressable>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 10, paddingVertical: 20 },
  heading: { fontSize: 23, lineHeight: 30, fontWeight: "600", color: "#243D56" },
  description: { fontSize: 15, lineHeight: 23, color: "#536C80" },
  query: { fontSize: 17, lineHeight: 25, fontWeight: "600", color: "#243D56" },
  row: { padding: 16, gap: 4, borderRadius: 16, borderWidth: 1, borderColor: "#CBDFEC", backgroundColor: "white", minHeight: 64 },
  input: { padding: 14, minHeight: 52, borderWidth: 1, borderColor: "#B8CFDF", borderRadius: 15, fontSize: 17, color: "#243D56", backgroundColor: "white" },
  button: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 4, justifyContent: "center" },
  link: { fontSize: 16, fontWeight: "600", color: "#315E83" },
  confirm: { gap: 6, padding: 16, backgroundColor: "#EAF2F9", borderRadius: 16 },
  large: { fontSize: 21, lineHeight: 29 },
});
