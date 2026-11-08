import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { File } from "expo-file-system";
import { createUtteranceMeter, createVoiceInputController, type VoiceCapture, type VoiceClip, type VoiceInputState } from "./voiceInputController";
import { createVoiceInterruptionController } from "./voiceInterruptionController";
import { allowNarrationRecording, narrationAllowsRecording } from "./voiceAudioMode";
import { parseRecipeInterruption } from "./recipeCommands";

type Options = {
  paused: boolean;
  interruptionPaused?: boolean;
  transcribeAudio: (clip: VoiceClip, signal: AbortSignal) => Promise<string>;
  onTranscript: (text: string) => void | Promise<void>;
  onInterruption?: (transcript: string, spokenText: string) => void | Promise<void>;
  onError?: (message: string) => void;
};
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
type SpeechGlobals = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const recognitionClass = () => {
  const browser = globalThis as unknown as SpeechGlobals;
  return browser.SpeechRecognition || browser.webkitSpeechRecognition;
};
const cancelled = () => Object.assign(new Error("Listening stopped."), { name: "AbortError" });
const check = (signal: AbortSignal) => { if (signal.aborted) throw cancelled(); };
const MAX_BYTES = 512 * 1024;
const MAX_MS = 8000;
const INTERRUPT_MS = 3000;

function browserRecognition(signal: AbortSignal, interruptionText?: string): Promise<VoiceCapture> {
  const Constructor = recognitionClass()!;
  return new Promise((resolve, reject) => {
    check(signal);
    const engine = new Constructor();
    engine.lang = "en-CA"; engine.interimResults = interruptionText !== undefined; engine.continuous = false; engine.maxAlternatives = 1;
    let transcript = "", failure: Error | undefined, finished = false;
    let safetyTimer: ReturnType<typeof setTimeout> | undefined;
    let phraseTimer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (finished) return; finished = true;
      clearTimeout(limit); if (safetyTimer) clearTimeout(safetyTimer); if (phraseTimer) clearTimeout(phraseTimer);
      signal.removeEventListener("abort", abort);
      engine.onresult = null; engine.onerror = null; engine.onend = null;
      try { engine.abort(); } catch {}
      if (signal.aborted) reject(cancelled());
      else if (failure) reject(failure);
      else resolve(transcript ? { transcript } : null);
    };
    const abort = () => { try { engine.abort(); } catch {} safetyTimer = setTimeout(finish, 1000); };
    const limit = setTimeout(() => { try { engine.stop(); } catch {} safetyTimer = setTimeout(finish, 1000); }, MAX_MS);
    engine.onresult = event => {
      if (interruptionText !== undefined) {
        if (phraseTimer) clearTimeout(phraseTimer);
        const words: string[] = []; let allFinal = true;
        for (let i = 0; i < event.results.length; i++) {
          words.push(event.results[i][0].transcript);
          if (!event.results[i].isFinal) allFinal = false;
        }
        const candidate = words.join(" ").trim();
        transcript = parseRecipeInterruption(candidate, interruptionText) ? candidate : "";
        if (transcript) {
          // Ask for an early final result once the complete wake command is
          // stable. Later words can still invalidate it before onend dispatches.
          const endPhrase = () => { try { engine.stop(); } catch {} };
          if (allFinal) endPhrase(); else phraseTimer = setTimeout(endPhrase, 300);
        }
        return;
      }
      const final: string[] = [];
      for (let i = 0; i < event.results.length; i++) if (event.results[i].isFinal) final.push(event.results[i][0].transcript);
      transcript = final.join(" ").trim();
      if (transcript) { try { engine.stop(); } catch {} }
    };
    engine.onerror = event => {
      if (!["no-speech", "aborted"].includes(event.error)) {
        failure = new Error(["not-allowed", "service-not-allowed"].includes(event.error)
          ? "Allow microphone access in your browser to talk to the recipe."
          : event.error === "audio-capture" ? "No microphone was found. You can still use the buttons."
            : "Voice recognition could not connect. Check your internet, then try again.");
      }
      safetyTimer = setTimeout(finish, 1000);
    };
    engine.onend = finish;
    signal.addEventListener("abort", abort, { once: true });
    try { engine.start(); } catch (error) { failure = error instanceof Error ? error : new Error("Voice recognition could not start."); finish(); }
  });
}

