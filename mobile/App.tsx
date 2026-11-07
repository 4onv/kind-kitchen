import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  useAudioPlayer,
  useAudioPlayerStatus,
  setAudioModeAsync,
} from "expo-audio";
import * as Speech from "expo-speech";
import { useKeepAwake } from "expo-keep-awake";
import VisualGuide from "./src/VisualGuide";
import MealArt from "./src/MealArt";
import rawRecipes from "./src/recipes.json";
import rawTerms from "./src/terms.json";
import type { Recipe, Term } from "./src/types";
import { readState, saveState, readToken, saveToken } from "./src/storage";
import { elevenAudio, deviceSpeak, discardAudio } from "./src/voice";
import { fetchWithTimeout } from "./src/network";

const recipes = rawRecipes as Recipe[],
  terms = rawTerms as Term[];
type Tab = "discover" | "saved" | "learn" | "settings";
type Screen = "home" | "detail" | "cook" | "done";
const C = {
  bg: "#FAF8F3",
  ink: "#293D33",
  green: "#365D46",
  muted: "#657264",
  line: "#E3E5DB",
  sage: "#E9EFDF",
  orange: "#AD5935",
  peach: "#FAEBDD",
};
function CookingAwake() {
  useKeepAwake();
  return null;
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Kitchen />
    </SafeAreaProvider>
  );
}
function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
  large = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  large?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        disabled && { opacity: 0.4 },
        pressed && { opacity: 0.8 },
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary && { color: C.green },
          large && { fontSize: 21 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function ReadButton({
  text,
  speaking,
  onRead,
  onStop,
}: {
  text: string;
  speaking: boolean;
  onRead: (text: string) => Promise<void>;
  onStop: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (speaking ? onStop() : void onRead(text))}
      style={styles.read}
    >
      <Text style={styles.readText}>
        {speaking ? "■  Stop reading" : "◖  Read this to me"}
      </Text>
    </Pressable>
  );
}

