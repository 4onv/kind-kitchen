export type VoiceOptions = {
  base?: string;
  token?: string;
  enabled?: boolean;
  slow?: boolean;
  onDone?: () => void;
  onFallback?: () => void;
};

export type VoicePorts = {
  stopDevice: () => Promise<void>;
  speakDevice: (text: string, slow: boolean, done: () => void) => void;
  requestAudio: (
    text: string,
    options: VoiceOptions,
    signal: AbortSignal,
  ) => Promise<Uint8Array>;
  playAudio: (audio: Uint8Array, signal: AbortSignal) => Promise<void>;
};

/** One voice at a time. Every async boundary checks whether this utterance still owns playback. */
export function createVoiceController(ports: VoicePorts) {
  let generation = 0;
  let active: AbortController | undefined;
  let stopBarrier = Promise.resolve();

  function stop(): Promise<void> {
    generation += 1;
    active?.abort();
    active = undefined;
    // A delayed native Speech.stop must finish before a newer utterance can start.
    stopBarrier = stopBarrier.then(() => ports.stopDevice()).catch(() => {});
    return stopBarrier;
  }

  async function speak(
    text: string,
    options: VoiceOptions = {},
  ): Promise<void> {
    const stopped = stop();
    const id = generation;
    const controller = new AbortController();
    active = controller;
    const isCurrent = () => id === generation && !controller.signal.aborted;
    const finish = () => {
      if (!isCurrent()) return;
      active = undefined;
      options.onDone?.();
    };
    await stopped;
    if (!isCurrent()) return;
    if (!text.trim()) {
      finish();
      return;
    }

    if (options.enabled !== false && options.base && options.token) {
      let played = false;
      try {
        const audio = await ports.requestAudio(
          text,
          options,
          controller.signal,
        );
        if (!isCurrent()) return;
        await ports.playAudio(audio, controller.signal);
        played = true;
      } catch {
        if (!isCurrent()) return;
        options.onFallback?.();
      }
      if (played) {
        finish();
        return;
      }
    }
    if (!isCurrent()) return;
    await new Promise<void>((resolve) => {
      const done = () => {
        controller.signal.removeEventListener("abort", done);
        resolve();
      };
      controller.signal.addEventListener("abort", done, { once: true });
      try {
        ports.speakDevice(text, options.slow === true, done);
      } catch {
        done();
      }
    });
    // Abort releases the speech promise before native Speech.stop necessarily
    // finishes. Keep callers' microphone barriers held until the speaker is quiet.
    await stopBarrier;
    finish();
  }

  return { speak, stop };
}