async function browserRecording(signal: AbortSignal, maxMs = MAX_MS): Promise<VoiceCapture> {
  if (!globalThis.navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" || typeof AudioContext === "undefined")
    throw new Error("This browser cannot listen here. Try Safari or Chrome, or use the recipe buttons.");
  let stream: MediaStream | undefined, context: AudioContext | undefined;
  let recorder: MediaRecorder | undefined;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
    check(signal);
    context = new AudioContext(); await context.resume(); check(signal);
    const analyser = context.createAnalyser(); analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error("This browser cannot record a supported voice format. Try Safari or Chrome.");
    recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 });
    const meter = createUtteranceMeter(), samples = new Float32Array(analyser.fftSize), parts: Blob[] = [];
    const started = Date.now(); let size = 0;
    await new Promise<void>((resolve, reject) => {
      const stop = () => { if (recorder!.state !== "inactive") recorder!.stop(); };
      const interval = setInterval(() => {
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
        if (meter.sample(20 * Math.log10(Math.max(rms, 0.000001)), Date.now() - started)) stop();
      }, 160);
      const timeout = setTimeout(stop, maxMs);
      const cleanup = () => { clearInterval(interval); clearTimeout(timeout); signal.removeEventListener("abort", stop); };
      recorder!.ondataavailable = event => { size += event.data.size; if (size > MAX_BYTES) stop(); else parts.push(event.data); };
      recorder!.onstop = () => { cleanup(); resolve(); };
      recorder!.onerror = () => { cleanup(); reject(new Error("The microphone stopped. Please try voice mode again.")); };
      signal.addEventListener("abort", stop, { once: true });
      recorder!.start(250);
    });
    check(signal);
    if (!meter.hasSpeech()) return null;
    if (size > MAX_BYTES) throw new Error("That voice message was too long. Please say one short instruction.");
    const blob = new Blob(parts, { type: mimeType });
    const audioBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
      reader.onerror = () => reject(new Error("Your voice message could not be read. Please try again."));
      reader.readAsDataURL(blob);
    });
    check(signal);
    return { audioBase64, mimeType: mimeType.split(";")[0], durationMs: Math.min(maxMs, Date.now() - started) };
  } finally {
    try { if (recorder?.state === "recording") recorder.stop(); } catch {}
    stream?.getTracks().forEach(track => track.stop());
    await context?.close().catch(() => {});
  }
}

