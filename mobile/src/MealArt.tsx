import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { getRecipePhoto } from "./photoCatalog";
import { PhotoImage } from "./PhotoViewer";

/** Photo covers fill the recipe card; size is retained for existing callers. */
export default function MealArt({
  recipeId,
  recipeTitle,
}: {
  recipeId: string;
  recipeTitle?: string;
  size?: number;
}) {
  const photo = getRecipePhoto(recipeId, recipeTitle);
  return (
    <View style={styles.frame}>
      <PhotoImage photo={photo} />
      <View style={styles.caption}>
        <Text style={styles.captionText}>{photo.caption}</Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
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
