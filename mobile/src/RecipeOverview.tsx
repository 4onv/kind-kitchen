import React, { useState } from "react";
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Recipe } from "./types";
import MealArt from "./MealArt";
import { PhotoImage } from "./PhotoViewer";
import { getIngredientPhoto, getToolPhoto } from "./photoCatalog";

type Props = {
  recipe: Recipe; ready: string[]; onToggle: (id: string) => void;
  helperChecked: boolean; onHelper: () => void; onStart: () => void;
  saved: boolean; saving: boolean; onSave: () => void; onBack: () => void;
  large: boolean; speaking: boolean; onRead: (text: string) => void; onStop: () => void;
};
const stations = ["Ingredients", "Tools", "Ready"];
export default function RecipeOverview(p: Props) {
  const [station, setStation] = useState(0);
  const [showSteps, setShowSteps] = useState(false);
  const r = p.recipe;
  const ingredients = r.ingredients.map(item => ({ id: item.id, title: item.name, amount: item.amount, photo: getIngredientPhoto(item.name), fallback: item.emoji }));
  const tools = r.tools.map((title, i) => ({
    id: `tool-${i}`,
    title,
    amount: "",
    photo: getToolPhoto(title),
    measure: measuringToolLabel(title),
    fallback: "◇",
  }));
  const items = station === 0 ? ingredients : tools;
  const gathered = items.filter(item => p.ready.includes(item.id)).length;
  async function openSource(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Could not open the link", "Please try again when your phone is connected to the internet.");
    }
  }
  return <View>
    <View style={s.topline}>
      <Pressable accessibilityRole="button" onPress={p.onBack} style={s.link}><Text style={s.linkText}>← My kitchen</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={p.saving} accessibilityLabel={p.saved ? "Remove from Saved" : "Save recipe on this phone"} onPress={p.onSave} style={s.save}><Text style={s.linkText}>{p.saving ? "Saving…" : p.saved ? "♥ Saved" : "♡ Save"}</Text></Pressable>
    </View>
    <View style={s.cover}>
      <View pointerEvents="none" style={s.orbit} />
      <View style={s.coverTop}><Text style={s.kicker}>YOUR LITTLE RECIPE BOOK</Text><Text style={s.star}>✦</Text></View>
      <Text accessibilityRole="header" style={[s.title, p.large && s.largeTitle]}>{r.title}</Text>
      <View style={s.facts}>
        {[`${r.minutes} min`, `${r.servings} serving${r.servings === 1 ? "" : "s"}`, `${r.steps.length} small steps`].map(label => <Text key={label} style={s.fact}>{label}</Text>)}
      </View>
      <View style={s.photo}><MealArt recipeId={r.id} recipeTitle={r.title} /></View>
      <Text style={s.coverFoot}>A little preparation. Then one step at a time.</Text>
    </View>
    <View style={s.allergy}>
      <Text style={s.allergyTitle}>Check the labels</Text>
      <Text style={[s.body, p.large && s.large]}>{r.allergens.length ? `Contains: ${r.allergens.join(", ")}.` : "Allergy information may be incomplete."}</Text>
      <Text style={s.small}>Check every package with your helper.</Text>
      <Text style={s.small}>If an ingredient is unsafe for you, stop and choose another recipe.</Text>
    </View>
    <View style={s.stations} accessibilityRole="tablist">
      {stations.map((label, index) => <Pressable key={label} accessibilityRole="tab" accessibilityState={{ selected: station === index }} onPress={() => setStation(index)} style={[s.station, station === index && s.stationActive]}>
        <View style={[s.number, station === index && s.numberActive]}><Text style={[s.numberText, station === index && s.white]}>{index + 1}</Text></View>
        <Text style={[s.stationLabel, p.large && { fontSize: 16 }]}>{label}</Text>
      </Pressable>)}
    </View>
    {station < 2 ? <View style={s.section}>
      <View style={s.topline}><Text accessibilityRole="header" style={s.sectionTitle}>{station === 0 ? "Gather your food" : "Find your tools"}</Text><Text style={s.count}>{gathered}/{items.length}</Text></View>
      <Text style={s.small}>Tap a card when you have it.</Text>
      <View style={s.grid}>
        {items.map(item => <Pressable key={item.id} accessibilityRole="checkbox" accessibilityLabel={`${item.amount} ${item.title}`} accessibilityState={{ checked: p.ready.includes(item.id) }} onPress={() => p.onToggle(item.id)} style={[s.item, p.large && { width: "100%" }, p.ready.includes(item.id) && s.itemReady]}>
          <View style={s.itemPhoto}>{("measure" in item && typeof item.measure === "string") ? <MeasuringSpoonArt label={item.measure} /> : item.photo ? <PhotoImage photo={item.photo} contain /> : <Text accessibilityElementsHidden style={s.fallback}>{item.fallback}</Text>}<View style={[s.check, p.ready.includes(item.id) && s.checked]}><Text style={p.ready.includes(item.id) ? s.white : s.linkText}>{p.ready.includes(item.id) ? "✓" : "○"}</Text></View></View>
          {!!item.amount && <Text style={[s.amount, p.large && s.large]}>{item.amount}</Text>}
          <Text style={[s.itemTitle, p.large && s.large]}>{item.title}</Text>
          {("measure" in item && typeof item.measure === "string")
            ? <Text style={[s.example, p.large && s.largeCaption]}>Illustration only. Read the marking on your own spoon.</Text>
            : item.photo && <Text style={[s.example, p.large && s.largeCaption]}>{station === 0 ? item.photo.id === "chickpeas" ? "Chickpeas are the round, pale yellow beans. The salad and drink are not extra ingredients." : item.photo.caption : "Photo example"}</Text>}
        </Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => p.speaking ? p.onStop() : p.onRead(items.map(i => `${i.amount} ${i.title}`).join(". "))} style={s.read}><Text style={s.linkText}>{p.speaking ? "Stop reading" : "◖ Read this list"}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => setStation(station + 1)} style={s.primary}><Text style={s.primaryText}>{station === 0 ? "Next: find the tools →" : "Next: get ready →"}</Text></Pressable>
    </View> : <View style={s.section}>
      <Text style={s.kicker}>A MOMENT BEFORE WE COOK</Text>
      <Text accessibilityRole="header" style={s.sectionTitle}>Your recipe, together.</Text>
      {(r.description.match(/.*?[.!?](?=\s+[A-Z]|$)|.+$/g) || [r.description]).map((part, i) => <View key={i} style={s.descriptionPart}><Text style={s.dot}>✦</Text><Text style={[s.body, { flex: 1 }, p.large && s.large]}>{part.trim()}</Text></View>)}
      <View style={s.preview}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSteps }} onPress={() => setShowSteps(value => !value)} style={s.previewToggle}>
          <Text style={[s.linkText, p.large && s.large]}>{showSteps ? "Hide step preview −" : `Preview all ${r.steps.length} steps +`}</Text>
        </Pressable>
        <Text style={[s.small, p.large && s.largeCaption]}>Read the instructions, timers, and safety notes before you cook. Previewing does not start a timer.</Text>
        {showSteps && r.steps.map((step, index) => <View key={step.id} style={s.previewStep}>
          <Text accessibilityRole="header" style={[s.previewTitle, p.large && s.large]}>Step {index + 1}: {step.title}</Text>
          <Text style={[s.body, p.large && s.large]}>{step.instruction}</Text>
          {!!step.timer && <Text style={[s.small, p.large && s.largeCaption]}>Timer: {previewTimerLabel(step.timer)}</Text>}
          {step.safety && <View style={s.previewSafety}>
            <Text style={[s.allergyTitle, p.large && s.large]}>{step.safety.title}</Text>
            {step.safety.helper && <Text style={[s.small, p.large && s.largeCaption]}>Your helper is needed for this step.</Text>}
            <Text style={[s.body, p.large && s.large]}>{step.safety.message}</Text>
          </View>}
          <Pressable accessibilityRole="button" onPress={() => p.speaking ? p.onStop() : p.onRead(`Step ${index + 1}. ${step.title}. ${step.instruction}${step.timer ? ` Timer: ${previewTimerLabel(step.timer)}.` : ""}${step.safety ? ` ${step.safety.helper ? "Your helper is needed for this step. " : ""}${step.safety.title}. ${step.safety.message}` : ""}`)} style={s.previewToggle}>
            <Text style={[s.linkText, p.large && s.largeCaption]}>{p.speaking ? "Stop reading" : `Read step ${index + 1}`}</Text>
          </Pressable>
        </View>)}
      </View>
      {r.origin === "gemini" && <View style={s.review}>
        <Text style={s.allergyTitle}>Review this new guide</Text>
        <Text style={s.small}>Check these with your trusted helper:</Text>
        <View style={s.reviewChecks}>{["Ingredients & amounts", "Tools & cooking times", "Allergies & safety"].map(label => <Text key={label} style={s.reviewCheck}>○  {label}</Text>)}</View>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: p.helperChecked }} onPress={p.onHelper} style={s.confirm}><Text style={s.linkText}>{p.helperChecked ? "✓" : "○"}</Text><Text style={[s.body, { flex: 1 }]}>My helper and I have checked this recipe.</Text></Pressable>
      </View>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: r.origin === "gemini" && !p.helperChecked }} disabled={r.origin === "gemini" && !p.helperChecked} onPress={p.onStart} style={[s.primary, r.origin === "gemini" && !p.helperChecked && { opacity: 0.45 }]}><Text style={s.primaryText}>I’m ready. Let’s cook →</Text></Pressable>
      <Text style={s.foot}>You can pause whenever you need.</Text>
    </View>}
    {!!r.sources?.length && <View style={s.source}>
      <Text accessibilityRole="header" style={s.allergyTitle}>Recipe source link</Text>
      <Text style={s.small}>Some websites may limit what the guide can read. Check the source and recipe details with your helper.</Text>
      {r.sources.map((source, index) => <Pressable key={`${source.url}-${index}`} accessibilityRole="link" accessibilityLabel={`Open recipe source: ${source.title}`} onPress={() => void openSource(source.url)} style={s.sourceLink}>
        <Text style={s.linkText}>{source.title || "Open recipe source"} ↗</Text>
      </Pressable>)}
    </View>}
  </View>;
}
export function measuringToolLabel(title: string): string | null {
  const text = title.toLowerCase().trim().replace(/[-–]/g, " ").replace(/\s+/g, " ");
  // Full-string matches prevent partial fractions or mixed sets acquiring a false capacity.
  const match = /^(?:(quarter|half|¼|½|1\/4|1\/2|1|one)\s*)?(?:measuring\s+)?(teaspoon|tsp|tablespoon|tbsp)(?:\s+(?:measuring\s+)?spoon)?(?:\s*\((\d+(?:\.\d+)?)\s*ml\))?$/.exec(text);
  if (!match) return null;
  const fraction = match[1] || "1";
  const tsp = match[2] === "teaspoon" || match[2] === "tsp";
  let label: string;
  let millilitres: number;
  if (tsp && ["quarter", "¼", "1/4"].includes(fraction)) { label = "¼ tsp"; millilitres = 1.25; }
  else if (tsp && ["half", "½", "1/2"].includes(fraction)) { label = "½ tsp"; millilitres = 2.5; }
  else if (["1", "one"].includes(fraction)) { label = tsp ? "1 tsp" : "1 tbsp"; millilitres = tsp ? 5 : 15; }
  else return null;
  if (match[3] && Number(match[3]) !== millilitres) return null;
  return `${label} · ${millilitres} mL`;
}
export function previewTimerLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return [minutes ? `${minutes} minute${minutes === 1 ? "" : "s"}` : "", remainder ? `${remainder} second${remainder === 1 ? "" : "s"}` : ""].filter(Boolean).join(" ");
}
function MeasuringSpoonArt({ label }: { label: string }) {
  const tablespoon = label.includes("tbsp");
  const size = tablespoon ? 38 : label.startsWith("1 tsp") ? 29 : label.startsWith("½") ? 24 : 20;
  return <View accessible accessibilityRole="image" accessibilityLabel={`Measuring spoon illustration, ${label}. Illustration only; use a spoon with this marking.`} style={s.measureArt}>
    <Text style={s.measureLabel}>{label}</Text>
    <View style={s.measureSpoon}>
      <View style={[s.measureBowl, { width: size, height: Math.round(size * 0.72) }]} />
      <View style={[s.measureHandle, { width: Math.max(34, 70 - size / 2) }]} />
    </View>
    <Text style={s.measureCaption}>measuring spoon</Text>
  </View>;
}
const s = StyleSheet.create({
  topline: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  link: { minHeight: 48, justifyContent: "center" }, linkText: { color: "#315E83", fontWeight: "600", fontSize: 16, lineHeight: 23 },
  save: { minHeight: 44, borderRadius: 24, backgroundColor: "#DFEDF8", paddingHorizontal: 17, justifyContent: "center" },
  cover: { backgroundColor: "#DCECF7", borderRadius: 30, borderWidth: 1, borderColor: "#C8DEED", padding: 20, overflow: "hidden", marginTop: 10 },
  source: { backgroundColor: "#EAF2F9", borderRadius: 20, padding: 16, gap: 8, marginTop: 18 },
  sourceLink: { minHeight: 44, justifyContent: "center" },
  preview: { marginTop: 18, padding: 16, gap: 8, borderWidth: 1, borderColor: "#CCDDEA", borderRadius: 20, backgroundColor: "#F7FAFE" },
  previewToggle: { minHeight: 48, justifyContent: "center", paddingVertical: 8 },
  previewStep: { paddingTop: 18, marginTop: 8, borderTopWidth: 1, borderColor: "#CCDDEA", gap: 10 },
  previewTitle: { color: "#243D56", fontSize: 18, lineHeight: 26, fontWeight: "700" },
  previewSafety: { backgroundColor: "#FCF1DD", borderRadius: 14, padding: 12, gap: 6 },
  largeCaption: { fontSize: 18, lineHeight: 26 },
  measureArt: { flex: 1, backgroundColor: "#F8FCFF", justifyContent: "center", alignItems: "center", gap: 5, padding: 5 },
  measureLabel: { color: "#243D56", fontSize: 12, lineHeight: 16, fontWeight: "700", textAlign: "center" },
  measureSpoon: { flexDirection: "row", alignItems: "center" },
  measureBowl: { borderWidth: 2, borderColor: "#315E83", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 13, borderBottomRightRadius: 13, backgroundColor: "#DFEDF8" },
  measureHandle: { height: 5, marginLeft: -2, borderRadius: 4, backgroundColor: "#315E83" },
  measureCaption: { color: "#536C80", fontSize: 9, lineHeight: 12, textAlign: "center" },
  coverTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orbit: { position: "absolute", width: 330, height: 330, borderRadius: 180, borderWidth: 1, borderColor: "#FFFFFFB0", right: -170, top: -80 },
  kicker: { color: "#4D718C", fontSize: 10, lineHeight: 16, fontWeight: "700", letterSpacing: 1.6 },
  star: { color: "#9B7135", fontSize: 26 },
  title: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontStyle: "italic", fontSize: 34, lineHeight: 39, letterSpacing: -0.7, color: "#243D56", marginTop: 8, marginBottom: 16 },
  largeTitle: { fontSize: 39, lineHeight: 45 }, facts: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 20 },
  fact: { color: "#365B76", backgroundColor: "#F8FCFF", borderRadius: 20, paddingHorizontal: 11, paddingVertical: 7, fontSize: 12, lineHeight: 18 },
  photo: { height: 235, borderTopLeftRadius: 65, borderTopRightRadius: 65, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, overflow: "hidden", borderWidth: 5, borderColor: "#FFFFFF" },
  coverFoot: { color: "#47667E", fontSize: 13, lineHeight: 20, textAlign: "center", marginTop: 14 },
  allergy: { padding: 18, backgroundColor: "#FCF1DD", borderRadius: 20, gap: 5, marginVertical: 18, borderWidth: 1, borderColor: "#ECDABA" },
  allergyTitle: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: "#74502E" },
  body: { color: "#243D56", fontSize: 17, lineHeight: 25 }, small: { color: "#536C80", fontSize: 15, lineHeight: 23 }, large: { fontSize: 23, lineHeight: 32 },
  stations: { flexDirection: "row", padding: 6, borderRadius: 22, backgroundColor: "#EAF2F9", gap: 4 }, station: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 7, borderRadius: 17 }, stationActive: { backgroundColor: "white" },
  number: { width: 29, height: 29, borderRadius: 16, backgroundColor: "#DBE8F2", alignItems: "center", justifyContent: "center" }, numberActive: { backgroundColor: "#315E83" }, numberText: { color: "#315E83", fontWeight: "700" }, white: { color: "#FFFFFF" }, stationLabel: { fontSize: 13, lineHeight: 20, fontWeight: "600", color: "#315E83" },
  section: { marginTop: 26 }, sectionTitle: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontStyle: "italic", color: "#243D56", fontSize: 28, lineHeight: 35, flexShrink: 1 }, count: { color: "#315E83", fontSize: 15, fontWeight: "600", backgroundColor: "#DFEDF8", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 16 }, item: { width: "47%", flexGrow: 1, borderWidth: 1, borderColor: "#D2E2EE", borderRadius: 22, backgroundColor: "#FFFFFF", padding: 10, gap: 5 }, itemReady: { backgroundColor: "#E5F1EA", borderColor: "#8CB79E" },
  itemPhoto: { height: 100, borderRadius: 15, overflow: "hidden", backgroundColor: "#F6F8FA", justifyContent: "center", alignItems: "center", marginBottom: 4 }, fallback: { fontSize: 43, color: "#7295AD" }, check: { position: "absolute", right: 5, top: 5, width: 28, height: 28, borderRadius: 16, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "#C8DEED" }, checked: { backgroundColor: "#38664F", borderColor: "#38664F" },
  amount: { fontSize: 14, lineHeight: 20, fontWeight: "700", color: "#315E83" }, itemTitle: { fontSize: 16, lineHeight: 23, color: "#243D56", fontWeight: "600" }, example: { fontSize: 12, lineHeight: 18, color: "#536C80" },
  primary: { minHeight: 58, backgroundColor: "#315E83", borderRadius: 19, alignItems: "center", justifyContent: "center", padding: 16, marginTop: 16 }, primaryText: { color: "#FFFFFF", fontSize: 18, lineHeight: 25, fontWeight: "600", textAlign: "center" }, read: { minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 14 },
  descriptionPart: { flexDirection: "row", gap: 12, backgroundColor: "#FFFFFF", borderRadius: 17, padding: 16, marginTop: 12, borderWidth: 1, borderColor: "#D6E5EF" }, dot: { color: "#9B7135", fontSize: 18 }, review: { marginTop: 20, padding: 17, backgroundColor: "#FCF1DD", borderRadius: 22, gap: 10 }, reviewChecks: { gap: 8 }, reviewCheck: { color: "#74502E", fontSize: 16, lineHeight: 23 }, confirm: { flexDirection: "row", gap: 10, padding: 12, backgroundColor: "#FFFFFF", borderRadius: 15, alignItems: "center", minHeight: 54 }, foot: { fontSize: 13, lineHeight: 20, color: "#536C80", textAlign: "center", marginTop: 14 },
});
