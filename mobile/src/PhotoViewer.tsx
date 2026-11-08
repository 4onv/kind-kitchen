import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { KitchenPhoto } from "./photoCatalog";
import { cloudPhotoUrl, CLOUD_PHOTO_TIMEOUT_MS } from "./cloudPhoto";

export function PhotoImage({
  photo,
  contain = false,
  enlarged = false,
}: {
  photo: KitchenPhoto;
  contain?: boolean;
  enlarged?: boolean;
}) {
  // A different photo gets a fresh delivery state, including after an earlier failure.
  return <DeliveredPhoto key={`${photo.id}:${enlarged}`} photo={photo} contain={contain} enlarged={enlarged} />;
}

function DeliveredPhoto({ photo, contain, enlarged }: { photo: KitchenPhoto; contain: boolean; enlarged: boolean }) {
  const remote = Platform.OS === "web" || enlarged ? cloudPhotoUrl(photo.id, enlarged ? 1280 : 640) : null;
  const localPlaceholder = Platform.OS !== "web" && enlarged;
  const [delivery, setDelivery] = useState<"loading" | "ready" | "local">(remote ? "loading" : "local");
  const [localFailed, setLocalFailed] = useState(false);
  useEffect(() => {
    if (delivery !== "loading") return;
    const timer = setTimeout(() => setDelivery(value => value === "loading" ? "local" : value), CLOUD_PHOTO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [delivery]);
  const local = delivery === "local";
  const missing = <View style={styles.missing}><Text style={styles.body}>Photo unavailable. You can still read or listen to the instruction.</Text></View>;
  if (local && localFailed) return missing;
  if (localPlaceholder && remote) {
    return (
      <View style={styles.image}>
        {!localFailed && <Image source={photo.source} style={styles.image} resizeMode={contain ? "contain" : "cover"} fadeDuration={0} accessible={delivery !== "ready"} accessibilityRole="image" accessibilityLabel={photo.description} onError={() => setLocalFailed(true)} />}
        {!local && <Image source={{ uri: remote }} style={[styles.image, styles.overlay, { opacity: delivery === "ready" ? 1 : 0 }]} resizeMode={contain ? "contain" : "cover"} fadeDuration={0} accessible={delivery === "ready"} accessibilityRole="image" accessibilityLabel={photo.description} onLoad={() => setDelivery(value => value === "loading" ? "ready" : value)} onError={() => setDelivery("local")} />}
      </View>
    );
  }
  return (
    <Image
      key={local ? "bundled" : "optimized"}
      source={local ? photo.source : { uri: remote! }}
      style={styles.image}
      resizeMode={contain ? "contain" : "cover"}
      fadeDuration={0}
      accessibilityRole="image"
      accessibilityLabel={photo.description}
      onLoad={() => { if (!local) setDelivery(value => value === "loading" ? "ready" : value); }}
      onError={() => { if (local) setLocalFailed(true); else setDelivery("local"); }}
    />
  );
}

async function openLink(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      "Could not open the link",
      "Please try again when your phone is connected to the internet.",
    );
  }
}

export function PhotoAttribution({ photo }: { photo: KitchenPhoto }) {
  return (
    <View style={styles.credit}>
      <Text style={styles.creditText}>Photo: {photo.author}</Text>
      <Text style={styles.creditText}>{photo.changes}</Text>
      <Pressable
        accessibilityRole="link"
        onPress={() => void openLink(photo.sourceUrl)}
        style={styles.link}
      >
        <Text style={styles.linkText}>Open original photo source ↗</Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        onPress={() => void openLink(photo.licenseUrl)}
        style={styles.link}
      >
        <Text style={styles.linkText}>{photo.license} ↗</Text>
      </Pressable>
    </View>
  );
}

export default function PhotoViewer({
  photo,
  visible,
  onClose,
}: {
  photo: KitchenPhoto;
  visible: boolean;
  onClose: () => void;
}) {
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} animationType="none" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} accessibilityViewIsModal>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            Look closer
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
          <Text accessibilityRole="header" style={styles.photoTitle}>
            {photo.title}
          </Text>
          <View
            style={[
              styles.viewerImage,
              { height: Math.max(190, Math.min(height * 0.44, 480)) },
            ]}
          >
            {visible && <PhotoImage photo={photo} contain enlarged />}
          </View>
          <Text style={styles.body}>{photo.description}</Text>
          <PhotoAttribution photo={photo} />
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
  title: { flex: 1, fontSize: 24, fontWeight: "700", color: "#293D33" },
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
    gap: 18,
  },
  photoTitle: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "600",
    color: "#293D33",
  },
  body: { fontSize: 19, lineHeight: 29, color: "#293D33" },
  viewerImage: {
    width: "100%",
    backgroundColor: "#F0EEE6",
    borderRadius: 18,
    overflow: "hidden",
  },
  image: { width: "100%", height: "100%" },
  overlay: { position: "absolute", top: 0, left: 0 },
  missing: {
    flex: 1,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F0EEE6",
  },
  credit: { borderTopWidth: 1, borderColor: "#E3E5DB", paddingTop: 16, gap: 8 },
  creditText: { fontSize: 14, lineHeight: 22, color: "#657264" },
  link: {
    minHeight: 46,
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingVertical: 10,
  },
  linkText: {
    fontSize: 16,
    lineHeight: 24,
    color: "#365D46",
    textDecorationLine: "underline",
  },
});
