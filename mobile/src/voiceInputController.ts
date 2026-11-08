export type VoiceClip = { audioBase64: string; mimeType: string; durationMs: number };
export type VoiceCapture = { transcript: string } | VoiceClip | null;
export type VoiceInputStatus = "off" | "listening" | "processing" | "paused" | "error";
export type VoiceInputState = { active: boolean; status: VoiceInputStatus; error: string | null };

type Ports = {
  permission: () => Promise<void>;
  capture: (signal: AbortSignal) => Promise<VoiceCapture>;
  transcribe: (clip: VoiceClip, signal: AbortSignal) => Promise<string>;
  onTranscript: (text: string) => void | Promise<void>;
  onState: (state: VoiceInputState) => void;
  onError?: (message: string) => void;
  getScope?: () => unknown;
  pause?: (ms: number) => Promise<void>;
};

/** One utterance at a time. Capture always finishes before narration can begin. */
export function createVoiceInputController(ports: Ports) {
  let active = false, paused = false, foreground = true, holds = 0, epoch = 0;
  let current: AbortController | undefined;
  let capturing: Promise<VoiceCapture> | undefined;
  let lastState: VoiceInputState | undefined;
  const sleep = ports.pause || (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const report = (status: VoiceInputStatus, error: string | null = null) => {
    if (lastState?.active === active && lastState.status === status && lastState.error === error) return;
    lastState = { active, status, error }; ports.onState(lastState);
  };
  const valid = (id: number, signal: AbortSignal, scope: unknown) => active && foreground && epoch === id && !signal.aborted && scope === ports.getScope?.();

  async function run(id: number) {
    while (active && id === epoch) {
      if (paused || !foreground || holds > 0) { report("paused"); await sleep(150); continue; }
      const request = new AbortController(); current = request;
      const scope = ports.getScope?.();
      try {
        report("listening");
        const work = ports.capture(request.signal); capturing = work;
        let value: VoiceCapture;
        try { value = await work; } finally { if (capturing === work) capturing = undefined; }
        if (!valid(id, request.signal, scope)) continue;
        if (value) {
          report("processing");
          const text = ("transcript" in value ? value.transcript : await ports.transcribe(value, request.signal)).trim();
          if (valid(id, request.signal, scope) && text) await ports.onTranscript(text.slice(0, 500));
        }
      } catch (error) {
        if (!valid(id, request.signal, scope)) continue;
        active = false;
        const message = error instanceof Error ? error.message : "The microphone could not connect. Please try again.";
        report("error", message); ports.onError?.(message); break;
      } finally { if (current === request) current = undefined; }
      if (active && id === epoch) await sleep(200);
    }
  }

  return {
    async start() {
      if (active || !foreground) return false;
      active = true; const id = ++epoch; report("processing");
      try {
        await capturing?.catch(() => {});
        if (!active || id !== epoch) return false;
        await ports.permission();
        if (active && id === epoch) { void run(id); return true; }
        return false;
      } catch (error) {
        if (!active || id !== epoch) return false;
        active = false;
        const message = error instanceof Error ? error.message : "Allow microphone access to talk to your recipe.";
        report("error", message); ports.onError?.(message);
        return false;
      }
    },
    async stop() {
      active = false; const stopped = ++epoch; current?.abort();
      await capturing?.catch(() => {});
      if (epoch === stopped) report("off");
    },
    async suspend() {
      holds++; current?.abort();
      await capturing?.catch(() => {});
      if (active) report("paused");
    },
    resume() { holds = Math.max(0, holds - 1); },
    setPaused(value: boolean) { paused = value; if (value) current?.abort(); },
    async setForeground(value: boolean) {
      foreground = value;
      if (!value) {
        current?.abort();
        await capturing?.catch(() => {});
        if (active) report("paused");
      }
    },
    async invalidate() {
      // A screen/step change ends this utterance without changing the opt-in.
      current?.abort();
      await capturing?.catch(() => {});
    },
  };
}

/** Suppress silence uploads; a short pause ends an utterance after speech starts. */
export function createUtteranceMeter() {
  let speechMs = 0, lastSpeechMs = 0, measured = false;
  return {
    sample(db: number | undefined, elapsedMs: number) {
      if (typeof db === "number" && Number.isFinite(db)) {
        measured = true;
        if (db > -42) { speechMs += 160; lastSpeechMs = elapsedMs; }
      }
      return speechMs >= 320 && elapsedMs - lastSpeechMs >= 1000;
    },
    hasSpeech: () => speechMs >= 320,
    hasMeter: () => measured,
  };
}
