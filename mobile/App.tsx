import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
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
import KitchenHero from "./src/KitchenHero";
import RecipeCard from "./src/RecipeCard";
import {
  HOSTED_API,
  connectToCloud,
  type CloudConnection,
} from "./src/cloudConnection";
import { useKeepAwake } from "expo-keep-awake";
import VisualGuide from "./src/VisualGuide";
import MealArt from "./src/MealArt";
import rawRecipes from "./src/recipes.json";
import rawTerms from "./src/terms.json";
import type { Recipe, Term } from "./src/types";
import {
  readState,
  saveState,
  readConnection,
  saveConnection,
} from "./src/storage";
import { speak, stop } from "./src/voice";
import {
  prepareTimerSound,
  playTimerSound,
  stopTimerSound,
  disposeTimerSound,
} from "./src/timerSound";
import { parseGeneratedRecipe } from "./src/generatedRecipes";
import PhotoCreditsModal from "./src/PhotoCreditsModal";
import { fetchWithTimeout } from "./src/network";
import {
  recipeMatches,
  type ConnectionState,
  type KitchenConnection,
} from "./src/connection";
import RecipeSearch from "./src/RecipeSearch";
import { searchLearningTerms } from "./src/learningSearch";
import { normalizeRecipeQuery, recipeQueryKey } from "./src/recipeQuery.mjs";
import { recipeRetryDeadline, rememberRecipeRequest, requestedRecipeId, requestNeedsExactMatch, restoreRecipeRequests, type RecipeRequest } from "./src/recipeSearchState";
import { useRecipeVoiceInput } from "./src/useRecipeVoiceInput";
import RecipeVoiceControls from "./src/RecipeVoiceControls";
import { narrationWithoutWakePhrase, parseRecipeCommand, parseRecipeInterruption, planRecipeCommand, recipeStepSpeech, type CommandContext } from "./src/recipeCommands";
import RecentSearches from "./src/RecentSearches";
import { useRecipeHistory } from "./src/useRecipeHistory";
const SERVICE_BASE = process.env.EXPO_PUBLIC_API_URL || HOSTED_API;

const builtinRecipes = rawRecipes as Recipe[],
  builtinTerms = rawTerms as Term[];
