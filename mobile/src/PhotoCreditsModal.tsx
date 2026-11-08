import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { photoCredits } from "./photoCatalog";
import { PhotoAttribution, PhotoImage } from "./PhotoViewer";

export default function PhotoCreditsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="none" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            Image credits
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={styles.close}
          >
            <Text style={styles.closeText}>Close ×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.body}>
            Real photographs and AI-generated ingredient illustrations are
            identified separately below. Food images are examples; follow your
            recipe's ingredient list and amounts. Tool images identify equipment
            and do not demonstrate a cooking technique.
          </Text>
          {photoCredits.map((photo) => (
            <View key={photo.id} style={styles.entry}>
              <Text accessibilityRole="header" style={styles.photoTitle}>
                {photo.title}
              </Text>
              <View style={styles.thumbnail}>
                <PhotoImage photo={photo} contain />
              </View>
              <Text style={styles.body}>{photo.description}</Text>
              <PhotoAttribution photo={photo} />
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FAF8F3" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    gap: 12,
    borderBottomWidth: 1,
    borderColor: "#E3E5DB",
  },
  title: { flex: 1, fontSize: 25, fontWeight: "700", color: "#293D33" },
  close: {
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: "#E9EFDF",
  },
  closeText: { color: "#365D46", fontWeight: "700", fontSize: 17 },
  content: {
    width: "100%",
    maxWidth: 700,
    alignSelf: "center",
    padding: 24,
    paddingBottom: 40,
    gap: 24,
  },
  body: { fontSize: 17, lineHeight: 27, color: "#293D33" },
  entry: { gap: 14, paddingTop: 20, borderTopWidth: 1, borderColor: "#E3E5DB" },
  photoTitle: {
    fontSize: 23,
    lineHeight: 31,
    fontWeight: "600",
    color: "#293D33",
  },
  thumbnail: {
    width: "100%",
    height: 190,
    borderRadius: 18,
    backgroundColor: "#F0EEE6",
    overflow: "hidden",
  },
});
