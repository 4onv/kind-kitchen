import React, { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import type { Term } from "./types";
import { getGuidePhoto, photos } from "./photoCatalog";
import PhotoViewer, { PhotoImage } from "./PhotoViewer";
import MeasurementGuide from "./MeasurementGuide";
import { getSkillCards } from "./stepSkills";

type Props = {
  term: Term;
  onClose: () => void;
  onRead?: (text: string) => void | Promise<void>;
  onStop?: () => void | Promise<void>;
  onStepChange?: () => void;
  speaking?: boolean;
  large?: boolean;
  closeLabel?: string;
};

/** One short teaching card at a time; its container can provide scrolling. */
export default function SkillLesson({ term, onClose, onRead, onStop, onStepChange, speaking = false, large = false, closeLabel = "Close lesson" }: Props) {
  const cards = useMemo(() => getSkillCards(term), [term]);
  const [index, setIndex] = useState(0), [showPhoto, setShowPhoto] = useState(false);
  useEffect(() => { setIndex(0); setShowPhoto(false); }, [term.id]);
  const safeIndex = Math.min(index, cards.length - 1), current = cards[safeIndex];
  const fractionalSpoon = current.measurement === "half-teaspoon" || current.measurement === "quarter-teaspoon";
  const photo = fractionalSpoon ? photos.spoons : getGuidePhoto(current.visual, undefined, { title: term.title, instruction: current.instruction });
  function close() { void onStop?.(); onClose(); }
  function go(next: number) {
    void onStop?.(); setIndex(next); onStepChange?.();
    AccessibilityInfo.announceForAccessibility(`Card ${next + 1} of ${cards.length}. ${cards[next].title}. ${cards[next].instruction}`);
  }
  return <View style={styles.lesson}>
    <View style={styles.top}>
      <Text style={styles.kicker}>A little kitchen know-how</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={styles.close}><Text style={styles.closeText}>Close ×</Text></Pressable>
    </View>
    <Text accessibilityRole="header" style={[styles.title, large && styles.titleLarge]}>{term.title}</Text>
    <View style={styles.progressRow}>
      <Text style={styles.count}>Card {safeIndex + 1} of {cards.length}</Text>
      <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: cards.length, now: safeIndex + 1, text: `Card ${safeIndex + 1} of ${cards.length}` }}>
        <View style={[styles.progress, { width: `${((safeIndex + 1) / cards.length) * 100}%` }]} />
      </View>
    </View>
    <View key={`${term.id}:${safeIndex}`} style={styles.card}>
      {current.helper && <View style={styles.helper}><Text style={styles.helperText}>With your trusted helper</Text></View>}
      <Text accessibilityRole="header" style={[styles.cardTitle, large && styles.titleLarge]}>{current.title}</Text>
      <Text style={[styles.instruction, large && styles.large]}>{current.instruction}</Text>
      {current.photo === false ? null : current.measurement ? <>
        {safeIndex === 0 && <>
          <Pressable accessibilityRole="button" accessibilityLabel={`Look closer at the real ${photo.title.toLowerCase()} and its labels`} onPress={() => setShowPhoto(true)} style={[styles.photo, styles.measurementPhoto]}>
            <PhotoImage photo={photo} contain />
          </Pressable>
          <Text style={styles.caption}>Real tool reference · check the label on your tool.</Text>
        </>}
        <MeasurementGuide kind={current.measurement} term={term} large={large} compact />
      </> : <>
        <Pressable accessibilityRole="button" accessibilityLabel={`Look closer at the ${photo.title.toLowerCase()} photograph`} onPress={() => setShowPhoto(true)} style={styles.photo}>
          <PhotoImage photo={photo} contain />
        </Pressable>
        <Text style={styles.caption}>{photo.caption}</Text>
      </>}
      <View style={styles.actions}>
        {onRead && <Pressable accessibilityRole="button" accessibilityLabel={speaking ? "Stop reading this card" : "Read this card aloud"} onPress={() => { if (speaking) void onStop?.(); else void onRead(`${current.title}. ${current.instruction}`); }} style={styles.read}>
          <Text style={styles.readText}>{speaking ? "Stop reading" : "Read this card"}</Text>
        </Pressable>}
        {current.photo !== false && <Pressable accessibilityRole="button" onPress={() => setShowPhoto(true)} style={styles.photoLink}><Text style={styles.photoLinkText}>Look closer ↗</Text></Pressable>}
      </View>
    </View>
    <View style={styles.navigation}>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: safeIndex === 0 }} disabled={safeIndex === 0} onPress={() => go(safeIndex - 1)} style={[styles.back, safeIndex === 0 && styles.disabled]}><Text style={styles.backText}>← Back</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => safeIndex === cards.length - 1 ? close() : go(safeIndex + 1)} style={styles.next}><Text style={[styles.nextText, large && styles.large]}>{safeIndex === cards.length - 1 ? closeLabel : "Next card →"}</Text></Pressable>
    </View>
    <Text style={styles.footer}>Take your time. Your recipe keeps its own amounts and safety checks.</Text>
    <PhotoViewer photo={photo} visible={showPhoto} onClose={() => setShowPhoto(false)} />
  </View>;
}

