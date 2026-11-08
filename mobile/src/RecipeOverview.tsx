import React, { useState } from "react";
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Recipe, Term } from "./types";
import { preparationCards } from "./preparationCards";
import { PhotoImage } from "./PhotoViewer";
import { getIngredientPhoto, getToolPhoto } from "./photoCatalog";
import MealArt from "./MealArt";
import TechnicalInstruction from "./TechnicalInstruction";

type Props = {
  card: number; onCardChange: (card: number) => void;
  recipe: Recipe; ready: string[]; onToggle: (id: string) => void;
  skills: Term[]; onSkill: (skill: Term) => void; onLearn: () => void;
  helperChecked: boolean; onHelper: () => void; onStart: () => void;
  saved: boolean; saving: boolean; onSave: () => void; onBack: () => void;
  large: boolean; speaking: boolean; onRead: (text: string) => void; onStop: () => void;
};

export default function RecipeOverview(p: Props) {
  const [showSteps, setShowSteps] = useState(false);
  const r = p.recipe, cards = preparationCards(r, p.skills), index = Math.max(0, Math.min(p.card, cards.length - 1)), card = cards[index];
  const needsHelper = card.kind === "review" && r.origin === "gemini" && !p.helperChecked;
  const go = (next: number) => { p.onStop(); setShowSteps(false); p.onCardChange(next); };
  const read = (text: string) => p.speaking ? p.onStop() : p.onRead(text);
  const openSkill = (skill: Term) => { p.onStop(); p.onSkill(skill); };
  return <View>
    <View style={s.topline}>
      <Pressable accessibilityRole="button" onPress={p.onBack} style={s.link}><Text style={s.linkText}>← My kitchen</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={p.saving} accessibilityLabel={p.saved ? "Remove from Saved" : "Save recipe on this phone"} onPress={p.onSave} style={s.save}><Text style={s.linkText}>{p.saving ? "Saving…" : p.saved ? "♥ Saved" : "♡ Save"}</Text></Pressable>
    </View>
    <Text accessibilityLabel={`Preparation page ${index + 1} of ${cards.length}`} style={s.cardCount}>{index + 1} / {cards.length}</Text>

    {card.kind === "cover" ? <View style={s.cover}>
      <View style={s.coverImage}><MealArt recipe={r} recipeId={r.id} recipeTitle={r.title} /></View>
      <Text accessibilityRole="header" style={[s.title, p.large && s.largeTitle]}>{r.title}</Text>
      <Text style={[s.small, p.large && s.large]}>About {r.minutes} minutes · {r.servings} {r.servings === 1 ? "serving" : "servings"}</Text>
    </View> : <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.pageTitle, p.large && s.largeTitle]}>{card.title}</Text>}

    {card.kind === "ingredient" && <View>
      <View style={s.allergy}>
        <Text accessibilityRole="header" style={[s.allergyTitle, p.large && s.large]}>Check food labels</Text>
        <Text style={[s.body, p.large && s.large]}>{r.allergens.length ? `Contains: ${r.allergens.join(", ")}.` : "No allergens are listed for this recipe."}</Text>
        <Text style={[s.body, p.large && s.large]}>Check every ingredient label with your helper. If an ingredient is unsafe for you, choose another recipe.</Text>
      </View>
      <Text style={[s.small, p.large && s.large]}>Gather these ingredients. Tap an item when you have it.</Text>
      <View style={s.list}>
        {r.ingredients.map(item => {
          const photo = getIngredientPhoto(item.name), checked = p.ready.includes(item.id);
          return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={`${item.amount} of ${item.name}`} onPress={() => p.onToggle(item.id)} style={[s.item, checked && s.itemReady, p.large && s.stacked]}>
            {photo && <View style={[s.thumbColumn, p.large && s.largeThumbColumn]}><View style={[s.itemPhoto, p.large && s.largePhoto]}><PhotoImage photo={photo} contain /></View>{photo.kind === "illustration" && <Text style={s.imageKind}>Illustration</Text>}</View>}
            <View style={s.itemText}><Text style={[s.amount, p.large && s.large]}>{item.amount}</Text><Text style={[s.itemTitle, p.large && s.large]}>{item.name}</Text></View>
            <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.check, checked && s.checked]}>{checked ? "✓" : "○"}</Text>
          </Pressable>;
        })}
      </View>
    </View>}

    {card.kind === "tool" && <View>
      <Text style={[s.body, p.large && s.large]}>Practise any skill before you start. You can come back to this page.</Text>
      <View style={s.list}>
        {p.skills.map(skill => <Pressable key={skill.id} accessibilityRole="button" accessibilityLabel={`Learn ${skill.title}`} onPress={() => openSkill(skill)} style={s.skill}>
          <Text style={[s.itemTitle, p.large && s.large]}>{skill.title}</Text><Text style={s.linkText}>Show me →</Text>
        </Pressable>)}
      </View>
      <Pressable accessibilityRole="button" onPress={() => { p.onStop(); p.onLearn(); }} style={s.learn}><Text style={s.linkText}>Open the Learn page →</Text></Pressable>
      <Text accessibilityRole="header" style={[s.sectionTitle, p.large && s.largeTitle]}>Gather your tools</Text>
      <View style={s.list}>
        {r.tools.map((tool, i) => {
          const photo = getToolPhoto(tool), measure = measuringToolLabel(tool), id = `tool-${i}`, checked = p.ready.includes(id);
          return <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked }} aria-checked={checked} accessibilityLabel={tool} onPress={() => p.onToggle(id)} style={[s.item, checked && s.itemReady, p.large && s.stacked]}>
            {(measure || photo) && <View style={[s.toolPhoto, p.large && s.largePhoto]}>{measure ? <MeasuringSpoonArt label={measure} /> : photo && <PhotoImage photo={photo} contain />}</View>}
            <View style={s.itemText}><Text style={[s.itemTitle, p.large && s.large]}>{tool}</Text>{measure && <Text style={s.small}>Use a spoon with this marking.</Text>}</View>
            <Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[s.check, checked && s.checked]}>{checked ? "✓" : "○"}</Text>
          </Pressable>;
        })}
      </View>
    </View>}

    {card.kind === "review" && <View>
      <Text style={[s.body, p.large && s.large]}>Check every cooking step and safety note with your helper before you start.</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSteps }} onPress={() => setShowSteps(value => !value)} style={s.previewToggle}><Text style={s.linkText}>{showSteps ? "Hide full recipe −" : "Review full recipe +"}</Text></Pressable>
      {showSteps && <View style={s.preview}>
        <Text style={[s.body, p.large && s.large]}>{r.description}</Text>
        <Text style={s.small}>{r.servings} servings · about {r.minutes} minutes</Text>
        <Text style={[s.body, p.large && s.large]}>{r.allergens.length ? `Contains: ${r.allergens.join(", ")}.` : "No allergens listed. Check every ingredient label."}</Text>
        {r.ingredients.map(item => <Text key={item.id} style={[s.body, p.large && s.large]}>{item.amount} {item.name}</Text>)}
        <Text style={[s.body, p.large && s.large]}>Tools: {r.tools.join(". ")}</Text>
        {r.steps.map((step, i) => <View key={step.id} style={s.previewStep}>
          <Text accessibilityRole="header" style={[s.previewTitle, p.large && s.large]}>Step {i + 1}: {step.title}</Text>
          <TechnicalInstruction text={step.instruction} terms={p.skills} onSelect={openSkill} style={[s.body, p.large && s.large]} />
          {!!step.timer && <Text style={s.small}>Timer: {previewTimerLabel(step.timer)}</Text>}
          {step.safety && <View style={s.previewSafety}><Text style={s.allergyTitle}>{step.safety.title}</Text><Text style={[s.body, p.large && s.large]}>{step.safety.message}</Text>{step.safety.helper && <Text style={s.small}>Your helper does this step.</Text>}</View>}
          <Pressable accessibilityRole="button" style={s.previewToggle} onPress={() => read(step.title + ". " + step.instruction + ". " + (step.safety?.message || ""))}><Text style={s.linkText}>{p.speaking ? "Stop reading" : `Read step ${i + 1}`}</Text></Pressable>
        </View>)}
        {r.sources?.map((source, i) => <Pressable key={i} accessibilityRole="link" style={s.sourceLink} onPress={() => void Linking.openURL(source.url).catch(() => Alert.alert("Could not open the link", "Check your internet connection."))}><Text style={s.linkText}>{source.title || "Recipe source"} ↗</Text></Pressable>)}
      </View>}
      {r.origin === "gemini" && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: p.helperChecked }} aria-checked={p.helperChecked} onPress={p.onHelper} style={s.confirm}><Text style={s.linkText}>{p.helperChecked ? "✓" : "○"}</Text><Text style={[s.body, p.large && s.large, { flex: 1 }]}>My helper and I have checked this recipe.</Text></Pressable>}
    </View>}

    <Pressable accessibilityRole="button" onPress={() => read(card.text)} style={s.read}><Text style={s.linkText}>{p.speaking ? "Stop reading" : "◖ Read this page"}</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: needsHelper }} disabled={needsHelper} onPress={() => card.kind === "review" ? p.onStart() : go(index + 1)} style={[s.primary, needsHelper && s.disabled]}><Text style={s.primaryText}>{card.kind === "cover" ? "Let’s get ready →" : card.kind === "ingredient" ? "Next: skills and tools →" : card.kind === "tool" ? "Next: check recipe →" : "Start cooking →"}</Text></Pressable>
    {index > 0 && <Pressable accessibilityRole="button" onPress={() => go(index - 1)} style={s.read}><Text style={s.linkText}>← Previous page</Text></Pressable>}
  </View>;
}

