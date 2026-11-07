import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";

export default function KitchenHero({ saved = false }: { saved?: boolean }) {
  return (
    <View style={styles.panel}>
      <View
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 380 210"
          preserveAspectRatio="xMidYMid slice"
        >
          <Ellipse
            cx="195"
            cy="175"
            rx="205"
            ry="157"
            stroke="#FFFFFF"
            strokeWidth="1"
            fill="none"
          />
          <Circle cx="325" cy="44" r="18" fill="#F8E8B8" />
          <Path
            d="M-20 193 C15 151 41 163 56 177 C78 146 115 160 126 182 C148 169 166 177 177 210 H-20Z"
            fill="#F5FAFF"
          />
          <Path
            d="M270 210 C271 182 294 170 311 185 C330 153 362 164 371 181 C395 172 415 189 421 210Z"
            fill="#F5FAFF"
          />
          <Path
            d="M297 86 l0 10 M292 91 l10 0"
            stroke="#739DB9"
            strokeWidth="1.5"
          />
        </Svg>
      </View>
      <Text style={styles.eyebrow}>
        {saved ? "YOUR RECIPE BOOK" : "WELCOME TO YOUR KITCHEN"}
      </Text>
      <Text accessibilityRole="header" style={styles.heading}>
        {saved
          ? "Your favourites,\nready for you."
          : "Good food.\nYour own pace."}
      </Text>
      <Text style={styles.caption}>
        {saved
          ? "Familiar recipes to make again."
          : "One small step at a time."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#D8EBF7",
    borderRadius: 28,
    padding: 20,
    paddingBottom: 22,
    marginBottom: 22,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#C8DEED",
  },
  eyebrow: {
    fontSize: 10,
    lineHeight: 16,
    fontWeight: "700",
    letterSpacing: 1.6,
    color: "#44667E",
    marginBottom: 8,
  },
  heading: {
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontSize: 32,
    lineHeight: 36,
    fontStyle: "italic",
    letterSpacing: -1,
    color: "#243D56",
  },
  caption: { fontSize: 15, lineHeight: 22, marginTop: 8, color: "#3F5F78" },
});
