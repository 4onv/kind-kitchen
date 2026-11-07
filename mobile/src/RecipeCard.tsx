import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getRecipePhoto } from "./photoCatalog";
import { PhotoImage } from "./PhotoViewer";
import type { Recipe } from "./types";

export type RecipeCardProps = {
  recipe: Recipe;
  saved: boolean;
  onPress: () => void;
  large: boolean;
};

/** One generous tap target; ingredients and steps open together. */
export default function RecipeCard({
  recipe,
  saved,
  onPress,
  large,
}: RecipeCardProps) {
  const photo = getRecipePhoto(recipe.id, recipe.title);
  const allergenLabel = recipe.allergens.length
    ? `Contains: ${recipe.allergens.join(", ")}`
    : "Allergies: check ingredient labels";
  const servingLabel = `${recipe.servings} serving${recipe.servings === 1 ? "" : "s"}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${recipe.title}. ${recipe.category}. ${recipe.minutes} minutes. ${servingLabel}. ${recipe.steps.length} small steps. ${allergenLabel}.${saved ? " Saved recipe." : ""} See recipe.`}
      accessibilityHint="Opens the ingredients, allergy information, and cooking steps."
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        large && styles.largeCard,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[styles.photograph, large && styles.largePhotograph]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <PhotoImage photo={photo} />
        <View style={styles.photoLabel}>
          <Text style={styles.photoLabelText}>
            {photo.id === "bowl" ? "Tool photo" : "Photo example"}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.labels}>
          <Text style={[styles.category, large && styles.largeMeta]}>
            {recipe.origin === "gemini"
              ? "Your cooking guide"
              : recipe.category}
          </Text>
          {saved && (
            <Text style={[styles.saved, large && styles.largeMeta]}>Saved</Text>
          )}
        </View>
        <Text style={[styles.title, large && styles.largeTitle]}>
          {recipe.title}
        </Text>
        <Text style={[styles.facts, large && styles.largeMeta]}>
          {recipe.minutes} min · {recipe.steps.length} steps · {servingLabel}
        </Text>
        <Text style={[styles.allergens, large && styles.largeMeta]}>
          {allergenLabel}
        </Text>
        <Text style={[styles.action, large && styles.largeAction]}>
          See recipe →
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
    minHeight: 44,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#CCDDEA",
  },
  largeCard: { flexDirection: "column", gap: 13 },
  pressed: { opacity: 0.75 },
  photograph: {
    width: 92,
    height: 108,
    flexShrink: 0,
    borderWidth: 1,
    borderColor: "#CCDDEA",
    borderTopLeftRadius: 17,
    borderTopRightRadius: 17,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    overflow: "hidden",
    backgroundColor: "#DFEDF8",
  },
  largePhotograph: { width: "100%", height: 112 },
  photoLabel: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 5,
    paddingHorizontal: 4,
    backgroundColor: "#243D56ED",
  },
  photoLabelText: {
    color: "#FFFFFF",
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  content: { flex: 1, minWidth: 0, alignSelf: "stretch" },
  labels: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
    marginBottom: 4,
  },
  category: {
    color: "#536C80",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  saved: {
    color: "#315E83",
    backgroundColor: "#F5E4B8",
    paddingHorizontal: 6,
    borderRadius: 4,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  title: {
    color: "#243D56",
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  largeTitle: { fontSize: 25, lineHeight: 33 },
  facts: { color: "#536C80", fontSize: 13, lineHeight: 20, marginTop: 5 },
  allergens: { color: "#243D56", fontSize: 14, lineHeight: 21, marginTop: 5 },
  largeMeta: { fontSize: 18, lineHeight: 27 },
  action: {
    color: "#315E83",
    fontSize: 15,
    lineHeight: 23,
    fontWeight: "700",
    marginTop: 7,
  },
  largeAction: { fontSize: 20, lineHeight: 29 },
});