type Tab = "discover" | "saved" | "learn" | "settings";
type Screen = "home" | "detail" | "cook" | "done";
const C = {
  bg: "#F7FAFE",
  ink: "#243D56",
  green: "#315E83",
  muted: "#536C80",
  line: "#CCDDEA",
  sage: "#DFEDF8",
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
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [recipeRequests, setRecipeRequests] = useState<RecipeRequest[]>([]);
  const searchCooldown = useRef<{ key: string; retryAt: number; title: string; message: string } | null>(null);
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
  const [voiceHeard, setVoiceHeard] = useState("");
  const [voiceReply, setVoiceReply] = useState("");
  const voiceCommandEpoch = useRef(0);
  const voiceStarting = useRef(false);
  const searchInFlight = useRef(false);
  const [learningQuery, setLearningQuery] = useState("");
  const recipes = useMemo(
    () => [...builtinRecipes, ...customRecipes],
    [customRecipes],
  );
  const terms = useMemo(
    () => [...builtinTerms, ...customRecipes.flatMap((r) => r.glossary || [])],
    [customRecipes],
  );
  const learningTerms = useMemo(() => searchLearningTerms(terms, ""), [terms]);
  const filteredLearningTerms = useMemo(
    () => searchLearningTerms(terms, learningQuery),
    [terms, learningQuery],
  );
  const [helperChecked, setHelperChecked] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [savingRecipe, setSavingRecipe] = useState(false),
    [storageFailed, setStorageFailed] = useState(false);
  const localSaveBusy = useRef(false),
    persistEpoch = useRef(0);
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
    [naturalVoice, setNaturalVoice] = useState(true),
    [large, setLarge] = useState(false),
    [service, setService] = useState<CloudConnection | null>(null),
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
    [loaded, setLoaded] = useState(false);
  const [connectionStatus, setConnectionStatus] =
      useState<ConnectionState>("checking"),
    [elapsed, setElapsed] = useState(0),
    [searchError, setSearchError] = useState<{
      title: string;
      message: string;
      retryable: boolean;
      retryAt?: number;
    } | null>(null);
  const connectionEpoch = useRef(0),
    sessionAbort = useRef<AbortController | null>(null),
    connectionRef = useRef<KitchenConnection | null>(null),
    cloudRef = useRef<CloudConnection | null>(null),
    sessionFlight = useRef<Promise<CloudConnection | null> | null>(null);
  const voiceEpoch = useRef(0),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null),
    searchEpoch = useRef(0),
    searchAbort = useRef<AbortController | null>(null);
  const recipe = recipes.find((r) => r.id === selected) || recipes[0],
    current = recipe.steps[step] || recipe.steps[0];
  const voiceInput = useRecipeVoiceInput({
    paused: speaking || !!term || lesson || showCredits || (screen !== "detail" && screen !== "cook"),
    interruptionPaused: !!term || lesson || showCredits || (screen !== "detail" && screen !== "cook"),
    onTranscript: handleVoiceCommand,
    onInterruption: handleVoiceInterruption,
    transcribeAudio: async (clip, signal) => {
      const active = await ensureConnection();
      if (!active) throw new Error("Voice commands need an internet connection. You can still use the buttons.");
      const response = await fetchWithTimeout(active.base.replace(/\/$/, "") + "/voice-command", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + active.token },
        body: JSON.stringify({ audio: clip.audioBase64, mimeType: clip.mimeType, durationMs: clip.durationMs }),
        signal,
      }, 20000);
      const body = await response.json();
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Voice recognition is unavailable. You can still use the buttons.");
      return typeof body.transcript === "string" ? body.transcript : "";
    },
  });
  const voiceModeRef = useRef(false);
  voiceModeRef.current = voiceInput.active;
  const recipeHistory = useRecipeHistory(ensureConnection, loaded);
  const localSearchItems = recipeRequests.flatMap(item => {
    const savedRecipe = recipes.find(r => r.id === item.recipeId);
    return savedRecipe ? [{ id: item.recipeId + ":" + item.normalizedQuery, originalQuery: item.originalQuery, normalizedQuery: item.normalizedQuery, recipeId: item.recipeId, recipeTitle: savedRecipe.title, createdAt: 0 }] : [];
  });
  const txt = [styles.body, large && styles.large];
  const stateSnapshot = useRef({ favorites, history, large, slow, voice, naturalVoice, resume, customRecipes, recipeRequests });
  stateSnapshot.current = { favorites, history, large, slow, voice, naturalVoice, resume, customRecipes, recipeRequests };
  useEffect(() => {
    (async () => {
      const s = await readState();
      if (s) {
        const restored = (Array.isArray(s.customRecipes) ? s.customRecipes : [])
          .map(parseGeneratedRecipe)
          .filter((r: Recipe | null): r is Recipe => r !== null);
        setCustomRecipes(restored);
        const restoredRecipes = [...builtinRecipes, ...restored];
        setRecipeRequests(restoreRecipeRequests(s.recipeRequests, new Set(restoredRecipes.map(r => r.id))));
        setFavorites(
          Array.isArray(s.favorites)
            ? s.favorites.filter((id: string) =>
                restoredRecipes.some((r) => r.id === id),
              )
            : [],
        );
        setHistory(
          Array.isArray(s.history)
            ? s.history.filter((id: string) =>
                restoredRecipes.some((r) => r.id === id),
              )
            : [],
        );
        setLarge(s.large === true);
        setSlow(s.slow !== false);
        setVoice(s.voice === true);
        setNaturalVoice(s.naturalVoice !== false);
        if (
          s.resume &&
          restoredRecipes.some(
            (r) =>
              r.id === s.resume.id &&
              Number.isInteger(s.resume.step) &&
              s.resume.step >= 0 &&
              s.resume.step < r.steps.length,
          )
        )
          setResume(s.resume);
      }
      connectionRef.current = await readConnection();
      setLoaded(true);
      void ensureConnection();
    })();
    return () => {
      stopVoice();
      disposeTimerSound();
      searchAbort.current?.abort();
      sessionAbort.current?.abort();
      connectionEpoch.current++;
    };
  }, []);

  async function ensureConnection(
    force = false,
  ): Promise<CloudConnection | null> {
    if (
      !force &&
      cloudRef.current &&
      cloudRef.current.expiresAt > Date.now() + 60000
    )
      return cloudRef.current;
    if (sessionFlight.current) return sessionFlight.current;
    const operation = ++connectionEpoch.current;
    const controller = new AbortController();
    sessionAbort.current = controller;
    setConnectionStatus("checking");
    const flight = (async () => {
      try {
        const connected = await connectToCloud(
          SERVICE_BASE,
          connectionRef.current,
          controller.signal,
        );
        if (operation !== connectionEpoch.current) return null;
        connectionRef.current = connected;
        cloudRef.current = connected;
        // A storage failure should not prevent cooking during this session.
        await saveConnection(connected).catch(() => undefined);
        if (operation !== connectionEpoch.current) return null;
        setService(connected);
        setConnectionStatus("ready");
        return connected;
      } catch {
        if (operation === connectionEpoch.current)
          setConnectionStatus("offline");
        return null;
      } finally {
        if (operation === connectionEpoch.current) sessionFlight.current = null;
      }
    })();
    sessionFlight.current = flight;
    return flight;
  }
  function retryConnection() {
    void ensureConnection(true);
  }
  useEffect(() => {
    // An explicit save owns the next snapshot until it confirms the new Saved list.
    if (loaded && !localSaveBusy.current) void persistCurrentState();
  }, [
    favorites,
    history,
    large,
    slow,
    voice,
    naturalVoice,
    resume,
    customRecipes,
    recipeRequests,
    loaded,
    savingRecipe,
  ]);
  async function persistCurrentState() {
    if (!loaded || localSaveBusy.current) return;
    const operation = ++persistEpoch.current;
    const saved = await saveState(stateSnapshot.current);
    if (operation === persistEpoch.current) setStorageFailed(!saved);
  }
  useEffect(() => {
    voiceCommandEpoch.current++;
    setSafetyReady(false);
    stopTimerSound();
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
      if (voice || voiceInput.active)
        void narrate(
          voiceInput.active ? recipeStepSpeech({ ...voiceContext(), safetyAccepted: false }) : current.safety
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
        void announceTimerEnd();
        AccessibilityInfo.announceForAccessibility("Timer finished");
      }
    };
    tick();
    const i = setInterval(tick, 250);
    return () => clearInterval(i);
  }, [deadline]);
  useEffect(() => {
    if (screen !== "detail" && screen !== "cook") void voiceInput.stop();
  }, [screen]);
  useEffect(() => {
    const s = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        if (state === "background" || !voiceStarting.current) voiceCommandEpoch.current++;
        stopVoice();
      }
      else void ensureConnection();
    });
    const hidden = () => {
      if (globalThis.document?.hidden) { voiceCommandEpoch.current++; stopVoice(); }
    };
    if (Platform.OS === "web") document.addEventListener("visibilitychange", hidden);
    return () => { s.remove(); if (Platform.OS === "web") document.removeEventListener("visibilitychange", hidden); };
  }, []);
  function stopVoice() {
    voiceEpoch.current++;
    const stopped = stop();
    setSpeaking(false);
    return stopped;
  }
  async function narrate(text: string) {
    stopVoice();
    const epoch = voiceEpoch.current;
    const spokenText = narrationWithoutWakePhrase(text);
    let endInterruption: (() => Promise<void>) | undefined;
    setSpeaking(true);
    try {
      await voiceInput.suspend();
      if (epoch !== voiceEpoch.current) return;
      endInterruption = await voiceInput.beginInterruption(spokenText, () => epoch === voiceEpoch.current);
      if (epoch !== voiceEpoch.current) return;
      const connected = naturalVoice ? await ensureConnection() : null;
      if (epoch !== voiceEpoch.current) return;
      await speak(spokenText, {
        base: connected?.base || "",
        token: connected?.token || "",
        enabled: naturalVoice,
        slow,
        onDone: () => {
          if (epoch === voiceEpoch.current) setSpeaking(false);
        },
        onFallback: () => {
          if (epoch === voiceEpoch.current)
            setNotice("Using your phone’s voice. You can keep cooking.");
        },
      });
    } finally {
      try { await endInterruption?.(); }
      finally {
        voiceInput.resume();
        if (epoch === voiceEpoch.current) setSpeaking(false);
      }
    }
  }
  async function handleVoiceInterruption(transcript: string, spokenText: string) {
    const command = parseRecipeInterruption(transcript, spokenText);
    if (!command || !voiceModeRef.current || (screen !== "detail" && screen !== "cook")) return;
    const operation = ++voiceCommandEpoch.current;
    await stopVoice();
    if (operation !== voiceCommandEpoch.current || !voiceModeRef.current) return;
    if (command === "pause") {
      setVoiceHeard(transcript);
      setVoiceReply("Reading paused. I’m listening.");
      return;
    }
    await handleVoiceCommand(command === "next" ? "next step" : "repeat", transcript);
  }
  async function pauseRecipeReading() {
    const operation = ++voiceCommandEpoch.current;
    await stopVoice();
    if (operation === voiceCommandEpoch.current) setVoiceReply(voiceModeRef.current ? "Reading paused. I’m listening." : "Reading paused.");
  }
  function voiceContext(): CommandContext {
    return { recipe, screen, step, helperChecked, safetyAccepted: safetyAccepted === current.id, remaining, timerRunning: deadline !== null };
  }
  async function beginRecipeVoice() {
    const operation = ++voiceCommandEpoch.current;
    setVoiceHeard("");
    setVoiceReply("");
    stopVoice();
    voiceStarting.current = true;
    let started = false;
    try { started = await voiceInput.start(); }
    finally { voiceStarting.current = false; }
    if (!started || operation !== voiceCommandEpoch.current) return;
    const message = screen === "cook"
      ? recipeStepSpeech(voiceContext())
      : `Talk to your recipe is on. Say "ingredients" or "tools" to hear what you need. Say "start cooking" when ready.${recipe.origin === "gemini" && !helperChecked ? ' First, check this recipe with your trusted helper.' : ""}`;
    setVoiceReply("Voice commands are on.");
    await narrate(message);
  }
  async function endRecipeVoice() {
    voiceCommandEpoch.current++;
    stopVoice();
    await voiceInput.stop();
    setVoiceReply("Microphone off. You can still use the buttons.");
  }
  async function prepareCookingTimer() {
    if (!voiceModeRef.current || Platform.OS === "web") return prepareTimerSound();
    await voiceInput.suspend();
    try { return await prepareTimerSound(); }
    finally { voiceInput.resume(); }
  }
  async function announceTimerEnd() {
    const epoch = voiceEpoch.current;
    if (voiceModeRef.current) {
      await voiceInput.suspend();
      try {
        if (epoch !== voiceEpoch.current) return;
        await playTimerSound();
        if (epoch === voiceEpoch.current) await narrate('Timer finished. Check the instruction before continuing. Say "repeat" to hear it again, or "done" when you have finished the step.');
      } finally { voiceInput.resume(); }
    } else {
      await playTimerSound();
      if (voice && epoch === voiceEpoch.current) await narrate("Timer finished. Check the instruction before continuing.");
    }
  }
  async function handleVoiceCommand(transcript: string, heardText = transcript) {
    if (screen !== "detail" && screen !== "cook") return;
    const operation = ++voiceCommandEpoch.current;
    const stillCurrent = () => operation === voiceCommandEpoch.current;
    const recipeTerms = terms.filter(item => recipe.steps.some(s => s.terms.includes(item.id)));
    const command = parseRecipeCommand(transcript, recipeTerms);
    const plan = planRecipeCommand(command, voiceContext());
    setVoiceHeard(heardText.slice(0, 240));
    setVoiceReply(command.kind === "ingredients" ? "Reading the ingredients and allergy labels."
      : command.kind === "tools" ? "Reading the tools and equipment."
        : command.kind === "repeat" ? "Reading this again."
          : plan.action === "accept-safety" ? "Safety check confirmed. Opening the step."
            : plan.message);
    if (plan.action === "none") { if (stillCurrent()) await narrate(plan.message); return; }
    if (plan.action === "stop" || plan.action === "break" || plan.action === "help") {
      await voiceInput.stop();
      if (!stillCurrent()) return;
      // Keep the cooking screen and any running timer intact during a break.
      await narrate(plan.message);
      return;
    }
    if (plan.action === "start") {
      setStep(0);
      setScreen("cook");
      return;
    }
    if (plan.action === "reviewed") setHelperChecked(true);
    if (plan.action === "accept-safety") {
      setSafetyReady(true);
      setSafetyAccepted(current.id);
    }
    if (plan.action === "next") {
      stopVoice();
      stopTimerSound();
      if (step === recipe.steps.length - 1) {
        setHistory(h => [...h, recipe.id]);
        setResume(null);
        await voiceInput.stop();
        if (!stillCurrent()) return;
        await narrate(plan.message);
        if (!stillCurrent()) return;
        setScreen("done");
      } else setStep(s => s + 1);
      return;
    }
    if (plan.action === "previous") { setStep(s => Math.max(0, s - 1)); return; }
    if (plan.action === "timer-start") {
      await prepareCookingTimer();
      if (!stillCurrent()) return;
      const seconds = remaining || current.timer || 0;
      setRemaining(seconds);
      setDeadline(Date.now() + seconds * 1000);
    }
    if (plan.action === "timer-pause") { stopTimerSound(); setDeadline(null); }
    if (plan.action === "timer-reset") { stopTimerSound(); setDeadline(null); setRemaining(current.timer || 0); }
    if (stillCurrent()) await narrate(plan.message);
  }
  function navigate(t: Tab) {
    voiceCommandEpoch.current++;
    abandonSearch();
    void voiceInput.stop();
    stopVoice();
    setQuery("");
    setCorrectedQuery(null);
    setRanked(null);
    setCategory("All");
    setSearchError(null);
    setTab(t);
    setScreen("home");
    setNotice("");
  }
  function open(r: Recipe) {
    voiceCommandEpoch.current++;
    abandonSearch();
    void voiceInput.stop();
    setVoiceHeard("");
    setVoiceReply("");
    stopVoice();
    setSelected(r.id);
    setStep(0);
    setReady([]);
    setHelperChecked(false);
    setScreen("detail");
    setNotice("");
  }
  async function favorite() {
    if (!loaded || localSaveBusy.current) return;
    localSaveBusy.current = true;
    setSavingRecipe(true);
    setNotice("");
    const operation = ++persistEpoch.current;
    const alreadySaved = stateSnapshot.current.favorites.includes(recipe.id);
    const nextFavorites = alreadySaved
      ? stateSnapshot.current.favorites.filter((id) => id !== recipe.id)
      : [...stateSnapshot.current.favorites, recipe.id];
    const saved = await saveState({ ...stateSnapshot.current, favorites: nextFavorites });
    if (saved) {
      setFavorites(nextFavorites);
      const message = alreadySaved
        ? "Removed from Saved. You can still find it in your kitchen."
        : "Saved on this phone. Open Saved to find this recipe.";
      setNotice(message);
      AccessibilityInfo.announceForAccessibility(message);
    } else {
      const message = alreadySaved
        ? "This recipe could not be removed. Please try again."
        : "This recipe was not added to Saved. Tap Save recipe on this phone to try again.";
      setNotice(message);
      AccessibilityInfo.announceForAccessibility(message);
    }
    if (operation === persistEpoch.current) setStorageFailed(!saved);
    localSaveBusy.current = false;
    setSavingRecipe(false);
  }
  useEffect(() => {
    if (!searching) return;
    const started = Date.now();
    setElapsed(0);
    const interval = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => clearInterval(interval);
  }, [searching]);

  function changeQuery(value: string) {
    abandonSearch();
    setQuery(value);
    setCorrectedQuery(null);
    setRanked(null);
    setSearchError(null);
  }
  function showLibrary() {
    abandonSearch();
    setTab("discover");
    setQuery("");
    setCorrectedQuery(null);
    setCategory("All");
    setRanked(null);
    setSearchError(null);
  }
  async function search(requested?: string, connected?: KitchenConnection) {
    if (!loaded || searchInFlight.current) return;
    Keyboard.dismiss();
    const originalQuery = (requested ?? query).trim();
    const input = normalizeRecipeQuery(originalQuery);

    if (input.length < 3) {
      setSearchError({
        title: "What would you like to make?",
        message: "Type a meal or ingredient, such as tomato pasta.",
        retryable: false,
      });
      return;
    }
    setQuery(originalQuery);
    const correction = input !== originalQuery.replace(/\s+/g, " ") ? input : null;
    setCorrectedQuery(correction);
    setSearchError(null);
    setNotice("");
    const previousId = requestedRecipeId(recipeRequests, input);
    const previous = recipes.find(r => r.id === previousId);
    if (previous) {
      setRecipeRequests(all => rememberRecipeRequest(all, originalQuery, previous.id));
      void recipeHistory.record({ originalQuery, query: input, recipeId: previous.id, recipeTitle: previous.title });
      setCategory("All");
      setRanked([previous.id]);
      open(previous);
      setNotice(`${correction ? `Using “${correction}” for this search. ` : ""}Opened the guide already on this phone.`);
      return;
    }
    const readyRecipes = requestNeedsExactMatch(input) ? [] : recipes.filter((r) =>
      recipeMatches(input, [
        r.title,
        ...r.tags,
        ...r.ingredients.map((i) => i.name),
      ]),
    );
    if (readyRecipes.length) {
      setCategory("All");
      setRanked(readyRecipes.map((r) => r.id));
      if (readyRecipes.length === 1) {
        setRecipeRequests(all => rememberRecipeRequest(all, originalQuery, readyRecipes[0].id));
        void recipeHistory.record({ originalQuery, query: input, recipeId: readyRecipes[0].id, recipeTitle: readyRecipes[0].title });
        open(readyRecipes[0]);
        if (correction) setNotice(`Using “${correction}” for this search.`);
      }
      else
        setNotice(
          `Found ${readyRecipes.length} ready recipes. Choose one below.`,
        );
      return;
    }
    const cooldown = searchCooldown.current;
    if (cooldown?.key === recipeQueryKey(input) && Date.now() < cooldown.retryAt) {
      setSearchError({ ...cooldown, retryable: true });
      return;
    }
    searchAbort.current?.abort();
    const request = new AbortController();
    searchAbort.current = request;
    const epoch = ++searchEpoch.current;
    searchInFlight.current = true;
    setSearching(true);
    AccessibilityInfo.announceForAccessibility(
      "Getting your cooking guide. You can cancel while you wait.",
    );
    try {
      const active = connected || (await ensureConnection());
      if (epoch !== searchEpoch.current) return;
      if (!active) throw new Error("Check your internet connection, then try again. Your saved recipes still work.");
      const response = await fetchWithTimeout(
        active.base.replace(/\/$/, "") + "/recipe",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + active.token,
          },
          body: JSON.stringify({ query: input, originalQuery }),
          signal: request.signal,
        },
        75000,
      );
      const body = await response.json();
      if (epoch !== searchEpoch.current) return;
      if (response.status === 401 || response.status === 403) {
        cloudRef.current = null;
        setConnectionStatus("offline");
        setSearchError({
          title: "Let’s try that again",
          message:
            "Your online session needs refreshing. Tap Try again. Your meal will stay here.",
          retryable: true,
        });
        return;
      }
      if (!response.ok) {
        if (response.status === 429 || body.code === "RECIPE_IN_PROGRESS") {
          const problem = {
            key: recipeQueryKey(input),
            retryAt: recipeRetryDeadline(body.retryAfter, response.headers.get("Retry-After")),
            title: response.status === 429 ? "Online recipes need a pause" : "This recipe is still being prepared",
            message: typeof body.error === "string" ? body.error : "Try again shortly. You can still open recipes already on this phone.",
          };
          searchCooldown.current = problem;
          setSearchError({ ...problem, retryable: true });
          return;
        }
        setSearchError({
          title:
            response.status === 422
              ? "We couldn’t make this guide yet"
              : response.status === 502
                ? "This guide needs another check"
                : "The recipe maker is busy",
          message:
            response.status === 503
              ? "It could not make your guide right now. Try again in a moment, or choose a ready-to-cook recipe below."
              : typeof body.error === "string"
                ? body.error
                : "Please try again, or choose a recipe already in your kitchen.",
          retryable: response.status !== 422,
        });
        return;
      }
      const next = parseGeneratedRecipe(body.recipe);
      if (!next)
        throw Error(
          "This recipe needs another check. Please try again or choose a saved recipe.",
        );
      setCustomRecipes((all) => [...all.filter((r) => r.id !== next.id), next]);
      setRecipeRequests(all => rememberRecipeRequest(all, originalQuery, next.id));
      void recipeHistory.refresh();
      setRanked([next.id]);
      setCategory("All");
      setSelected(next.id);
      setStep(0);
      setReady([]);
      setHelperChecked(false);
      setConnectionStatus("ready");
      setScreen("detail");
      setNotice(
        `${correction ? `Using “${correction}” for this search. ` : ""}Your cooking guide is ready. Review it with your trusted helper before cooking.`,
      );
    } catch (error) {
      if (epoch === searchEpoch.current) {
        if (error instanceof TypeError) setConnectionStatus("offline");
        setSearchError({
          title:
            error instanceof TypeError
              ? "Your kitchen is out of reach"
              : "This is taking longer than expected",
          message:
            error instanceof TypeError
              ? "Check your internet connection. Your ready recipes still work."
              : error instanceof Error && error.name !== "AbortError"
                ? error.message
                : "Your meal is still in the search box. Try again, or choose a ready recipe.",
          retryable: true,
        });
      }
    } finally {
      if (epoch === searchEpoch.current) {
        searchInFlight.current = false;
        setSearching(false);
      }
    }
  }
  function cancelSearch() {
    abandonSearch();
    setNotice("Recipe search stopped.");
  }
  function abandonSearch() {
    searchEpoch.current++;
    searchAbort.current?.abort();
    searchInFlight.current = false;
    setSearching(false);
  }
  const exactSearchOnly = requestNeedsExactMatch(query);
  const exactSearchRecipe = exactSearchOnly ? requestedRecipeId(recipeRequests, query) : undefined;
  const matches = recipes
    .filter(
      (r) =>
        (tab !== "saved" || favorites.includes(r.id)) &&
        (category === "All" || r.category === category) &&
        (!query.trim() ||
          (ranked
            ? ranked.includes(r.id)
            : exactSearchOnly ? r.id === exactSearchRecipe : recipeMatches(query, [
                r.title,
                r.description,
                ...r.tags,
                ...r.ingredients.map((i) => i.name),
              ]))),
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
            style={{ minHeight: 44, justifyContent: "center" }}
            onPress={() => navigate("discover")}
          >
            <Text style={styles.logo}>
              kind<Text style={{ fontWeight: "400" }}>kitchen</Text>
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: voice }}
            aria-checked={voice}
            accessibilityLabel="Automatic step reading"
            onPress={() => {
              setVoice(!voice);
              if (voice) stopVoice();
            }}
            style={[styles.voiceToggle, voice && { backgroundColor: C.green }]}
          >
            <Text
              style={{ color: voice ? "white" : C.green, fontWeight: "700" }}
            >
              ◖ Read {voice ? "on" : "off"}
            </Text>
          </Pressable>
        </View>
        {storageFailed && (
          <View accessibilityRole="alert" style={styles.storageWarning}>
            <Text style={[styles.small, large && styles.large]}>
              This phone could not save your changes. Keep the app open and try again.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try saving changes again"
              onPress={() => void persistCurrentState()}
              disabled={savingRecipe}
              style={styles.storageRetry}
            >
              <Text style={styles.readText}>Try saving changes again</Text>
            </Pressable>
          </View>
        )}
        {notice !== "" && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${notice} Dismiss`}
            onPress={() => {
              stopTimerSound();
              setNotice("");
            }}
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
              <KitchenHero saved={tab === "saved"} />
              <RecipeSearch
                query={query}
                correctedQuery={correctedQuery}
                retryAt={searchError?.retryAt}
                onChangeQuery={changeQuery}
                onSearch={(value) => {
                  void search(value);
                }}
                onCancel={cancelSearch}
                busy={searching}
                elapsed={elapsed}
                connection={connectionStatus}
                onConnect={retryConnection}
                error={searchError}
                onClearError={() => setSearchError(null)}
                onShowLibrary={showLibrary}
                large={large}
              />
              {tab === "discover" && (
                <RecentSearches
                  items={recipeHistory.items}
                  localItems={localSearchItems}
                  busy={recipeHistory.busy}
                  error={recipeHistory.error}
                  large={large}
                  onSearch={value => void search(value)}
                  onRefresh={() => void recipeHistory.refresh()}
                  onClear={async () => {
                    const cleared = await recipeHistory.clear();
                    if (cleared) setRecipeRequests([]);
                    return cleared;
                  }}
                />
              )}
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
                    abandonSearch();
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
              <Text accessibilityRole="header" style={styles.libraryTitle}>
                {tab === "saved"
                  ? "Saved recipes"
                  : query
                    ? "Recipes for you"
                    : "Ready when you are"}{" "}
                <Text style={styles.small}>({matches.length})</Text>
              </Text>
              {matches.map((r) => (
                <RecipeCard
                  key={r.id}
                  recipe={r}
                  saved={favorites.includes(r.id)}
                  onPress={() => open(r)}
                  large={large}
                />
              ))}
              {!matches.length && (
                <View style={styles.empty}>
                  <Text style={styles.cardTitle}>
                    {tab === "saved"
                      ? "Your favourites will live here."
                      : "No ready recipe matches yet."}
                  </Text>
                  <Text style={styles.body}>
                    {tab === "saved"
                      ? "Open a recipe and tap Save."
                      : "Tap Find a recipe to make a new cooking guide, or choose a ready recipe."}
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
          {(screen === "detail" || screen === "cook") && (
            <RecipeVoiceControls
              active={voiceInput.active}
              status={voiceInput.status}
              speaking={speaking}
              error={voiceInput.error}
              heard={voiceHeard}
              response={voiceReply}
              large={large}
              onStart={() => void beginRecipeVoice()}
              onStop={() => void endRecipeVoice()}
              onPauseReading={() => void pauseRecipeReading()}
            />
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
                <MealArt recipeId={recipe.id} recipeTitle={recipe.title} size={275} />
              </View>
              <View style={[styles.row, { marginTop: 22 }]}>
                <Text accessibilityRole="header" style={[styles.title, { flex: 1, fontSize: 32 }]}>
                  {recipe.title}
                </Text>
              </View>
              <Text style={styles.subtitle}>{recipe.description}</Text>
              <Text style={styles.small}>
                {recipe.minutes} minutes · {recipe.servings} servings ·{" "}
                {recipe.steps.length} steps
              </Text>
              <View style={styles.localSave}>
                {favorites.includes(recipe.id) && (
                  <Text accessibilityLiveRegion="polite" style={[styles.small, large && styles.large]}>
                    Saved on this phone. Find this recipe in Saved.
                  </Text>
                )}
                <Button
                  large={large}
                  secondary
                  disabled={!loaded || savingRecipe}
                  label={savingRecipe ? "Saving changes…" : favorites.includes(recipe.id) ? "Remove from Saved" : "Save recipe on this phone"}
                  onPress={() => void favorite()}
                />
                {!favorites.includes(recipe.id) && (
                  <Text style={[styles.caption, large && styles.small]}>
                    Keep the ingredients, pictures, word help, and every cooking step on this phone.
                  </Text>
                )}
              </View>
              <ReadButton
                speaking={speaking}
                onRead={narrate}
                onStop={stopVoice}
                text={`${recipe.title}. ${recipe.description}. Check every ingredient label. ${recipe.allergens.length ? "Contains " + recipe.allergens.join(", ") : "Allergy information is not complete."}. You need: ${recipe.ingredients.map(i => i.amount + " " + i.name).join(". ")}. Tools: ${recipe.tools.join(". ")}.`}
              />
              <View style={styles.safetyNote}>
                <Text style={styles.safetyTitle}>Before you start</Text>
                <Text style={txt}>
                  Check every ingredient label. Contains:{" "}
                  {recipe.allergens.length ? recipe.allergens.join(", ") : "check all packages; this list may be incomplete"}. If an ingredient is unsafe for
                  you, choose a different recipe or ask your helper.
                </Text>
              </View>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Everything you need
              </Text>
              <Text style={styles.cardTitle}>Ingredients</Text>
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
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Tools and equipment
              </Text>
              <Text style={styles.small}>Tap each one when it is ready.</Text>
              {recipe.tools.map((tool, index) => {
                const id = `tool-${index}`;
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: ready.includes(id) }}
                    aria-checked={ready.includes(id)}
                    onPress={() =>
                      setReady((items) =>
                        items.includes(id)
                          ? items.filter((item) => item !== id)
                          : [...items, id],
                      )
                    }
                    style={[
                      styles.ingredient,
                      ready.includes(id) && { backgroundColor: C.sage },
                    ]}
                  >
                    <Text style={styles.check}>
                      {ready.includes(id) ? "✓" : "○"}
                    </Text>
                    <Text style={[styles.body, { flex: 1 }]}>{tool}</Text>
                  </Pressable>
                );
              })}
              {recipe.origin === "gemini" && (
                <View style={styles.safetyNote}>
                  <Text accessibilityRole="header" style={styles.safetyTitle}>
                    Check this new recipe together
                  </Text>
                  <Text style={txt}>
                    Gemini wrote these steps. Ask your trusted helper to check
                    the amounts, allergy labels, tools, times, and safety
                    instructions with you.
                  </Text>
                  <ReadButton
                    speaking={speaking}
                    onRead={narrate}
                    onStop={stopVoice}
                    text="Gemini wrote this recipe. Ask your trusted helper to check the ingredients, amounts, times, tools, and safety steps before cooking."
                  />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: helperChecked }}
                    aria-checked={helperChecked}
                    onPress={() => setHelperChecked(!helperChecked)}
                    style={styles.ingredient}
                  >
                    <Text style={styles.check}>
                      {helperChecked ? "✓" : "○"}
                    </Text>
                    <Text style={[styles.body, { flex: 1 }]}>
                      My helper and I have checked this recipe.
                    </Text>
                  </Pressable>
                </View>
              )}
              <Button
                large={large}
                label="I’m ready. Let’s cook →"
                disabled={recipe.origin === "gemini" && !helperChecked}
                onPress={() => {
                  setStep(0);
                  setScreen("cook");
                }}
              />
              <Text style={styles.caption}>
                {storageFailed
                  ? "Go at your pace. Your latest progress has not been saved yet."
                  : "Go at your pace. Your progress saves on this phone."}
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
                      requestAnimationFrame(() =>
                        scroll.current?.scrollTo({ y: 0, animated: false }),
                      );
                      if (voice || voiceInput.active)
                        void narrate(
                          voiceInput.active ? recipeStepSpeech({ ...voiceContext(), safetyAccepted: true }) : current.title + ". " + current.instruction,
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
                    <VisualGuide
                      kind={current.visual}
                      recipeId={recipe.id}
                        recipeTitle={recipe.title}
                        title={current.title}
                        instruction={current.instruction}
                      expanded={lesson}
                      onClose={() => setLesson(false)}
                    />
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
                    <Text style={styles.readText}>{"Enlarge photo"}</Text>
                  </Pressable>
                  <Text style={styles.caption}>
                    Real photo reference. Ask your helper to show the action.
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
                            if (deadline) {
                              stopTimerSound();
                              setDeadline(null);
                            } else {
                              void prepareCookingTimer();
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
                            stopTimerSound();
                            setDeadline(null);
                            setRemaining(current.timer || 0);
                          }}
                          style={styles.save}
                        >
                          <Text style={{ fontSize: 25 }}>↺</Text>
                        </Pressable>
                      </View>
                      <Text style={styles.caption}>
                        Keep the app open. Voice mode reads the timer alert.
                      </Text>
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
                    ? "Saved on this phone ✓"
                    : savingRecipe ? "Saving changes…" : "Save recipe on this phone"
                }
                secondary
                disabled={!loaded || savingRecipe || favorites.includes(recipe.id)}
                onPress={() => void favorite()}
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
              <Text accessibilityRole="header" style={styles.title}>
                {"A little kitchen\nknow-how."}
              </Text>
              <Text style={styles.subtitle}>
                Tap a picture. Hear an explanation. Try it together.
              </Text>
              <View style={styles.learningSearch}>
                <Text style={[styles.cardTitle, large && styles.large]}>
                  Find a kitchen skill
                </Text>
                <Text style={[styles.body, large && styles.large]}>
                  Type a word, like measuring, mixing, or draining.
                </Text>
                <View style={styles.learningSearchRow}>
                  <TextInput
                    accessibilityLabel="Search kitchen skills"
                    accessibilityHint="Searches your saved explanations as you type. No internet is needed."
                    value={learningQuery}
                    onChangeText={setLearningQuery}
                    placeholder="Search skills"
                    placeholderTextColor={C.muted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={80}
                    returnKeyType="search"
                    onSubmitEditing={() => Keyboard.dismiss()}
                    style={[styles.learningSearchInput, large && styles.large]}
                  />
                  {!!learningQuery && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Clear skill search"
                      onPress={() => setLearningQuery("")}
                      style={styles.learningClear}
                    >
                      <Text style={[styles.readText, large && { fontSize: 21 }]}>Clear</Text>
                    </Pressable>
                  )}
                </View>
                <Text style={[styles.small, large && styles.large]}>
                  Search works without internet.
                </Text>
              </View>
              <Text
                accessibilityLiveRegion="polite"
                style={[styles.learningCount, large && styles.large]}
              >
                Showing {filteredLearningTerms.length} of {learningTerms.length} skills
              </Text>
              {filteredLearningTerms.length === 0 && (
                <View style={styles.learningEmpty}>
                  <Text accessibilityRole="header" style={[styles.cardTitle, large && styles.large]}>
                    No matching skills yet
                  </Text>
                  <Text style={txt}>
                    Try a shorter word, like cup or rinse. Or see all the skills saved on this phone.
                  </Text>
                  <Button
                    label="Show all skills"
                    secondary
                    large={large}
                    onPress={() => setLearningQuery("")}
                  />
                </View>
              )}
              {filteredLearningTerms.map((t) => (
                <Pressable
                  key={`${t.id}:${t.title}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Learn about ${t.title}`}
                  accessibilityHint="Opens a picture, explanation, and a Read this to me button."
                  onPress={() => {
                    Keyboard.dismiss();
                    setTerm(t);
                  }}
                  style={[styles.lessonCard, large && styles.lessonCardLarge]}
                >
                  <View style={[styles.lessonThumb, large && { alignSelf: "center" }]}>
                    <VisualGuide kind={t.visual} title={t.title} instruction={t.description} size={100} />
                  </View>
                  <View style={[{ flex: 1, minWidth: 0 }, large && { flex: 0, width: "100%" }]}>
                    <Text style={[styles.cardTitle, large && styles.large]}>{t.title}</Text>
                    <Text style={[styles.small, large && styles.large]}>{t.description}</Text>
                  </View>
                  <Text style={styles.readText}>→</Text>
                </Pressable>
              ))}
            </>
          )}
          {screen === "home" && tab === "settings" && (
            <>
              <Text style={styles.eyebrow}>YOUR KITCHEN, YOUR WAY</Text>
              <Text accessibilityRole="header" style={styles.title}>
                {"Make yourself\ncomfortable."}
              </Text>
              <View style={styles.connectionCard}>
                <Text style={styles.cardTitle}>Your kitchen</Text>
                <Text style={styles.small}>
                  {connectionStatus === "ready"
                    ? service?.naturalVoice
                      ? "Online. Your natural voice is ready."
                      : "Online. Recipe search is ready."
                    : connectionStatus === "checking"
                      ? "Checking your connection…"
                      : "You can still use your saved recipes. Check your internet connection to make new ones."}
                </Text>
                <Button
                  label={
                    connectionStatus === "ready"
                      ? "Check connection"
                      : "Try connecting again"
                  }
                  onPress={retryConnection}
                  secondary
                  large={large}
                />
              </View>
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
                  name: "Natural voice",
                  hint: "A warm, natural voice from ElevenLabs. Needs internet.",
                  value: naturalVoice,
                  set: (v: boolean) => {
                    stopVoice();
                    setNaturalVoice(v);
                  },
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
                Natural voice uses ElevenLabs when you are online. If it is
                unavailable, your phone reads the words instead. Turn off Silent
                Mode on iPhone so the phone voice can be heard.
              </Text>
              <View style={styles.note}>
                <Text style={styles.cardTitle}>Your privacy matters.</Text>
                <Text style={styles.body}>
                  Recipes, favourites, and progress stay on this device. New
                  recipe requests go to Gemini through our online service.
                  Natural voice sends the words being read to ElevenLabs. Turn
                  it off to use only your phone’s voice.
                </Text>
              </View>
              <Button
                large={large}
                label="Photo credits"
                secondary
                onPress={() => setShowCredits(true)}
              />
              <Text style={styles.caption}>
                Kind Kitchen · CommuniHacks 2026. Development prototype. Ask
                your support team to review recipes and techniques before
                independent use.
              </Text>
              <Text style={styles.caption}>Preview: voice interruption update</Text>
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
                  accessibilityLabel={t.label}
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
        <PhotoCreditsModal
          visible={showCredits}
          onClose={() => setShowCredits(false)}
        />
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
                      <VisualGuide kind={term.visual} title={term.title} instruction={term.description} size={260} />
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
    paddingHorizontal: 20,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  logo: { fontSize: 25, fontWeight: "700", letterSpacing: -1.4, color: C.ink },
  libraryTitle: {
    fontSize: 24,
    fontWeight: "600",
    letterSpacing: -0.6,
    color: C.ink,
    marginBottom: 8,
  },
  libraryHint: {
    fontSize: 15,
    lineHeight: 23,
    color: C.muted,
    marginBottom: 22,
  },
  voiceToggle: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 30,
    backgroundColor: C.sage,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  eyebrow: {
    fontSize: 11,
    letterSpacing: 1.5,
    fontWeight: "700",
    color: "#4D718C",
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
    backgroundColor: "#EAF2F9",
    borderWidth: 1,
    borderColor: C.line,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#DAE0D3",
    backgroundColor: "#FFFFFF",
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
  learningSearch: {
    backgroundColor: C.sage,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    padding: 14,
    gap: 10,
  },
  learningSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    gap: 4,
  },
  learningSearchInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    padding: 12,
    fontSize: 18,
    color: C.ink,
  },
  learningClear: {
    minWidth: 64,
    minHeight: 52,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  learningCount: {
    fontSize: 16,
    lineHeight: 24,
    color: C.muted,
    marginVertical: 16,
  },
  learningEmpty: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: "white",
    gap: 10,
  },
  chip: {
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 25,
    backgroundColor: "#ECF3F9",
    marginRight: 8,
  },
  chipActive: { backgroundColor: C.green },
  recipeCard: {
    borderRadius: 25,
    borderWidth: 1,
    borderColor: C.line,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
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
    backgroundColor: "#EAF2F9",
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
    backgroundColor: "#FFFFFF",
    marginTop: 10,
    minHeight: 76,
  },
  check: { fontSize: 25, color: C.green },
  progress: {
    height: 6,
    borderRadius: 4,
    backgroundColor: "#D4E4F0",
    marginBottom: 28,
    marginTop: 12,
  },
  progressFill: { height: 6, borderRadius: 4, backgroundColor: "#628FAF" },
  guide: {
    backgroundColor: "#EAF2F9",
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
    borderColor: "#628FAF",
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
    backgroundColor: "#FFFFFF",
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
  lessonCardLarge: { flexDirection: "column", alignItems: "stretch" },
  setting: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  connection: { paddingTop: 10 },
  connectionCard: {
    backgroundColor: "#FFFFFF",
    borderColor: C.line,
    borderWidth: 1,
    padding: 18,
    borderRadius: 20,
    marginTop: 22,
    gap: 8,
  },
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
    backgroundColor: "#FFFFFF",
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
  localSave: { marginVertical: 14, gap: 7 },
  storageWarning: { paddingHorizontal: 16, paddingTop: 12, backgroundColor: "#FAEBDD", borderBottomWidth: 1, borderColor: C.line },
  storageRetry: { minHeight: 44, justifyContent: "center", paddingVertical: 8 },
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
