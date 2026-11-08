import React from "react";
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { getRecipePhoto } from "./photoCatalog";
import { PhotoImage } from "./PhotoViewer";
import type { Recipe } from "./types";
import { useDishImage } from "./DishImageProvider";

/** Photo covers fill the recipe card; size is retained for existing callers. */
export default function MealArt({
  recipeId,
  recipeTitle,
  recipe,
  autoLoad = true,
  compact = false,
}: {
  recipeId: string;
  recipeTitle?: string;
  size?: number;
  recipe?: Recipe;
  autoLoad?: boolean;
  compact?: boolean;
}) {
  const { picture, retry } = useDishImage(recipe, autoLoad);
  const photo = getRecipePhoto(recipeId, recipeTitle);
  if (recipe?.origin === "gemini") return <View style={styles.frame}>
    {picture?.state === "ready" && picture.uri ? <>
      <Image source={{ uri: picture.uri }} style={StyleSheet.absoluteFill} resizeMode={compact ? "cover" : "contain"} accessibilityLabel={`${recipe.title}. ${picture.image?.generated ? "AI-generated illustration" : "Example dish photograph"}.`} />
      {!compact && <View style={styles.caption}>
        <Text style={styles.captionText}>{picture.image?.generated ? "AI-generated example" : "Dish photo example · ingredients may differ"}</Text>
        {picture.image?.sourceUrl && <Pressable accessibilityRole="link" accessibilityLabel={`Photo credit: ${picture.image.creator}. ${picture.image.license}. Open source.`} onPress={() => void Linking.openURL(picture.image!.sourceUrl!).catch(() => {})}>
          <Text style={styles.credit}>{picture.image.creator} · {picture.image.license} ↗</Text>
        </Pressable>}
      </View>}
    </> : <View style={[styles.placeholder, compact && styles.compactPlaceholder]}>
      {picture?.state === "loading" ? <><ActivityIndicator color="#315E83" accessibilityLabel="Finding a dish picture" />{!compact && <Text style={styles.message}>Finding a dish picture…</Text>}</> : <>
        <Text style={compact ? styles.compactMessage : styles.message}>{compact ? "No picture yet" : picture?.message || "A picture of this dish will appear here."}</Text>
        {!compact && picture?.state === "error" && <Pressable accessibilityRole="button" style={styles.retry} onPress={retry}><Text style={styles.retryText}>Try picture again</Text></Pressable>}
      </>}
    </View>}
  </View>;
  return (
    <View style={styles.frame}>
      <PhotoImage photo={photo} />
      {!compact && <View style={styles.caption}>
        <Text style={styles.captionText}>{photo.caption}</Text>
      </View>}
    </View>
  );
}
const styles = StyleSheet.create({
  placeholder: { flex: 1, justifyContent: "center", alignItems: "center", padding: 18, gap: 12, backgroundColor: "#DFEDF8" },
  message: { color: "#315E83", fontSize: 16, lineHeight: 24, textAlign: "center" },
  retry: { minHeight: 48, justifyContent: "center", backgroundColor: "#FFFFFF", paddingHorizontal: 18, paddingVertical: 10, borderRadius: 18 },
  retryText: { color: "#315E83", fontWeight: "700", fontSize: 16 },
  credit: { color: "#FFFFFF", textDecorationLine: "underline", fontSize: 11, lineHeight: 17, paddingVertical: 4 },
  compactPlaceholder: { padding: 8, gap: 0 },
  compactMessage: { color: "#536C80", fontSize: 12, lineHeight: 18, textAlign: "center" },
  frame: {
    width: "100%",
    height: "100%",
    backgroundColor: "#E9E5DA",
    overflow: "hidden",
  },
  caption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#293D33EC",
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  captionText: { fontSize: 12, lineHeight: 18, color: "#FFFFFF" },
});
