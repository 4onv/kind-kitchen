/** Bound a request's wait, including adapters that do not support AbortSignal. */
export async function withinDeadline(work, milliseconds, timeoutError) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise((_, reject) => { timer = setTimeout(() => reject(timeoutError()), milliseconds); }),
    ]);
  } finally { clearTimeout(timer); }
}