export function measuringToolLabel(title: string): string | null {
  const text = title.toLowerCase().trim().replace(/[-–]/g, " ").replace(/\s+/g, " ");
  // Full-string matches prevent partial fractions or mixed sets acquiring a false capacity.
  const match = /^(?:(quarter|half|¼|½|1\/4|1\/2|1|one)\s*)?(?:measuring\s+)?(teaspoon|tsp|tablespoon|tbsp)(?:\s+(?:measuring\s+)?spoon)?(?:\s*\((\d+(?:\.\d+)?)\s*ml\))?$/.exec(text);
  if (!match) return null;
  const fraction = match[1] || "1", tsp = match[2] === "teaspoon" || match[2] === "tsp";
  let label: string, millilitres: number;
  if (tsp && ["quarter", "¼", "1/4"].includes(fraction)) { label = "¼ tsp"; millilitres = 1.25; }
  else if (tsp && ["half", "½", "1/2"].includes(fraction)) { label = "½ tsp"; millilitres = 2.5; }
  else if (["1", "one"].includes(fraction)) { label = tsp ? "1 tsp" : "1 tbsp"; millilitres = tsp ? 5 : 15; }
  else return null;
  if (match[3] && Number(match[3]) !== millilitres) return null;
  return `${label} · ${millilitres} mL`;
}
export function previewTimerLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60), remainder = seconds % 60;
  return [minutes ? `${minutes} minute${minutes === 1 ? "" : "s"}` : "", remainder ? `${remainder} second${remainder === 1 ? "" : "s"}` : ""].filter(Boolean).join(" ");
}
function MeasuringSpoonArt({ label }: { label: string }) {
  const size = label.includes("tbsp") ? 38 : label.startsWith("1 tsp") ? 29 : label.startsWith("½") ? 24 : 20;
  return <View accessible accessibilityRole="image" accessibilityLabel={`Measuring spoon illustration, ${label}. Illustration only; use a spoon with this marking.`} style={s.measureArt}>
    <Text style={s.measureLabel}>{label}</Text>
    <View style={s.measureSpoon}><View style={[s.measureBowl, { width: size, height: Math.round(size * 0.72) }]} /><View style={[s.measureHandle, { width: Math.max(34, 70 - size / 2) }]} /></View>
    <Text style={s.measureCaption}>Illustration</Text>
  </View>;
}
const s = StyleSheet.create({
  topline: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  link: { minHeight: 48, justifyContent: "center" }, linkText: { color: "#315E83", fontWeight: "600", fontSize: 16, lineHeight: 23 },
  save: { minHeight: 44, borderRadius: 24, backgroundColor: "#DFEDF8", paddingHorizontal: 17, justifyContent: "center" },
  cardCount: { textAlign: "right", color: "#536C80", fontSize: 14, marginVertical: 8 },
  cover: { backgroundColor: "#DCECF7", borderRadius: 30, borderWidth: 1, borderColor: "#C8DEED", padding: 20, overflow: "hidden", marginTop: 10 },
  coverImage: { width: "100%", height: 230, overflow: "hidden", borderRadius: 22, backgroundColor: "#F7FAFE", marginBottom: 14 },
  title: { fontFamily: Platform.OS === "ios" ? "Georgia" : "serif", fontStyle: "italic", fontSize: 34, lineHeight: 39, letterSpacing: -0.7, color: "#243D56", marginBottom: 12 },
  pageTitle: { color: "#243D56", fontSize: 29, lineHeight: 38, fontWeight: "600", marginTop: 10, marginBottom: 18 },
  sectionTitle: { color: "#243D56", fontSize: 25, lineHeight: 34, fontWeight: "600", marginTop: 22 }, largeTitle: { fontSize: 35, lineHeight: 43 },
  body: { color: "#243D56", fontSize: 17, lineHeight: 25 }, small: { color: "#536C80", fontSize: 15, lineHeight: 23 }, large: { fontSize: 23, lineHeight: 32 },
  allergy: { padding: 16, backgroundColor: "#FCF1DD", borderRadius: 20, gap: 7, marginBottom: 18, borderWidth: 1, borderColor: "#ECDABA" },
  allergyTitle: { fontSize: 18, lineHeight: 25, fontWeight: "700", color: "#74502E" },
  list: { gap: 12, marginTop: 14 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderColor: "#D2E2EE", borderRadius: 22, backgroundColor: "#FFFFFF", padding: 12, minHeight: 76 },
  itemReady: { backgroundColor: "#E5F1EA", borderColor: "#8CB79E" }, stacked: { flexDirection: "column", alignItems: "flex-start" },
  thumbColumn: { width: 78 }, largeThumbColumn: { width: "100%" },
  itemPhoto: { width: 78, height: 78, borderRadius: 14, overflow: "hidden", backgroundColor: "#F7FAFE" },
  toolPhoto: { width: 86, height: 88, borderRadius: 14, overflow: "hidden", backgroundColor: "#F7FAFE" }, largePhoto: { width: "100%", height: 150 },
  imageKind: { color: "#536C80", fontSize: 11, lineHeight: 16, textAlign: "center", marginTop: 3 },
  itemText: { flex: 1, minWidth: 0, gap: 4 }, amount: { color: "#315E83", fontSize: 17, lineHeight: 24, fontWeight: "700" }, itemTitle: { color: "#243D56", fontSize: 17, lineHeight: 25, fontWeight: "600", flexShrink: 1 },
  check: { color: "#315E83", fontSize: 24, lineHeight: 30 }, checked: { color: "#38664F" },
  skill: { padding: 16, minHeight: 60, backgroundColor: "#EAF2F9", borderWidth: 1, borderColor: "#D2E2EE", borderRadius: 18, gap: 5 },
  learn: { minHeight: 48, justifyContent: "center", paddingVertical: 12, marginTop: 6 },
  preview: { padding: 16, gap: 8, borderWidth: 1, borderColor: "#CCDDEA", borderRadius: 20, backgroundColor: "#F7FAFE" },
  previewToggle: { minHeight: 48, justifyContent: "center", paddingVertical: 10, marginVertical: 6 },
  previewStep: { paddingTop: 18, marginTop: 8, borderTopWidth: 1, borderColor: "#CCDDEA", gap: 10 },
  previewTitle: { color: "#243D56", fontSize: 18, lineHeight: 26, fontWeight: "700" }, previewSafety: { backgroundColor: "#FCF1DD", borderRadius: 14, padding: 12, gap: 6 },
  sourceLink: { minHeight: 44, justifyContent: "center" },
  confirm: { flexDirection: "row", gap: 10, padding: 16, marginTop: 16, backgroundColor: "#FFFFFF", borderRadius: 15, alignItems: "center", minHeight: 54, borderWidth: 1, borderColor: "#CCDDEA" },
  primary: { minHeight: 58, backgroundColor: "#315E83", borderRadius: 19, alignItems: "center", justifyContent: "center", padding: 16, marginTop: 16 }, primaryText: { color: "#FFFFFF", fontSize: 18, lineHeight: 25, fontWeight: "600", textAlign: "center" }, disabled: { opacity: 0.45 },
  read: { minHeight: 48, justifyContent: "center", alignItems: "center", marginTop: 14 },
  measureArt: { flex: 1, backgroundColor: "#F8FCFF", justifyContent: "center", alignItems: "center", gap: 6, padding: 4 },
  measureLabel: { color: "#243D56", fontSize: 12, lineHeight: 17, fontWeight: "700", textAlign: "center" },
  measureSpoon: { flexDirection: "row", alignItems: "center" },
  measureBowl: { borderWidth: 2, borderColor: "#315E83", borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 13, borderBottomRightRadius: 13, backgroundColor: "#DFEDF8" },
  measureHandle: { height: 5, marginLeft: -2, borderRadius: 4, backgroundColor: "#315E83" }, measureCaption: { color: "#536C80", fontSize: 11, lineHeight: 15, textAlign: "center" },
});
