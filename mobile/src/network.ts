/** AbortController works in Hermes as well as the browser preview. */
export async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
) {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  const upstream = options.signal;
  if (upstream?.aborted) controller.abort();
  upstream?.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(cancel, timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    upstream?.removeEventListener("abort", cancel);
  }
}
