// Narration and its interruption listener share one native audio session.
// A counted hold prevents an older narration's cleanup from disabling a newer mic.
let duplexHolds = 0;

export function allowNarrationRecording() {
  duplexHolds++;
  let released = false;
  return () => { if (!released) { released = true; duplexHolds = Math.max(0, duplexHolds - 1); } };
}

export const narrationAllowsRecording = () => duplexHolds > 0;
