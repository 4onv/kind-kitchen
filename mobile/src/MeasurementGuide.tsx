import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Term } from "./types";
import { photos } from "./photoCatalog";
import PhotoViewer, { PhotoImage } from "./PhotoViewer";
import { measurementKindFor, METRIC_MEASURES, type MeasurementKind } from "./stepSkills";

type Props = { term?: Term; instruction?: string; large?: boolean; compact?: boolean; kind?: MeasurementKind };
export const hasMeasurementGuide = ({ term, instruction = "" }: Pick<Props, "term" | "instruction">) => measurementKindFor(term, instruction) !== null;
const names: Record<MeasurementKind, string> = {
  tablespoon: "One tablespoon holds", teaspoon: "One teaspoon holds", "half-teaspoon": "The ½ tsp spoon holds", "quarter-teaspoon": "The ¼ tsp spoon holds",
  cup: "One metric cup holds", "half-cup": "Half a metric cup holds", "level-spoon": "A level spoon", liquid: "Read the liquid line", mass: "Two different measures", scale: "Start at zero",
};

function CupDiagram({ half, example = false }: { half: boolean; example?: boolean }) {
  return <View accessible accessibilityRole="image" accessibilityLabel={`${example ? "Example only. " : ""}Metric measuring cup illustration. The full mark is 250 millilitres. Halfway is 125 millilitres. ${half ? "The liquid is at the 125 millilitre mark." : "The liquid is at the 250 millilitre mark."}`} style={styles.cupRow}>
    <View style={styles.cup}>
      <View style={[styles.liquid, { height: half ? "50%" : "100%" }]} />
      <View style={[styles.cupLine, { top: 0 }]} />
      <View style={[styles.cupLine, { top: "50%" }]} />
    </View>
    <View style={styles.cupLabels}>
      <Text style={styles.mark}>250 mL — full</Text>
      <Text style={[styles.mark, styles.middleMark]}>125 mL — half</Text>
    </View>
  </View>;
}

function ScaleDiagram() {
  return <View accessible accessibilityRole="image" accessibilityLabel="Illustration of an empty bowl on a kitchen scale. The display reads zero grams. The scale has a TARE or ZERO button." style={styles.scaleFrame}>
    <View style={styles.scaleBowl} />
    <View style={styles.scale}>
      <View style={styles.display}><Text style={styles.zero}>0 g</Text></View>
      <View style={styles.tare}><Text style={styles.tareText}>TARE</Text><Text style={styles.tareText}>ZERO</Text></View>
    </View>
  </View>;
}

function AmountDiagram({ kind, compact }: { kind: MeasurementKind; compact: boolean }) {
  if (kind === "cup" || kind === "half-cup" || kind === "liquid") return <CupDiagram half={kind !== "cup"} example={kind === "liquid"} />;
  if (kind === "scale") return <ScaleDiagram />;
  if (kind === "mass") return <View style={styles.unitRow}>
    <View style={styles.unit}><Text style={styles.symbol}>g</Text><Text style={styles.unitName}>grams</Text><Text style={styles.detail}>weight</Text><Text style={styles.detail}>use a scale</Text></View>
    <View style={styles.unit}><Text style={styles.symbol}>mL</Text><Text style={styles.unitName}>millilitres</Text><Text style={styles.detail}>volume</Text><Text style={styles.detail}>use marked measures</Text></View>
  </View>;
  if (kind === "level-spoon") return <View accessible accessibilityRole="image" accessibilityLabel="Side-view illustration. The dry ingredient is flat with the measuring spoon's top edge, with no mound above it." style={styles.levelFrame}>
    <Text style={styles.unitName}>Flat with the top edge</Text>
    <Text style={styles.arrow}>↓</Text>
    <View style={styles.levelSpoon}><View style={styles.levelBowl} /><View style={styles.spoonHandle} /><View style={styles.levelLine} /></View>
  </View>;
  if (kind === "half-teaspoon" || kind === "quarter-teaspoon") {
    const parts = kind === "half-teaspoon" ? 2 : 4;
    return <View style={styles.fraction} accessible accessibilityRole="image" accessibilityLabel={`Amount comparison, not a spoon to half-fill. One teaspoon divided into ${parts} equal parts. One part is ${METRIC_MEASURES[kind].ml} millilitres. Use a spoon marked ${METRIC_MEASURES[kind].label}.`}>
      <Text style={styles.detail}>1 whole teaspoon = 5 mL</Text>
      <View style={styles.fractionBar}>{Array.from({ length: parts }, (_, index) => <View key={index} style={[styles.fractionPart, index === 0 && styles.fractionSelected]}><Text style={[styles.fractionLabel, index === 0 && styles.white]}>{index === 0 ? (parts === 2 ? "½" : "¼") : ""}</Text></View>)}</View>
      <Text style={styles.detail}>1 of {parts} equal amounts</Text>
    </View>;
  }
  if (kind === "tablespoon" && compact) return <View style={styles.equivalence} accessible accessibilityRole="image" accessibilityLabel="Three measuring teaspoons, each 5 millilitres, hold the same amount as one 15 millilitre tablespoon.">
    <View style={styles.teaspoons}>{[1, 2, 3].map(number => <View key={number} style={styles.smallMeasure}><Text style={styles.detail}>1 tsp</Text><Text style={styles.unitName}>5 mL</Text></View>)}</View>
    <Text style={styles.unitName}>= 1 tbsp · 15 mL</Text>
  </View>;
  if (kind === "tablespoon") return <View style={styles.equivalence}>
    <View style={styles.bigMeasure}><Text style={styles.unitName}>1 tbsp</Text><Text style={styles.amount}>15 mL</Text></View>
    <Text style={styles.equals}>=</Text>
    <View style={styles.teaspoons}>{[1, 2, 3].map(number => <View key={number} style={styles.smallMeasure}><Text style={styles.detail}>1 tsp</Text><Text style={styles.unitName}>5 mL</Text></View>)}</View>
    <Text style={styles.detail}>Three teaspoons make one tablespoon.</Text>
  </View>;
  return <View style={styles.bigMeasure}><Text style={styles.unitName}>1 tsp</Text><Text style={styles.amount}>5 mL</Text><Text style={styles.detail}>Look for this label on your measuring spoon.</Text></View>;
}

