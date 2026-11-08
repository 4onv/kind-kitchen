export type KitchenConnection = {
  base: string;
  token: string;
  expiresAt?: number;
};
export type ConnectionState =
  "checking" | "ready" | "offline" | "needs-pairing";

export function normalizeServerBase(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    )
      return null;
    return url.href.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

/** A blank saved setting must never erase the configured development server. */
export function resolveServerBase(
  saved: unknown,
  configured: unknown,
  metroHost?: string,
): string {
  const known = normalizeServerBase(saved) || normalizeServerBase(configured);
  if (known) return known;
  if (metroHost) {
    try {
      const host = new URL(`http://${metroHost}`).hostname;
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
      )
        return `http://${host}:8787`;
    } catch {
      /* No server inference from an unknown launch address. */
    }
  }
  return "";
}

export function parseConnection(value: unknown): KitchenConnection | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>,
    base = normalizeServerBase(item.base);
  return base &&
    typeof item.token === "string" &&
    /^[A-Za-z0-9_.-]{24,2048}$/.test(item.token)
    ? {
        base,
        token: item.token,
        ...(typeof item.expiresAt === "number" &&
        Number.isFinite(item.expiresAt)
          ? { expiresAt: item.expiresAt }
          : {}),
      }
    : null;
}

/** Accept a launch credential only for the server already trusted by this app. */
export function connectionFromLink(
  link: string,
  trustedBase: string,
): KitchenConnection | null {
  try {
    const url = new URL(link),
      server = new URL(trustedBase);
    if (
      !["exp:", "exps:", "kindkitchen:"].includes(url.protocol) ||
      url.hostname !== server.hostname
    )
      return null;
    return parseConnection({
      base: trustedBase,
      token: url.searchParams.get("pair"),
    });
  } catch {
    return null;
  }
}

export function recipeMatches(query: string, fields: string[]): boolean {
  const normalize = (text: string) =>
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "");
  const stop = new Set([
    "a",
    "an",
    "the",
    "with",
    "and",
    "recipe",
    "recipes",
    "please",
    "make",
    "me",
    "i",
    "want",
  ]);
  const words = normalize(query)
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !stop.has(w));
  const haystack = new Set(normalize(fields.join(" ")).split(/[^a-z0-9]+/));
  return words.every((word) => haystack.has(word));
}
