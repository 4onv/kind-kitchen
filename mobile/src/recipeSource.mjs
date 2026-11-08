export function normalizeRecipeSourceUrl(value) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase();
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !hostname.includes(".") ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      /^\[|^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
