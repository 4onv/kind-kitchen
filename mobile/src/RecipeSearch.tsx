import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import type { ConnectionState } from "./connection";
import { normalizeRecipeSourceUrl } from "./recipeSource.mjs";
export type RecipeSearchProps = {
  query: string;
  correctedQuery?: string | null;
  retryAt?: number;
  onChangeQuery: (text: string) => void;
  onSearch: (query?: string) => void;
  onUseLink: (url: string) => void;
  onCancel: () => void;
  busy: boolean;
  elapsed: number;
  connection: ConnectionState;
  onConnect: () => void;
  error: { title: string; message: string; retryable: boolean } | null;
  onClearError: () => void;
  onShowLibrary: () => void;
  large: boolean;
};
export default function RecipeSearch(p: RecipeSearchProps) {
  const [now, setNow] = useState(Date.now);
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [submittedLink, setSubmittedLink] = useState<string | null>(null);
  useEffect(() => {
    if (!p.retryAt) return;
    const timer = setInterval(() => {
      const next = Date.now();
      setNow(next);
      if (next >= p.retryAt!) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [p.retryAt]);
  const retrySeconds = Math.max(0, Math.ceil(((p.retryAt || 0) - now) / 1000));
  const retryTime = p.retryAt ? new Date(p.retryAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
  const seconds = Math.max(0, Math.floor(p.elapsed || 0));
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const text = [styles.body, p.large && styles.large];
  const canSearch = p.query.trim().length >= 3 && !p.busy;
  const action = (
    label: string,
    onPress: () => void,
    secondary = false,
    disabled = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        secondary && styles.secondary,
        disabled && styles.disabled,
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text
        style={[
          styles.actionText,
          secondary && { color: "#315E83" },
          p.large && styles.large,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Find a recipe
      </Text>
      <Text style={styles.hint}>Search for a meal or an ingredient.</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel="Search recipes or ingredients"
          accessibilityHint="Type a meal, then tap Find a recipe."
          value={p.query}
          onChangeText={p.onChangeQuery}
          editable={!p.busy}
          maxLength={180}
          returnKeyType="search"
          autoCapitalize="none"
          placeholder="Try tomato pasta"
          placeholderTextColor="#617B90"
          onSubmitEditing={() => canSearch && p.onSearch()}
          style={[styles.input, p.large && styles.large]}
        />
        {!!p.query && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear recipe search"
            disabled={p.busy}
            onPress={() => p.onChangeQuery("")}
            style={styles.clear}
          >
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        )}
      </View>
      {!!p.query &&
        !p.busy &&
        action("Find a recipe", () => {
          setSubmittedLink(null);
          p.onSearch();
        }, false, !canSearch)}
      {p.query.length > 0 && p.query.trim().length < 3 && (
        <Text style={styles.hint}>Type at least 3 letters.</Text>
      )}
      {!!p.correctedQuery && (
        <Text accessibilityLiveRegion="polite" style={[styles.hint, p.large && styles.large]}>
          Using “{p.correctedQuery}” for this search.
        </Text>
      )}
      <View style={styles.sourcePanel}>
        <Text style={styles.sourceTitle}>Use a recipe link</Text>
        <Text style={styles.hint}>
          Paste a public recipe page, video, or reel link. Some sites limit access;
          check the guide with your helper.
        </Text>
        <TextInput
          accessibilityLabel="Recipe website, video, or reel link"
          accessibilityHint="Paste a public HTTPS link, then tap Make a guide from this link."
          value={sourceUrl}
          onChangeText={(value) => {
            setSourceUrl(value);
            setSourceError("");
            setSubmittedLink(null);
          }}
          editable={!p.busy}
          maxLength={2048}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="https://..."
          placeholderTextColor="#617B90"
          style={[styles.input, p.large && styles.large]}
        />
        {!!sourceError && (
          <Text accessibilityRole="alert" style={styles.hint}>
            {sourceError}
          </Text>
        )}
        {!!sourceUrl.trim() &&
          action(
            "Make a guide from this link",
            () => {
              const normalized = normalizeRecipeSourceUrl(sourceUrl);
              if (!normalized) {
                setSourceError("Enter a valid public HTTPS link.");
                return;
              }
              setSourceError("");
              setSubmittedLink(normalized);
              p.onUseLink(normalized);
            },
            false,
            p.busy,
          )}
      </View>
      {p.connection === "checking" && !p.busy && (
        <Text accessibilityLiveRegion="polite" style={styles.status}>
          Connecting automatically…
        </Text>
      )}
      {p.busy && (
        <View style={styles.panel}>
          <View style={styles.busyHeading}>
            <ActivityIndicator color="#315E83" />
            <Text accessibilityRole="header" style={styles.panelTitle}>
              Getting your cooking guide
            </Text>
          </View>
          <Text style={text}>
            Preparing your steps. Allow about a minute. You can cancel while you wait.
          </Text>
          <Text style={styles.time} accessibilityLabel={`Time elapsed ${time}`}>
            Time elapsed {time}
          </Text>
          {action("Cancel recipe search", p.onCancel, true)}
        </View>
      )}
      {p.error && !p.busy && (
        <View style={[styles.panel, styles.error]}>
          <Text accessibilityRole="header" style={styles.panelTitle}>
            {p.error.title}
          </Text>
          <Text accessibilityLiveRegion="polite" style={text}>
            {p.error.message}
          </Text>
          {!!p.retryAt && (
            <View style={{ gap: 5 }}>
              <Text style={text}>
                {retrySeconds > 0 ? `You can try this search again at ${retryTime}.` : "You can try this search again now."}
              </Text>
              {retrySeconds > 0 && (
                <Text accessibilityLiveRegion="none" style={styles.time}>
                  Time to retry {Math.floor(retrySeconds / 60)}:{String(retrySeconds % 60).padStart(2, "0")}
                </Text>
              )}
            </View>
          )}
          {p.error.retryable && action("Try again", () => {
            if (submittedLink) p.onUseLink(submittedLink);
            else p.onSearch();
          }, false, retrySeconds > 0)}
          {action(
            "Use a ready recipe",
            () => {
              p.onClearError();
              p.onShowLibrary();
            },
            true,
          )}
        </View>
      )}
      {p.connection === "offline" && !p.error && !p.busy && (
        <View style={styles.offline}>
          <Text style={styles.hint}>
            Your saved recipes work offline. New recipes and natural voice need
            internet.
          </Text>
          {action("Try connecting again", p.onConnect, true)}
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  section: { gap: 9 },
  title: {
    fontSize: 23,
    lineHeight: 30,
    fontWeight: "600",
    letterSpacing: -0.6,
    color: "#243D56",
  },
  hint: { fontSize: 14, lineHeight: 22, color: "#536C80" },
  body: { fontSize: 16, lineHeight: 25, color: "#243D56" },
  large: { fontSize: 21, lineHeight: 29 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#B8CFDF",
    borderRadius: 17,
    marginTop: 3,
  },
  sourcePanel: {
    gap: 9,
    marginTop: 10,
    padding: 15,
    borderRadius: 18,
    backgroundColor: "#EAF2F9",
    borderWidth: 1,
    borderColor: "#CCDDEA",
  },
  sourceTitle: {
    color: "#243D56",
    fontSize: 18,
    lineHeight: 25,
    fontWeight: "600",
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 55,
    padding: 15,
    fontSize: 17,
    color: "#243D56",
  },
  clear: {
    minWidth: 55,
    minHeight: 48,
    padding: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  clearText: { fontSize: 14, color: "#315E83", fontWeight: "600" },
  action: {
    minHeight: 52,
    padding: 14,
    borderRadius: 15,
    backgroundColor: "#315E83",
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
  },
  secondary: { backgroundColor: "#E5EFF7" },
  disabled: { opacity: 0.45 },
  status: { fontSize: 12, lineHeight: 18, color: "#536C80" },
  panel: {
    marginTop: 8,
    padding: 18,
    borderRadius: 20,
    backgroundColor: "#EAF2F9",
    gap: 12,
  },
  busyHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  panelTitle: {
    flexShrink: 1,
    fontSize: 19,
    lineHeight: 26,
    color: "#243D56",
    fontWeight: "600",
  },
  error: { backgroundColor: "#FCF1E6" },
  time: { fontSize: 15, color: "#536C80", fontVariant: ["tabular-nums"] },
  offline: { marginTop: 8, gap: 9 },
});
