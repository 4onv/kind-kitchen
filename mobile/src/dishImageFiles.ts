import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import type { DishImage } from "./dishImages";

const CACHE = "kind-kitchen-dish-pictures-v1", MAX_BYTES = 2 * 1024 * 1024;
function nativeFile(image: DishImage) {
  const suffix = image.mimeType === "image/jpeg" ? "jpg" : image.mimeType.split("/")[1];
  return new File(Paths.document, `kind-kitchen-dish-${image.key}.${suffix}`);
}
export async function loadDishImageFile(image: DishImage, url: string): Promise<string | null> {
  try {
    if (Platform.OS !== "web") { const file = nativeFile(image); return file.exists && file.size > 0 && file.size <= MAX_BYTES ? file.uri : null; }
    if (typeof caches === "undefined") return null;
    const saved = await (await caches.open(CACHE)).match(url);
    if (!saved) return null;
    const blob = await saved.blob();
    return blob.size > 0 && blob.size <= MAX_BYTES ? URL.createObjectURL(blob) : null;
  } catch { return null; }
}
export async function saveDishImageFile(image: DishImage, url: string): Promise<string> {
  const existing = await loadDishImageFile(image, url);
  if (existing) return existing;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let bytes: Uint8Array;
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== image.mimeType || Number(response.headers.get("content-length")) > MAX_BYTES) throw Error("Picture could not be downloaded.");
    bytes = new Uint8Array(await response.arrayBuffer());
  } finally { clearTimeout(timer); }
  if (!bytes.length || bytes.length > MAX_BYTES) throw Error("Picture could not be downloaded.");
  if (Platform.OS !== "web") { const file = nativeFile(image); await file.write(bytes); return file.uri; }
  const blob = new Blob([bytes.slice().buffer], { type: image.mimeType });
  if (typeof caches !== "undefined") {
    try { await (await caches.open(CACHE)).put(url, new Response(blob, { headers: { "Content-Type": image.mimeType } })); } catch { /* Browsers may deny persistent storage. */ }
  }
  return URL.createObjectURL(blob);
}