function Kitchen() {
  const [tab, setTab] = useState<Tab>("discover"),
    [screen, setScreen] = useState<Screen>("home"),
    [selected, setSelected] = useState(recipes[0].id),
    [step, setStep] = useState(0),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [favorites, setFavorites] = useState<string[]>([]),
    [ready, setReady] = useState<string[]>([]),
    [history, setHistory] = useState<string[]>([]),
    [resume, setResume] = useState<{ id: string; step: number } | null>(null);
  const [voice, setVoice] = useState(false),
    [slow, setSlow] = useState(true),
    [large, setLarge] = useState(false),
    [base, setBase] = useState(process.env.EXPO_PUBLIC_API_URL || ""),
    [token, setToken] = useState(""),
    [savedConnection, setSavedConnection] = useState(false),
    [voiceProvider, setVoiceProvider] = useState("Device voice"),
    [speaking, setSpeaking] = useState(false),
    [notice, setNotice] = useState(""),
    [term, setTerm] = useState<Term | null>(null),
    [lesson, setLesson] = useState(false),
    [safetyReady, setSafetyReady] = useState(false),
    [safetyAccepted, setSafetyAccepted] = useState<string | null>(null),
    [remaining, setRemaining] = useState(0),
    [deadline, setDeadline] = useState<number | null>(null),
    [searching, setSearching] = useState(false),
    [ranked, setRanked] = useState<string[] | null>(null),
    [loaded, setLoaded] = useState(false),
    [showConnection, setShowConnection] = useState(false);
  const player = useAudioPlayer(null),
    audioUri = useRef(""),
    voiceEpoch = useRef(0),
    abort = useRef<AbortController | null>(null),
    scroll = useRef<ScrollView>(null),
    searchEpoch = useRef(0);
  const audioStatus = useAudioPlayerStatus(player);
  useEffect(() => {
    if (audioStatus.didJustFinish) setSpeaking(false);
  }, [audioStatus.didJustFinish]);
  const recipe = recipes.find((r) => r.id === selected) || recipes[0],
    current = recipe.steps[step] || recipe.steps[0];
  const txt = [styles.body, large && styles.large];
  useEffect(() => {
    (async () => {
      const s = await readState();
      if (s) {
        setFavorites(
          Array.isArray(s.favorites)
            ? s.favorites.filter((id: string) =>
                recipes.some((r) => r.id === id),
              )
            : [],
        );
        setHistory(
          Array.isArray(s.history)
            ? s.history.filter((id: string) => recipes.some((r) => r.id === id))
            : [],
        );
        setLarge(s.large === true);
        setSlow(s.slow !== false);
        setVoice(s.voice === true);
        if (typeof s.base === "string") setBase(s.base);
        if (
          s.resume &&
          recipes.some(
            (r) =>
              r.id === s.resume.id &&
              Number.isInteger(s.resume.step) &&
              s.resume.step >= 0 &&
              s.resume.step < r.steps.length,
          )
        )
          setResume(s.resume);
      }
      setToken((await readToken().catch(() => null)) || "");
      setLoaded(true);
    })();
    return () => stopVoice();
  }, []);
  useEffect(() => {
    if (loaded)
      void saveState({ favorites, history, large, slow, voice, base, resume });
  }, [favorites, history, large, slow, voice, base, resume, loaded]);
  useEffect(() => {
    setSafetyReady(false);
    setSafetyAccepted(null);
    setDeadline(null);
    setRemaining(current.timer || 0);
    setLesson(false);
    stopVoice();
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (screen === "cook") {
      setResume({ id: recipe.id, step });
      AccessibilityInfo.announceForAccessibility(
        `Step ${step + 1}. ${current.safety ? "Safety check. " + current.safety.message : current.title}`,
      );
      if (voice)
        void narrate(
          current.safety
            ? current.safety.message
            : current.title + ". " + current.instruction,
        );
    }
  }, [screen, step, selected]);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(n);
      if (n === 0) {
        setDeadline(null);
        setNotice("Timer finished. Check the instruction before continuing.");
        AccessibilityInfo.announceForAccessibility("Timer finished");
        if (voice) void narrate("Your timer has finished.");
      }
    };
    tick();
    const i = setInterval(tick, 250);
    return () => clearInterval(i);
  }, [deadline]);
  useEffect(() => {
    const s = AppState.addEventListener("change", (state) => {
      if (state !== "active") stopVoice();
    });
    return () => s.remove();
  }, []);
  function stopVoice() {
    voiceEpoch.current++;
    abort.current?.abort();
    void Speech.stop();
    try {
      player.pause();
    } catch {}
    setSpeaking(false);
    if (audioUri.current) {
      discardAudio(audioUri.current);
      audioUri.current = "";
    }
  }
  async function narrate(text: string) {
    stopVoice();
    const epoch = voiceEpoch.current;
    setSpeaking(true);
    try {
      if (!base || !token) throw Error("Device voice");
      abort.current = new AbortController();
      await setAudioModeAsync({ playsInSilentMode: true });
      const uri = await elevenAudio(
        base,
        token,
        text,
        slow,
        abort.current.signal,
      );
      if (epoch !== voiceEpoch.current) {
        discardAudio(uri);
        return;
      }
      audioUri.current = uri;
      player.replace(uri);
      player.play();
      setVoiceProvider("ElevenLabs");
    } catch (e) {
      if (epoch !== voiceEpoch.current) return;
      setVoiceProvider("Device voice");
      deviceSpeak(text, slow, () => {
        if (epoch === voiceEpoch.current) setSpeaking(false);
      });
    }
  }
  function navigate(t: Tab) {
    stopVoice();
    setTab(t);
    setScreen("home");
    setNotice("");
  }
  function open(r: Recipe) {
    stopVoice();
    setSelected(r.id);
    setStep(0);
    setReady([]);
    setScreen("detail");
    setNotice("");
  }
  function favorite() {
    setFavorites((a) =>
      a.includes(recipe.id)
        ? a.filter((x) => x !== recipe.id)
        : [...a, recipe.id],
    );
  }
  async function search() {
    Keyboard.dismiss();
    const epoch = ++searchEpoch.current;
    setSearching(true);
    setNotice("");
    try {
      if (!base || !token) throw Error();
      const r = await fetchWithTimeout(
        base.replace(/\/$/, "") + "/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ query }),
        },
        20000,
      );
      if (!r.ok) throw Error();
      const body = await r.json();
      if (epoch !== searchEpoch.current) return;
      if (
        !Array.isArray(body.recipes) ||
        !body.recipes.every(
          (id: unknown) =>
            typeof id === "string" && recipes.some((r) => r.id === id),
        )
      )
        throw Error("Invalid search response");
      setRanked(body.recipes);
      setNotice(
        body.provider === "gemini"
          ? "Gemini found these recipes in your kitchen library."
          : "Showing matches from your kitchen library.",
      );
    } catch {
      if (epoch === searchEpoch.current) {
        setRanked(null);
        setNotice(
          "Searching your on-device library. Connect Gemini in Settings for smarter matches.",
        );
      }
    } finally {
      if (epoch === searchEpoch.current) setSearching(false);
    }
  }
  const matches = recipes
    .filter(
      (r) =>
        (tab !== "saved" || favorites.includes(r.id)) &&
        (category === "All" || r.category === category) &&
        (!query.trim() ||
          (ranked
            ? ranked.includes(r.id)
            : [
                r.title,
                r.description,
                ...r.tags,
                ...r.ingredients.map((i) => i.name),
              ]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()))),
    )
    .sort((a, b) => (ranked ? ranked.indexOf(a.id) - ranked.indexOf(b.id) : 0));
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to my kitchen"
            onPress={() => navigate("discover")}
          >
            <Text style={styles.logo}>
              kind<Text style={{ fontWeight: "400" }}>kitchen</Text>
              <Text style={{ color: "#82986F" }}> ✳</Text>
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: voice }}
            aria-checked={voice}
            accessibilityLabel="Voice mode"
            onPress={() => {
              setVoice(!voice);
              if (voice) stopVoice();
            }}
            style={[styles.voiceToggle, voice && { backgroundColor: C.green }]}
          >
            <Text
              style={{ color: voice ? "white" : C.green, fontWeight: "700" }}
            >
              ◖ Voice {voice ? "on" : "off"}
            </Text>
          </Pressable>
        </View>
        {notice !== "" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${notice} Dismiss`}
            onPress={() => setNotice("")}
            style={styles.notice}
          >
            <Text style={styles.small}>{notice} ×</Text>
          </Pressable>
        )}
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {screen === "home" && (tab === "discover" || tab === "saved") && (
            <>
              <Text style={styles.eyebrow}>
                {tab === "saved"
                  ? "YOUR FAMILIAR FAVOURITES"
                  : "A LITTLE HELP. YOUR OWN WAY."}
              </Text>
              <Text accessibilityRole="header" style={styles.title}>
                {tab === "saved"
                  ? "Made for another day."
                  : "What would you\nlike to make?"}
              </Text>
              <Text style={styles.subtitle}>
                Good food. Small steps. Your pace.
              </Text>
              <View style={styles.search}>
                <TextInput
                  accessibilityLabel="Search recipes or ingredients"
                  style={styles.searchInput}
                  placeholder="Try pizza, banana, or no-cook"
                  placeholderTextColor="#707B70"
                  value={query}
                  onChangeText={(v) => {
                    setQuery(v);
                    setRanked(null);
                    searchEpoch.current++;
                    setSearching(false);
                  }}
                  onSubmitEditing={search}
                  returnKeyType="search"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search"
                  onPress={search}
                  style={styles.searchGo}
                >
                  {searching ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <Text style={{ color: "white", fontSize: 24 }}>→</Text>
                  )}
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginVertical: 18 }}
              >
                {["All", "No-cook", "Breakfast", "Warm meals"].map((c) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: category === c }}
                    aria-selected={category === c}
                    key={c}
                    onPress={() => setCategory(c)}
                    style={[styles.chip, category === c && styles.chipActive]}
                  >
                    <Text
                      style={{
                        color: category === c ? "white" : C.green,
                        fontWeight: "600",
                      }}
                    >
                      {c}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              {resume && tab === "discover" && !query && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setSelected(resume.id);
                    setStep(resume.step);
                    setScreen("cook");
                  }}
                  style={styles.resume}
                >
                  <Text style={styles.eyebrow}>RIGHT WHERE YOU LEFT OFF</Text>
                  <Text style={styles.cardTitle}>
                    {recipes.find((r) => r.id === resume.id)?.title}
                  </Text>
                  <Text style={styles.small}>
                    Continue at step {resume.step + 1} →
                  </Text>
                </Pressable>
              )}
              {matches.map((r, i) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${r.title}. ${r.minutes} minutes. ${r.steps.length} steps. Open recipe.`}
                  key={r.id}
                  onPress={() => open(r)}
                  style={styles.recipeCard}
                >
                  <View style={[styles.mealArt, { backgroundColor: r.color }]}>
                    <MealArt recipeId={r.id} size={250} />
                    <View style={styles.mealLabel}>
                      <Text style={styles.eyebrow}>
                        {r.category.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.artScript}>a little homemade</Text>
                  </View>
                  <View style={styles.cardBody}>
                    <View style={styles.row}>
                      <Text style={[styles.cardTitle, { flex: 1 }]}>
                        {r.title}
                      </Text>
                      <Text style={{ fontSize: 23, color: C.green }}>
                        {favorites.includes(r.id) ? "♥" : "↗"}
                      </Text>
                    </View>
                    <Text style={[styles.small, { marginTop: 8 }]}>
                      {r.minutes} min · {r.steps.length} small steps ·{" "}
                      {r.servings} serving{r.servings > 1 ? "s" : ""}
                    </Text>
                  </View>
                </Pressable>
              ))}
              {!matches.length && (
                <View style={styles.empty}>
                  <Text style={styles.cardTitle}>
                    {tab === "saved"
                      ? "Your favourites will live here."
                      : "No matching recipes yet."}
                  </Text>
                  <Text style={styles.body}>
                    {tab === "saved"
                      ? "Open a recipe and tap Save."
                      : "Try an ingredient or choose All. This first library has four complete recipes."}
                  </Text>
                  <Button
                    large={large}
                    label="See all recipes"
                    onPress={() => {
                      setTab("discover");
                      setQuery("");
                      setCategory("All");
                      setRanked(null);
                    }}
                    secondary
                  />
                </View>
              )}
              <View style={styles.note}>
                <Text style={styles.cardTitle}>
                  A little practice goes a long way.
                </Text>
                <Text style={styles.body}>
                  You can pause, listen again, or ask for help. Every step is
                  yours.
                </Text>
              </View>
            </>
          )}
          {screen === "detail" && (
            <>
              <Pressable
                accessibilityRole="button"
                style={styles.back}
                onPress={() => setScreen("home")}
              >
                <Text style={styles.readText}>← Back to recipes</Text>
              </Pressable>
              <View
                style={[styles.detailArt, { backgroundColor: recipe.color }]}
              >
                <MealArt recipeId={recipe.id} size={275} />
                <Text style={styles.artScript}>made by you</Text>
              </View>
              <View style={[styles.row, { marginTop: 22 }]}>
                <Text style={[styles.title, { flex: 1, fontSize: 32 }]}>
                  {recipe.title}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    favorites.includes(recipe.id)
                      ? "Remove from saved recipes"
                      : "Save recipe"
                  }
                  onPress={favorite}
                  style={styles.save}
                >
                  <Text style={{ fontSize: 25 }}>
                    {favorites.includes(recipe.id) ? "♥" : "♡"}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.subtitle}>{recipe.description}</Text>
              <Text style={styles.small}>
                {recipe.minutes} minutes · {recipe.servings} servings ·{" "}
                {recipe.steps.length} steps
              </Text>
              <ReadButton
                speaking={speaking}
                onRead={narrate}
                onStop={stopVoice}
                text={`${recipe.title}. ${recipe.description}. Before starting, check ingredient labels. Contains ${recipe.allergens.join(", ")}.`}
              />
              <View style={styles.safetyNote}>
                <Text style={styles.safetyTitle}>Before you start</Text>
                <Text style={txt}>
                  Check every ingredient label. Contains:{" "}
                  {recipe.allergens.join(", ")}. If an ingredient is unsafe for
                  you, choose a different recipe or ask your helper.
                </Text>
              </View>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Gather your ingredients
              </Text>
              <Text style={styles.small}>Tap each one when you have it.</Text>
              {recipe.ingredients.map((i) => (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: ready.includes(i.id) }}
                  aria-checked={ready.includes(i.id)}
                  key={i.id}
                  onPress={() =>
                    setReady((a) =>
                      a.includes(i.id)
                        ? a.filter((x) => x !== i.id)
                        : [...a, i.id],
                    )
                  }
                  style={[
                    styles.ingredient,
                    ready.includes(i.id) && { backgroundColor: C.sage },
                  ]}
                >
                  <Text style={{ fontSize: 30, width: 44 }}>{i.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.body, { fontWeight: "700" }]}>
                      {i.name}
                    </Text>
                    <Text style={styles.small}>{i.amount}</Text>
                  </View>
                  <Text style={styles.check}>
                    {ready.includes(i.id) ? "✓" : "○"}
                  </Text>
                </Pressable>
              ))}
              <Text style={styles.sectionTitle}>You will also need</Text>
              <Text style={txt}>{recipe.tools.join(" • ")}</Text>
              <Button
                large={large}
                label="I’m ready. Let’s cook →"
                onPress={() => {
                  setStep(0);
                  setScreen("cook");
                }}
              />
              <Text style={styles.caption}>
                Go at your pace. Your progress saves on this phone.
              </Text>
            </>
          )}
          {screen === "cook" && (
            <>
              <CookingAwake />
              <View style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  style={styles.back}
                  onPress={() => {
                    stopVoice();
                    setScreen("detail");
                  }}
                >
                  <Text style={styles.readText}>← Take a break</Text>
                </Pressable>
                <Text style={styles.small}>
                  {step + 1} / {recipe.steps.length}
                </Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{
                  min: 0,
                  max: recipe.steps.length,
                  now: step + 1,
                }}
                style={styles.progress}
              >
                <View
                  style={[
                    styles.progressFill,
                    { width: `${((step + 1) / recipe.steps.length) * 100}%` },
                  ]}
                />
              </View>
              {current.safety && safetyAccepted !== current.id ? (
                <View style={styles.gate}>
                  <Text style={{ fontSize: 52 }}>⚠</Text>
                  <Text accessibilityRole="header" style={styles.title}>
                    {current.safety.title}
                  </Text>
                  <Text style={[styles.instruction, large && { fontSize: 30 }]}>
                    {current.safety.message}
                  </Text>
                  <ReadButton
                    speaking={speaking}
                    onRead={narrate}
                    onStop={stopVoice}
                    text={current.safety.message}
                  />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: safetyReady }}
                    aria-checked={safetyReady}
                    onPress={() => setSafetyReady(!safetyReady)}
                    style={styles.ingredient}
                  >
                    <Text style={styles.check}>{safetyReady ? "✓" : "○"}</Text>
                    <Text style={[styles.body, { flex: 1 }]}>
                      {current.safety.helper
                        ? "My trusted helper is here with me."
                        : "I understand and have checked my space."}
                    </Text>
                  </Pressable>
                  <Button
                    large={large}
                    label="We’re ready. Show the step →"
                    disabled={!safetyReady}
                    onPress={() => {
                      setSafetyAccepted(current.id);
                      if (voice)
                        void narrate(
                          current.title + ". " + current.instruction,
                        );
                    }}
                  />
                  <Button
                    large={large}
                    label="I need help — pause here"
                    secondary
                    onPress={() => {
                      stopVoice();
                      setNotice(
                        "Stay on this screen. Ask someone you trust to join you before continuing.",
                      );
                    }}
                  />
                </View>
              ) : (
                <>
                  <Text style={styles.eyebrow}>ONE THING AT A TIME</Text>
                  <Text accessibilityRole="header" style={styles.title}>
                    {current.title}
                  </Text>
                  <View style={styles.guide}>
                    <VisualGuide kind={current.visual} animate={lesson} />
                  </View>
                  <Text style={[styles.instruction, large && { fontSize: 31 }]}>
                    {current.instruction}
                  </Text>
                  <ReadButton
                    speaking={speaking}
                    onRead={narrate}
                    onStop={stopVoice}
                    text={current.title + ". " + current.instruction}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setLesson(!lesson)}
                    style={styles.watch}
                  >
                    <Text style={styles.readText}>
                      {lesson ? "Ⅱ Pause visual guide" : "▷ Show me how"}
                    </Text>
                  </Pressable>
                  <Text style={styles.caption}>
                    Simple illustration · not a substitute for hands-on help.
                  </Text>
                  {current.terms.length > 0 && (
                    <View style={styles.wordRow}>
                      {current.terms.map((id) => {
                        const t = terms.find((t) => t.id === id);
                        return (
                          t && (
                            <Pressable
                              key={id}
                              accessibilityRole="button"
                              onPress={() => setTerm(t)}
                              style={styles.term}
                            >
                              <Text style={styles.readText}>{t.title} ?</Text>
                            </Pressable>
                          )
                        );
                      })}
                    </View>
                  )}
                  {!!current.timer && (
                    <View style={styles.timer}>
                      <Text style={styles.eyebrow}>TAKE THE TIME YOU NEED</Text>
                      <Text style={styles.time}>
                        {Math.floor(remaining / 60)}:
                        {String(remaining % 60).padStart(2, "0")}
                      </Text>
                      <View style={styles.row}>
                        <Button
                          large={large}
                          label={
                            deadline
                              ? "Pause timer"
                              : remaining === 0
                                ? "Start again"
                                : "Start timer"
                          }
                          secondary
                          onPress={() => {
                            if (deadline) setDeadline(null);
                            else {
                              const n = remaining || current.timer || 20;
                              setRemaining(n);
                              setDeadline(Date.now() + n * 1000);
                            }
                          }}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Reset timer"
                          onPress={() => {
                            setDeadline(null);
                            setRemaining(current.timer || 0);
                          }}
                          style={styles.save}
                        >
                          <Text style={{ fontSize: 25 }}>↺</Text>
                        </Pressable>
                      </View>
                    </View>
                  )}
                  <Button
                    large={large}
                    label={
                      step === recipe.steps.length - 1
                        ? "I made it! ✓"
                        : "Done. Next step →"
                    }
                    onPress={() => {
                      stopVoice();
                      setDeadline(null);
                      if (step === recipe.steps.length - 1) {
                        setHistory((h) => [...h, recipe.id]);
                        setResume(null);
                        setScreen("done");
                      } else setStep((s) => s + 1);
                    }}
                  />
                  <Button
                    large={large}
                    label="← Previous step"
                    secondary
                    disabled={step === 0}
                    onPress={() => setStep((s) => s - 1)}
                  />
                </>
              )}
            </>
          )}
          {screen === "done" && (
            <View style={styles.done}>
              <Text style={{ fontSize: 85 }}>{recipe.emoji}</Text>
              <Text style={styles.eyebrow}>LOOK WHAT YOU MADE</Text>
              <Text style={styles.title}>
                A meal. A new skill. Your own little win.
              </Text>
              <Text style={styles.instruction}>
                You made {recipe.title.toLowerCase()}.
              </Text>
              <ReadButton
                speaking={speaking}
                onRead={narrate}
                onStop={stopVoice}
                text={`You made ${recipe.title}. Take a moment to enjoy it.`}
              />
              <Button
                large={large}
                label={
                  favorites.includes(recipe.id)
                    ? "Saved to my recipes ♥"
                    : "Save this recipe ♡"
                }
                secondary
                onPress={() => {
                  if (!favorites.includes(recipe.id)) favorite();
                }}
              />
              <Button
                large={large}
                label="Back to my kitchen →"
                onPress={() => {
                  setStep(0);
                  navigate("discover");
                }}
              />
              <Text style={styles.caption}>
                {history.length} cooking journey
                {history.length === 1 ? "" : "s"} completed on this phone.
              </Text>
            </View>
          )}
          {screen === "home" && tab === "learn" && (
            <>
              <Text style={styles.eyebrow}>SMALL WORDS, MADE SIMPLE</Text>
              <Text style={styles.title}>A little kitchen\nknow-how.</Text>
              <Text style={styles.subtitle}>
                Tap a picture. Hear an explanation. Try it together.
              </Text>
              {terms.map((t) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  onPress={() => setTerm(t)}
                  style={styles.lessonCard}
                >
                  <View style={styles.lessonThumb}>
                    <VisualGuide kind={t.visual} size={100} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{t.title}</Text>
                    <Text style={styles.small}>{t.description}</Text>
                  </View>
                  <Text style={styles.readText}>→</Text>
                </Pressable>
              ))}
            </>
          )}
          {screen === "home" && tab === "settings" && (
            <>
              <Text style={styles.eyebrow}>YOUR KITCHEN, YOUR WAY</Text>
              <Text style={styles.title}>Make yourself\ncomfortable.</Text>
              {[
                {
                  name: "Voice mode",
                  hint: "Read each new step aloud.",
                  value: voice,
                  set: (v: boolean) => {
                    setVoice(v);
                    if (!v) stopVoice();
                  },
                },
                {
                  name: "Slower voice",
                  hint: "A little more time to listen.",
                  value: slow,
                  set: setSlow,
                },
                {
                  name: "Larger instructions",
                  hint: "Make the important words bigger.",
                  value: large,
                  set: setLarge,
                },
              ].map((s) => (
                <View style={styles.setting} key={s.name}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{s.name}</Text>
                    <Text style={styles.small}>{s.hint}</Text>
                  </View>
                  <Switch
                    accessibilityLabel={s.name}
                    value={s.value}
                    onValueChange={s.set}
                    trackColor={{ true: C.green }}
                  />
                </View>
              ))}
              <ReadButton
                speaking={speaking}
                onRead={narrate}
                onStop={stopVoice}
                text="Welcome to your kitchen. We will take this one step at a time."
              />
              <Text style={styles.caption}>
                Current narration: {voiceProvider}. Device voice is available
                without a connection. On iPhone, turn off Silent Mode for device
                narration.
              </Text>
              <View style={styles.note}>
                <Text style={styles.cardTitle}>Your privacy matters.</Text>
                <Text style={styles.body}>
                  Favourites and progress stay on this device. Connected search
                  sends your search words to the server. ElevenLabs receives
                  only the instruction being read.
                </Text>
              </View>
              <Button
                large={large}
                label={
                  showConnection
                    ? "Hide connection settings"
                    : "Connection settings for my helper"
                }
                secondary
                onPress={() => setShowConnection(!showConnection)}
              />
              {showConnection && (
                <View style={styles.connection}>
                  <Text style={styles.sectionTitle}>Connect your kitchen</Text>
                  <Text style={styles.small}>
                    Use the server address and pairing token provided by your
                    developer. Provider API keys never belong here.
                  </Text>
                  <Text style={styles.inputLabel}>Server address</Text>
                  <TextInput
                    accessibilityLabel="Server address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                    placeholder="http://192.168.x.x:8787"
                    value={base}
                    onChangeText={(v) => {
                      setBase(v);
                      setSavedConnection(false);
                    }}
                  />
                  <Text style={styles.inputLabel}>Pairing token</Text>
                  <TextInput
                    accessibilityLabel="Pairing token"
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                    value={token}
                    onChangeText={(v) => {
                      setToken(v);
                      setSavedConnection(false);
                    }}
                  />
                  <Button
                    large={large}
                    label={
                      savedConnection ? "Connection saved ✓" : "Save connection"
                    }
                    onPress={() => {
                      if (base && !/^https?:\/\/[^\s]+$/.test(base)) {
                        setNotice(
                          "Use a full http:// or https:// server address.",
                        );
                        return;
                      }
                      void saveToken(token)
                        .then(() => {
                          setSavedConnection(true);
                          setNotice(
                            "Connection saved. Search or read a step to try it.",
                          );
                        })
                        .catch(() =>
                          setNotice(
                            "Could not save the pairing token. Please try again.",
                          ),
                        );
                    }}
                  />
                </View>
              )}
              <Text style={styles.caption}>
                Kind Kitchen · CommuniHacks 2026. Development prototype. Ask
                your support team to review recipes and techniques before
                independent use.
              </Text>
            </>
          )}
        </ScrollView>
        {screen === "home" && (
          <SafeAreaView edges={["bottom"]} style={styles.tabs}>
            <View style={styles.row}>
              {(
                [
                  { id: "discover", label: "My kitchen", icon: "⌂" },
                  { id: "saved", label: "Saved", icon: "♡" },
                  { id: "learn", label: "Learn", icon: "▤" },
                  { id: "settings", label: "Settings", icon: "☷" },
                ] as const
              ).map((t) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === t.id }}
                  aria-selected={tab === t.id}
                  onPress={() => navigate(t.id)}
                  style={styles.tab}
                >
                  <Text
                    style={[styles.tabIcon, tab === t.id && { color: C.green }]}
                  >
                    {t.icon}
                  </Text>
                  <Text
                    style={[
                      styles.tabLabel,
                      tab === t.id && { color: C.green, fontWeight: "700" },
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </SafeAreaView>
        )}
        <Modal
          visible={!!term}
          animationType="slide"
          transparent
          onRequestClose={() => setTerm(null)}
        >
          <View style={styles.modalBackdrop}>
            <SafeAreaView style={styles.sheet}>
              <ScrollView>
                {term && (
                  <>
                    <View style={styles.row}>
                      <Text style={styles.eyebrow}>LET’S LOOK CLOSER</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close explanation"
                        onPress={() => {
                          stopVoice();
                          setTerm(null);
                        }}
                        style={styles.save}
                      >
                        <Text style={{ fontSize: 24 }}>×</Text>
                      </Pressable>
                    </View>
                    <Text accessibilityRole="header" style={styles.title}>
                      {term.title}
                    </Text>
                    <View style={styles.guide}>
                      <VisualGuide kind={term.visual} animate size={260} />
                    </View>
                    <Text style={[styles.instruction, large && styles.large]}>
                      {term.description}
                    </Text>
                    <Text style={styles.body}>{term.tip}</Text>
                    <ReadButton
                      speaking={speaking}
                      onRead={narrate}
                      onStop={stopVoice}
                      text={`${term.title}. ${term.description}. ${term.tip}`}
                    />
                    <Button
                      large={large}
                      label="Got it. Close explanation ✓"
                      onPress={() => {
                        stopVoice();
                        setTerm(null);
                      }}
                    />
                  </>
                )}
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  logo: { fontSize: 25, fontWeight: "800", letterSpacing: -1.2, color: C.ink },
  voiceToggle: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 30,
    backgroundColor: C.sage,
  },
  content: {
    padding: 24,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: "700",
    color: "#708160",
    marginBottom: 10,
  },
  title: {
    fontSize: 35,
    fontWeight: "700",
    letterSpacing: -1.3,
    lineHeight: 43,
    color: C.ink,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 26,
    color: C.muted,
    marginTop: 12,
    marginBottom: 18,
  },
  body: { fontSize: 17, lineHeight: 27, color: C.ink },
  large: { fontSize: 25, lineHeight: 36 },
  small: { fontSize: 14, lineHeight: 22, color: C.muted },
  caption: {
    fontSize: 12,
    lineHeight: 20,
    color: C.muted,
    marginVertical: 14,
    textAlign: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  button: {
    backgroundColor: C.green,
    minHeight: 58,
    padding: 18,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
  },
  buttonText: { fontSize: 18, fontWeight: "600", color: "white" },
  secondary: {
    backgroundColor: "#F0F2E9",
    borderWidth: 1,
    borderColor: C.line,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#DAE0D3",
    backgroundColor: "#FFFEFA",
    borderRadius: 18,
    padding: 6,
    marginTop: 12,
  },
  searchInput: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: C.ink,
    minHeight: 50,
  },
  searchGo: {
    width: 50,
    height: 50,
    backgroundColor: C.green,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 25,
    backgroundColor: "#EEEEE6",
    marginRight: 8,
  },
  chipActive: { backgroundColor: C.green },
  recipeCard: {
    borderRadius: 25,
    borderWidth: 1,
    borderColor: C.line,
    overflow: "hidden",
    backgroundColor: "#FFFEFA",
    marginBottom: 20,
  },
  mealArt: { height: 185, alignItems: "center", justifyContent: "center" },
  artEmoji: { fontSize: 100, transform: [{ rotate: "-12deg" }] },
  mealLabel: {
    position: "absolute",
    top: 16,
    left: 18,
    backgroundColor: "#FFFEF5E8",
    borderRadius: 20,
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  artScript: {
    position: "absolute",
    bottom: 14,
    right: 20,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontStyle: "italic",
    fontSize: 16,
    color: "#677A56",
  },
  cardBody: { padding: 20 },
  cardTitle: {
    fontSize: 21,
    lineHeight: 28,
    fontWeight: "600",
    color: C.ink,
    letterSpacing: -0.5,
  },
  note: {
    backgroundColor: "#EFF1E6",
    borderRadius: 20,
    padding: 23,
    marginVertical: 18,
    gap: 10,
  },
  resume: {
    backgroundColor: "#F3E8DB",
    padding: 20,
    borderRadius: 18,
    marginBottom: 20,
    gap: 4,
  },
  empty: { gap: 15, paddingVertical: 24 },
  back: { minHeight: 48, justifyContent: "center" },
  read: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.sage,
    borderRadius: 16,
    padding: 16,
    marginVertical: 12,
  },
  readText: { fontSize: 16, fontWeight: "600", color: C.green },
  detailArt: {
    height: 210,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  save: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.sage,
    alignItems: "center",
    justifyContent: "center",
  },
  safetyNote: {
    padding: 20,
    borderRadius: 20,
    backgroundColor: C.peach,
    marginVertical: 16,
    gap: 8,
  },
  safetyTitle: { fontSize: 20, fontWeight: "700", color: C.orange },
  sectionTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: C.ink,
    marginTop: 25,
    marginBottom: 12,
    letterSpacing: -0.7,
  },
  ingredient: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 17,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "#FFFEFA",
    marginTop: 10,
    minHeight: 76,
  },
  check: { fontSize: 25, color: C.green },
  progress: {
    height: 6,
    borderRadius: 4,
    backgroundColor: "#DFE5D7",
    marginBottom: 28,
    marginTop: 12,
  },
  progressFill: { height: 6, borderRadius: 4, backgroundColor: "#7B946B" },
  guide: {
    backgroundColor: "#EEF1E5",
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 250,
    marginVertical: 24,
    overflow: "hidden",
  },
  instruction: {
    fontSize: 26,
    lineHeight: 37,
    letterSpacing: -0.3,
    color: C.ink,
    marginVertical: 10,
  },
  watch: {
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 15,
  },
  wordRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginVertical: 14,
  },
  term: {
    borderBottomWidth: 1,
    borderColor: "#7B946B",
    padding: 12,
    minHeight: 48,
  },
  timer: {
    backgroundColor: "#FFFDF8",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 22,
    padding: 24,
    marginVertical: 14,
  },
  time: {
    fontSize: 55,
    fontWeight: "600",
    color: C.ink,
    fontVariant: ["tabular-nums"],
  },
  gate: { backgroundColor: C.peach, borderRadius: 25, padding: 24, gap: 10 },
  done: { paddingTop: 35, alignItems: "stretch", gap: 14 },
  lessonCard: {
    flexDirection: "row",
    gap: 15,
    alignItems: "center",
    backgroundColor: "#FFFEFA",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: 16,
    marginTop: 14,
  },
  lessonThumb: {
    width: 90,
    height: 100,
    overflow: "hidden",
    backgroundColor: C.sage,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  setting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  connection: { paddingTop: 10 },
  inputLabel: { fontSize: 15, color: C.ink, marginTop: 20, marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#D9DFD0",
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
    backgroundColor: "white",
    color: C.ink,
    minHeight: 55,
  },
  tabs: {
    backgroundColor: "#FFFEFA",
    borderTopWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 12,
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 13, minHeight: 65 },
  tabIcon: { fontSize: 24, color: "#899280" },
  tabLabel: { fontSize: 12, color: "#737E6A", marginTop: 4 },
  notice: {
    padding: 14,
    backgroundColor: "#EAF0DF",
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#263B3255",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "92%",
    backgroundColor: C.bg,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 25,
  },
});