const styles = StyleSheet.create({
  lesson: { width: "100%", gap: 16 }, top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, kicker: { flex: 1, fontFamily: "Georgia", fontStyle: "italic", fontSize: 17, lineHeight: 24, color: "#536C80" },
  close: { minHeight: 48, minWidth: 76, justifyContent: "center", alignItems: "center", borderRadius: 16, paddingHorizontal: 14, backgroundColor: "#DFEDF8" }, closeText: { color: "#243D56", fontSize: 16, fontWeight: "600" },
  title: { fontSize: 32, lineHeight: 39, color: "#243D56", fontWeight: "600" }, titleLarge: { fontSize: 32, lineHeight: 41 }, progressRow: { flexDirection: "row", alignItems: "center", gap: 16 }, count: { color: "#536C80", fontSize: 15, lineHeight: 22 }, track: { flex: 1, height: 7, borderRadius: 4, backgroundColor: "#DFEDF8", overflow: "hidden" }, progress: { height: "100%", borderRadius: 4, backgroundColor: "#315E83" },
  card: { backgroundColor: "white", borderRadius: 24, borderWidth: 1, borderColor: "#D5E4F0", padding: 20, gap: 16 }, cardTitle: { fontSize: 25, lineHeight: 33, fontWeight: "600", color: "#243D56" }, instruction: { fontSize: 21, lineHeight: 31, color: "#243D56" }, large: { fontSize: 25, lineHeight: 35 },
  helper: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 8, borderRadius: 13, backgroundColor: "#F5E4B8" }, helperText: { color: "#574620", fontSize: 15, lineHeight: 22, fontWeight: "600" },
  photo: { width: "100%", height: 200, borderRadius: 18, overflow: "hidden", backgroundColor: "#F3F8FC" }, caption: { color: "#536C80", fontSize: 14, lineHeight: 21 }, actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }, read: { minHeight: 48, justifyContent: "center", paddingHorizontal: 16, backgroundColor: "#DFEDF8", borderRadius: 15 }, readText: { color: "#243D56", fontSize: 17, lineHeight: 24, fontWeight: "600" }, photoLink: { minHeight: 48, justifyContent: "center", paddingHorizontal: 10 }, photoLinkText: { color: "#315E83", fontSize: 15, lineHeight: 22, textDecorationLine: "underline" },
  measurementPhoto: { height: 135 },
  navigation: { flexDirection: "row", gap: 12 }, back: { minWidth: 95, minHeight: 56, borderRadius: 18, justifyContent: "center", alignItems: "center", padding: 12, backgroundColor: "#DFEDF8" }, backText: { fontSize: 18, lineHeight: 26, fontWeight: "600", color: "#243D56" }, next: { flex: 1, minHeight: 56, borderRadius: 18, justifyContent: "center", alignItems: "center", padding: 14, backgroundColor: "#315E83" }, nextText: { color: "white", fontSize: 19, lineHeight: 27, fontWeight: "600", textAlign: "center" }, disabled: { opacity: 0.45 }, footer: { color: "#536C80", fontSize: 14, lineHeight: 21 },
});