export default function MeasurementGuide({ term, instruction = "", large = false, compact = false, kind: requestedKind }: Props) {
  const [showPhoto, setShowPhoto] = useState(false);
  const kind = requestedKind || measurementKindFor(term, instruction);
  if (!kind) return null;
  const spoon = ["tablespoon", "teaspoon", "half-teaspoon", "quarter-teaspoon", "level-spoon"].includes(kind);
  const fraction = kind === "half-teaspoon" || kind === "quarter-teaspoon";
  const photo = spoon ? (fraction ? photos.spoons : photos.measuringPair || photos.spoons) : (kind === "scale" || kind === "mass") ? photos.scale : photos.cup;
  const amount = kind in METRIC_MEASURES ? METRIC_MEASURES[kind as keyof typeof METRIC_MEASURES] : null;
  const reminder = kind === "half-teaspoon" || kind === "quarter-teaspoon" ? `Fill the whole spoon marked ${amount!.short}. Do not guess with a larger spoon.`
    : kind === "mass" ? "Keep the unit in your recipe. Grams cannot be swapped for mL."
      : kind === "scale" ? "Tare means zero the display with the empty bowl still on the scale."
        : kind === "liquid" ? "This picture uses 125 mL as an example. Use your recipe’s amount."
          : kind === "level-spoon" ? "Level means flat, without a pile on top."
            : kind === "cup" || kind === "half-cup" ? "Our metric cup is 250 mL. Match the mL marks on your own cup."
              : "Use a marked measuring spoon. Follow your recipe for how many spoonfuls.";
  return <View style={[styles.guide, compact && styles.compact]}>
    <Text accessibilityRole="header" style={[styles.heading, compact && styles.compactHeading, large && styles.headingLarge]}>{names[kind]}</Text>
    {amount && !(compact && kind === "tablespoon") && <Text style={[styles.equation, large && styles.large]}>{amount.label} = {amount.ml} mL</Text>}
    <AmountDiagram kind={kind} compact={compact} />
    <Text style={[styles.reminder, large && styles.large]}>{reminder}</Text>
    <Text style={styles.caption}>Illustration only · not actual size</Text>
    {!compact && photo && <>
      <Pressable accessibilityRole="button" accessibilityLabel={`See the ${photo.title.toLowerCase()} photograph and source`} onPress={() => setShowPhoto(true)} style={styles.photoButton}>
        <View style={styles.photo}><PhotoImage photo={photo} contain /></View>
        <Text style={styles.photoLabel}>See a real {spoon ? "measuring spoon set" : kind === "scale" || kind === "mass" ? "kitchen scale" : "measuring cup"} ↗</Text>
      </Pressable>
      <Text style={styles.credit}>Photo: {photo.author} · {photo.license}</Text>
      <PhotoViewer photo={photo} visible={showPhoto} onClose={() => setShowPhoto(false)} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  guide: { backgroundColor: "#F3F8FC", borderRadius: 24, borderWidth: 1, borderColor: "#D5E4F0", padding: 20, gap: 14, width: "100%" },
  compact: { padding: 16, gap: 10 }, heading: { color: "#243D56", fontFamily: "Georgia", fontStyle: "italic", fontSize: 26, lineHeight: 33 }, headingLarge: { fontSize: 30, lineHeight: 38 },
  compactHeading: { fontSize: 21, lineHeight: 28 },
  equation: { color: "#243D56", fontSize: 20, lineHeight: 28, fontWeight: "600" }, large: { fontSize: 23, lineHeight: 32 },
  reminder: { color: "#243D56", fontSize: 17, lineHeight: 25 }, caption: { color: "#536C80", fontSize: 13, lineHeight: 19 },
  detail: { color: "#36536D", fontSize: 14, lineHeight: 20, textAlign: "center" }, unitName: { color: "#243D56", fontWeight: "600", fontSize: 17, lineHeight: 24, textAlign: "center" },
  amount: { color: "#243D56", fontSize: 31, lineHeight: 39, fontWeight: "700" }, bigMeasure: { backgroundColor: "#DFEDF8", padding: 16, borderRadius: 18, alignItems: "center", gap: 4 },
  equivalence: { alignItems: "center", gap: 8 }, equals: { color: "#243D56", fontSize: 24, fontWeight: "600" }, teaspoons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  smallMeasure: { backgroundColor: "white", borderWidth: 1, borderColor: "#9CB8CF", borderRadius: 14, padding: 8, minWidth: 56, gap: 3 },
  fraction: { gap: 10 }, fractionBar: { flexDirection: "row", height: 54, gap: 4 }, fractionPart: { flex: 1, borderWidth: 1, borderColor: "#89A8C0", backgroundColor: "white", borderRadius: 8, justifyContent: "center", alignItems: "center" },
  fractionSelected: { backgroundColor: "#315E83" }, fractionLabel: { color: "#243D56", fontSize: 26, fontWeight: "600" }, white: { color: "white" },
  cupRow: { width: "100%", flexDirection: "row", justifyContent: "center", gap: 8, paddingTop: 8, paddingBottom: 6 }, cup: { height: 140, width: "30%", maxWidth: 95, flexShrink: 0, borderWidth: 3, borderTopWidth: 0, borderColor: "#315E83", borderBottomLeftRadius: 22, borderBottomRightRadius: 22, overflow: "hidden", backgroundColor: "white" },
  liquid: { position: "absolute", bottom: 0, width: "100%", backgroundColor: "#91BCD9" }, cupLine: { position: "absolute", width: "100%", borderTopWidth: 2, borderColor: "#315E83" },
  cupLabels: { height: 140, flex: 1, minWidth: 0, maxWidth: 150, position: "relative" }, mark: { color: "#243D56", fontSize: 16, lineHeight: 22, flexShrink: 1 }, middleMark: { position: "absolute", top: 60, width: "100%" },
  unitRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, unit: { flexGrow: 1, flexBasis: 120, borderRadius: 18, backgroundColor: "#DFEDF8", padding: 12, alignItems: "center", gap: 4 }, symbol: { color: "#243D56", fontSize: 35, lineHeight: 44, fontWeight: "700" },
  levelFrame: { alignItems: "center", gap: 0, paddingVertical: 8 }, arrow: { fontSize: 28, color: "#315E83", lineHeight: 33 }, levelSpoon: { width: "100%", maxWidth: 210, height: 50, position: "relative" }, levelBowl: { position: "absolute", top: 0, left: 0, width: "43%", height: 40, borderWidth: 3, borderColor: "#315E83", borderBottomLeftRadius: 40, borderBottomRightRadius: 40, backgroundColor: "#F5E4B8" },
  spoonHandle: { position: "absolute", top: 0, left: "42%", width: "57%", height: 9, backgroundColor: "#315E83", borderRadius: 5 }, levelLine: { position: "absolute", top: 0, left: 0, width: "43%", borderTopWidth: 3, borderStyle: "dashed", borderColor: "#243D56" },
  scaleFrame: { width: "100%", alignItems: "center", paddingVertical: 8 }, scaleBowl: { height: 45, width: "55%", maxWidth: 115, borderWidth: 3, borderColor: "#315E83", borderBottomLeftRadius: 55, borderBottomRightRadius: 55, backgroundColor: "white" },
  scale: { width: "100%", maxWidth: 220, padding: 12, borderWidth: 2, borderColor: "#315E83", borderRadius: 18, backgroundColor: "#DFEDF8", flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", alignItems: "center" }, display: { backgroundColor: "white", borderRadius: 8, paddingHorizontal: 18, paddingVertical: 8 }, zero: { fontSize: 26, color: "#243D56", fontWeight: "600" }, tare: { borderRadius: 12, backgroundColor: "#F5E4B8", padding: 8 }, tareText: { fontSize: 12, color: "#243D56", textAlign: "center", fontWeight: "600" },
  photoButton: { overflow: "hidden", borderRadius: 18, backgroundColor: "white", borderWidth: 1, borderColor: "#D5E4F0" }, photo: { height: 145, width: "100%" }, photoLabel: { color: "#315E83", fontSize: 15, lineHeight: 22, padding: 12, fontWeight: "600" }, credit: { color: "#536C80", fontSize: 12, lineHeight: 18 },
});
