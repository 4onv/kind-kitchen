export function normalizeRecipeSourceUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !hostname.includes(".") ||
      hostname === "localhost" ||
      /\.(?:local|localhost|internal|test)$/.test(hostname) ||
      /^\[|^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
    )
      return null;
    // A fragment points into the same page and is not sent in a retrieval.
    // Preserve path/query case and spelling: these are not dish-name searches.
    url.hostname = hostname;
    url.hash = "";
    return url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}