/** Foreground microphone capture using only modules already included in Expo Go. */
export function useRecipeVoiceInput(options: Options) {
  const latest = useRef(options); latest.current = options;
  const mounted = useRef(true);
  const active = useRef(false);
  const foreground = useRef(true);
  const requestingPermission = useRef(false);
  const [state, setState] = useState<VoiceInputState>({ active: false, status: "off", error: null });
  const [interruptionError, setInterruptionError] = useState<string | null>(null);
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY, sampleRate: 16000, numberOfChannels: 1, bitRate: 32000,
    isMeteringEnabled: true, directory: "cache", android: { outputFormat: "mpeg4", audioEncoder: "aac", maxFileSize: MAX_BYTES, audioSource: "voice_communication" },
  });
  const recorderRef = useRef(recorder); recorderRef.current = recorder;
  async function capture(signal: AbortSignal, maxMs = MAX_MS, interruptionText?: string): Promise<VoiceCapture> {
      if (Platform.OS === "web") return recognitionClass() ? browserRecognition(signal, interruptionText) : browserRecording(signal, maxMs);
      const audio = recorderRef.current;
      let uri: string | null = null, prepared = false;
      const meter = createUtteranceMeter(), started = Date.now();
      try {
        check(signal);
        await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: false, shouldPlayInBackground: false, playsInSilentMode: true, shouldRouteThroughEarpiece: false, interruptionMode: "doNotMix" });
        check(signal);
        await audio.prepareToRecordAsync(); prepared = true; uri = audio.uri; check(signal);
        audio.record({ forDuration: maxMs / 1000 });
        await new Promise<void>((resolve, reject) => {
          const finish = () => { clearInterval(interval); clearTimeout(timeout); signal.removeEventListener("abort", finish); resolve(); };
          const interval = setInterval(() => {
            try {
              const status = audio.getStatus();
              if (meter.sample(status.metering, Date.now() - started) || !status.isRecording) finish();
            } catch (error) { clearInterval(interval); clearTimeout(timeout); signal.removeEventListener("abort", finish); reject(error); }
          }, 160);
          const timeout = setTimeout(finish, maxMs);
          signal.addEventListener("abort", finish, { once: true });
          if (signal.aborted) finish();
        });
        await audio.stop(); prepared = false; uri = audio.uri;
        // Keep duplex playback active only while narration owns an interruption listener.
        await setAudioModeAsync({ allowsRecording: narrationAllowsRecording() });
        check(signal);
        if (!meter.hasMeter()) throw new Error("This microphone cannot detect speech pauses. You can still use the recipe buttons.");
        if (!meter.hasSpeech() || !uri) return null;
        const file = new File(uri);
        if (file.size > MAX_BYTES) throw new Error("That voice message was too long. Please say one short instruction.");
        const audioBase64 = await file.base64(); check(signal);
        return { audioBase64, mimeType: "audio/mp4", durationMs: Math.min(maxMs, Date.now() - started) };
      } finally {
        // Expo can release the shared recorder while an unmount is cancelling it.
        // Native methods/getters may then throw synchronously; still restore playback.
        if (prepared) {
          try { await audio.stop(); } catch {}
          try { uri = audio.uri || uri; } catch {}
        }
        await setAudioModeAsync({ allowsRecording: narrationAllowsRecording() }).catch(() => {});
        if (uri) { try { const file = new File(uri); if (file.exists) file.delete(); } catch {} }
      }
  }
  const controller = useRef<ReturnType<typeof createVoiceInputController> | null>(null);
  if (!controller.current) controller.current = createVoiceInputController({
    permission: async () => {
      requestingPermission.current = true;
      try {
        if (Platform.OS === "web") {
          if (!globalThis.navigator?.mediaDevices?.getUserMedia) throw new Error("Microphone access needs Safari or Chrome on a secure connection.");
          // Ask only after the explicit start gesture; release the permission probe.
          try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach(track => track.stop());
          } catch { throw new Error("Allow microphone access in your browser to talk to the recipe."); }
          return;
        }
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) throw new Error("Allow microphone access in your phone settings to talk to the recipe.");
      } finally {
        requestingPermission.current = false;
      }
    },
    capture: signal => capture(signal),
    transcribe: (clip, signal) => latest.current.transcribeAudio(clip, signal),
    onTranscript: text => latest.current.onTranscript(text),
    onState: value => { active.current = value.active; if (mounted.current) setState(value); },
    onError: message => latest.current.onError?.(message),
  });
  const input = controller.current;
  const interruptionController = useRef<ReturnType<typeof createVoiceInterruptionController> | null>(null);
  if (!interruptionController.current) interruptionController.current = createVoiceInterruptionController({
    capture: (signal, spokenText) => capture(signal, INTERRUPT_MS, spokenText),
    transcribe: (clip, signal) => latest.current.transcribeAudio(clip, signal),
    accepts: (transcript, spokenText) => parseRecipeInterruption(transcript, spokenText) !== null,
    canListen: () => active.current && foreground.current && !latest.current.interruptionPaused && !!latest.current.onInterruption,
    onInterruption: (transcript, spokenText) => latest.current.onInterruption?.(transcript, spokenText),
    onError: message => { if (mounted.current) setInterruptionError(message); },
  });
  const interruptions = interruptionController.current;
  const interruptionOwner = useRef(0);
  async function stopAll() {
    interruptionOwner.current++;
    active.current = false;
    if (mounted.current) setInterruptionError(null);
    await Promise.all([input.stop(), interruptions.stop()]);
  }
  async function suspendAll() {
    interruptionOwner.current++;
    await Promise.all([input.suspend(), interruptions.stop()]);
  }
  async function start() {
    await interruptions.stop();
    return input.start();
  }
  async function beginInterruption(spokenText: string, isCurrent = () => true) {
    const owner = ++interruptionOwner.current;
    await interruptions.stop();
    if (owner !== interruptionOwner.current || !isCurrent() || !active.current || !foreground.current || latest.current.interruptionPaused || !latest.current.onInterruption)
      return async () => {};
    setInterruptionError(null);
    const releaseAudio = allowNarrationRecording();
    const finish = await interruptions.begin(spokenText, isCurrent);
    let ended = false;
    return async () => {
      if (ended) return; ended = true;
      await finish();
      releaseAudio();
      if (Platform.OS !== "web") await setAudioModeAsync({ allowsRecording: narrationAllowsRecording() }).catch(() => {});
      if (mounted.current && interruptionOwner.current === owner) setInterruptionError(null);
    };
  }
  useEffect(() => { input.setPaused(options.paused); }, [input, options.paused]);
  useEffect(() => { if (options.interruptionPaused) void interruptions.stop(); }, [interruptions, options.interruptionPaused]);
  useEffect(() => {
    mounted.current = true;
    const listener = AppState.addEventListener("change", value => {
      // iOS permission sheets can briefly mark the foreground app inactive.
      if (value === "active") foreground.current = true;
      if (value === "background" || (value === "inactive" && !requestingPermission.current)) {
        foreground.current = false; void stopAll();
      }
    });
    const hidden = () => {
      foreground.current = !globalThis.document?.hidden;
      if (!foreground.current) void stopAll();
    };
    if (Platform.OS === "web") document.addEventListener("visibilitychange", hidden);
    return () => {
      mounted.current = false; listener.remove();
      if (Platform.OS === "web") document.removeEventListener("visibilitychange", hidden);
      foreground.current = false; void stopAll();
    };
  }, [input]);
  return { ...state, error: state.error || interruptionError, start, stop: stopAll, suspend: suspendAll, resume: input.resume, beginInterruption };
}
