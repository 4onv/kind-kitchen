import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Visual } from "./types";
import { getGuidePhoto } from "./photoCatalog";
import PhotoViewer, { PhotoImage } from "./PhotoViewer";

export default function VisualGuide({
  kind,
  size = 280,
  expanded = false,
  onClose = () => {},
  recipeId,
  title,
  instruction,
  recipeTitle,
  caption: showCaption = true,
  thumbnail: thumbnailProp,
}: {
  kind: Visual;
  size?: number;
  expanded?: boolean;
  onClose?: () => void;
  recipeId?: string;
  title?: string;
  instruction?: string;
  recipeTitle?: string;
  caption?: boolean;
  thumbnail?: boolean;
}) {
  const photo = getGuidePhoto(kind, recipeId, { title, instruction, recipeTitle });
  const width = Number.isFinite(size) ? Math.max(80, size) : 280;
  const thumbnail = thumbnailProp ?? width <= 120;
  return (
    <View style={[styles.frame, { width }]}>
      <View style={[styles.image, { height: width * 0.75 }]}>
        <PhotoImage photo={photo} contain />
      </View>
      {!thumbnail && showCaption && <Text style={styles.caption}>{photo.title} · {photo.kind === "illustration" ? "illustration" : "photo"} reference</Text>}
      <PhotoViewer photo={photo} visible={expanded} onClose={onClose} />
    </View>
  );
}
const styles = StyleSheet.create({
  frame: {
    maxWidth: "100%",
    alignSelf: "center",
    gap: 12,
    paddingVertical: 10,
  },
  image: {
    width: "100%",
    overflow: "hidden",
    borderRadius: 16,
    backgroundColor: "#F1EEE6",
  },
  caption: {
    color: "#4D5F50",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    paddingHorizontal: 8,
  },
});
