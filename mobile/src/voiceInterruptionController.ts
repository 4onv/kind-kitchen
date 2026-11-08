import type { VoiceCapture, VoiceClip } from "./voiceInputController";

type Ports = {
  capture: (signal: AbortSignal, spokenText: string) => Promise<VoiceCapture>;
  transcribe: (clip: VoiceClip, signal: AbortSignal) => Promise<string>;
  accepts: (transcript: string, spokenText: string) => boolean;
  canListen: () => boolean;
  onInterruption: (transcript: string, spokenText: string) => void | Promise<void>;
  onError: (message: string) => void;
  onState?: (state: "off" | "listening" | "processing") => void;
  maxTranscriptions?: number;
  pause?: (ms: number) => Promise<void>;
};
type Session = { controller: AbortController; isCurrent: () => boolean; capturing?: Promise<VoiceCapture> };

/** Separate from ordinary command responses, which can themselves await narration. */
export function createVoiceInterruptionController(ports: Ports) {
  let current: Session | undefined;
  let generation = 0;
  const pause = ports.pause || (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const valid = (session: Session) => current === session && !session.controller.signal.aborted && ports.canListen() && session.isCurrent();
  async function stopSession(session: Session) {
    session.controller.abort();
    await session.capturing?.catch(() => {});
    if (current === session) { current = undefined; ports.onState?.("off"); }
  }
  async function run(session: Session, spokenText: string) {
    const signal = session.controller.signal;
    let transcriptions = 0;
    while (valid(session)) {
      try {
        ports.onState?.("listening");
        const work = ports.capture(signal, spokenText); session.capturing = work;
        let value: VoiceCapture;
        try { value = await work; } finally { if (session.capturing === work) session.capturing = undefined; }
        if (!valid(session)) return;
        if (value) {
          if (!("transcript" in value) && transcriptions >= (ports.maxTranscriptions ?? Infinity)) {
            await stopSession(session);
            ports.onError("Voice interruptions are paused for this reading. Tap Pause reading. Ordinary listening returns when reading ends.");
            return;
          }
          if (!("transcript" in value)) transcriptions++;
          ports.onState?.("processing");
          const text = ("transcript" in value ? value.transcript : await ports.transcribe(value, signal)).trim().slice(0, 500);
          if (!valid(session)) return;
          if (text && ports.accepts(text, spokenText)) {
            // The mic is already closed. Dispatch outside the capture loop: the
            // callback cancels narration, whose finally awaits this session's stop.
            const dispatchGeneration = generation;
            void Promise.resolve().then(() => {
              if (!valid(session)) return;
              session.controller.abort();
              if (current === session) { current = undefined; ports.onState?.("off"); }
              return ports.onInterruption(text, spokenText);
            }).catch(error => {
              if (generation !== dispatchGeneration) return;
              ports.onError(error instanceof Error ? error.message : "The voice command could not finish. You can use the buttons.");
            });
            return;
          }
          if (!("transcript" in value) && transcriptions >= (ports.maxTranscriptions ?? Infinity)) {
            await stopSession(session);
            ports.onError("Voice interruptions are paused for this reading. Tap Pause reading. Ordinary listening returns when reading ends.");
            return;
          }
        }
      } catch (error) {
        if (!valid(session)) return;
        await stopSession(session);
        ports.onError(error instanceof Error ? error.message : "Voice interruption is unavailable. You can use Stop reading.");
        return;
      }
      await pause(100);
    }
  }
  return {
    async begin(spokenText: string, isCurrent = () => true) {
      const ticket = ++generation;
      if (current) await stopSession(current);
      if (ticket !== generation || !ports.canListen() || !isCurrent()) return async () => {};
      const session: Session = { controller: new AbortController(), isCurrent };
      current = session;
      void run(session, spokenText);
      return () => stopSession(session);
    },
    async stop() { generation++; if (current) await stopSession(current); },
  };
}
