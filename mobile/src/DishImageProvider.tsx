import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Recipe } from "./types";
import type { KitchenConnection } from "./connection";
import { dishImageSignature, dishImageUrl, parseDishImage, type DishImage } from "./dishImages";
import { loadDishImageFile, saveDishImageFile } from "./dishImageFiles";
import { fetchWithTimeout } from "./network";

type Picture = { signature: string; image?: DishImage; uri?: string; state: "loading" | "ready" | "error"; message?: string; retryAt?: number };
type Saved = { id: string; signature: string; image: DishImage };
type Context = { pictures: Record<string, Picture>; ensure: (recipe: Recipe, retry?: boolean) => void };
const Context = createContext<Context>({ pictures: {}, ensure: () => {} });
const STORAGE = "kind-kitchen-dish-pictures-v1";

export function DishImageProvider({ children, getConnection, base }: {
  children: React.ReactNode; getConnection: () => Promise<KitchenConnection | null>; base: string;
}) {
  const [pictures, setPictures] = useState<Record<string, Picture>>({});
  const state = useRef(pictures), connection = useRef(getConnection), records = useRef<Saved[]>([]);
  const inFlight = useRef(new Set<string>()), controllers = useRef(new Set<AbortController>()), mounted = useRef(true);
  const restored = useRef<Promise<void> | null>(null), writes = useRef(Promise.resolve());
  state.current = pictures; connection.current = getConnection;
  const update = useCallback((id: string, value: Picture) => {
    if (!mounted.current) return;
    state.current = { ...state.current, [id]: value };
    setPictures(state.current);
  }, []);
  useEffect(() => {
    mounted.current = true;
    restored.current = (async () => {
      try {
        const data = JSON.parse(await AsyncStorage.getItem(STORAGE) || "[]");
        if (!Array.isArray(data)) return;
        for (const item of data.slice(0, 80)) {
          const image = parseDishImage(item?.image);
          if (!image || typeof item.id !== "string" || item.id.length > 100 || typeof item.signature !== "string" || item.signature.length > 100000) continue;
          records.current.push({ id: item.id, signature: item.signature, image });
          const uri = await loadDishImageFile(image, dishImageUrl(base, image.key));
          update(item.id, { signature: item.signature, image, ...(uri ? { uri, state: "ready" as const } : { state: "error" as const, message: "Connect to load this picture." }) });
        }
      } catch { /* A guide remains usable even if image storage fails. */ }
    })();
    return () => { mounted.current = false; controllers.current.forEach(controller => controller.abort()); };
  }, [base, update]);

  const ensure = useCallback((recipe: Recipe, retry = false) => {
    if (recipe.origin !== "gemini") return;
    const signature = dishImageSignature(recipe), flightKey = recipe.id + signature;
    if (inFlight.current.has(flightKey)) return;
    inFlight.current.add(flightKey);
    void (async () => {
      await restored.current;
      const previous = state.current[recipe.id];
      if (previous?.signature === signature && (previous.state === "ready" || previous.state === "loading" || (!retry && previous.retryAt && previous.retryAt > Date.now()))) return;
      const controller = new AbortController(); controllers.current.add(controller);
      const timer = setTimeout(() => controller.abort(), 45000);
      update(recipe.id, { signature, state: "loading" });
      let retryAt = Date.now() + 60000;
      try {
        let image = previous?.signature === signature ? previous.image : undefined;
        let imageBase = base;
        if (!image) {
          const active = await connection.current();
          if (!active) throw Error("Connect to the internet to find a dish picture.");
          imageBase = active.base;
          for (;;) {
            const response = await fetchWithTimeout(active.base.replace(/\/$/, "") + "/recipe-image", {
              method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + active.token },
              body: JSON.stringify({ recipe }), signal: controller.signal,
            }, 35000);
            const body = await response.json();
            if (response.status === 202) {
              await new Promise<void>((resolve, reject) => {
                const cancel = () => { clearTimeout(wait); reject(Error("Picture is taking longer. Try again shortly.")); };
                const wait = setTimeout(() => { controller.signal.removeEventListener("abort", cancel); resolve(); }, 3000);
                if (controller.signal.aborted) cancel(); else controller.signal.addEventListener("abort", cancel, { once: true });
              });
              continue;
            }
            if (!response.ok) {
              retryAt = Date.now() + Math.max(60, Math.min(86400, Number(response.headers.get("retry-after")) || 60)) * 1000;
              throw Error(response.status === 429 ? "The picture service is busy. Try again later." : "No matching picture is available yet. You can still use this recipe.");
            }
            image = parseDishImage(body) || undefined;
            if (!image) throw Error("This picture could not be loaded. You can still use the recipe.");
            break;
          }
        }
        const uri = await saveDishImageFile(image, dishImageUrl(imageBase, image.key));
        update(recipe.id, { signature, image, uri, state: "ready" });
        records.current = [{ id: recipe.id, signature, image }, ...records.current.filter(item => item.id !== recipe.id)].slice(0, 80);
        const snapshot = JSON.stringify(records.current);
        writes.current = writes.current.catch(() => {}).then(() => AsyncStorage.setItem(STORAGE, snapshot));
        await writes.current.catch(() => {});
      } catch (error) {
        update(recipe.id, { signature, state: "error", image: previous?.signature === signature ? previous.image : undefined,
          message: error instanceof Error && error.name !== "AbortError" ? error.message : "The picture is taking longer. Try again shortly.", retryAt });
      } finally { clearTimeout(timer); controllers.current.delete(controller); }
    })().finally(() => inFlight.current.delete(flightKey));
  }, [base, update]);
  return <Context.Provider value={{ pictures, ensure }}>{children}</Context.Provider>;
}

export function useDishImage(recipe: Recipe | undefined, autoLoad: boolean) {
  const context = useContext(Context), signature = recipe ? dishImageSignature(recipe) : "";
  useEffect(() => { if (recipe && autoLoad) context.ensure(recipe); }, [recipe?.id, signature, autoLoad, context.ensure]);
  const found = recipe ? context.pictures[recipe.id] : undefined;
  return { picture: found?.signature === signature ? found : undefined, retry: () => { if (recipe) context.ensure(recipe, true); } };
}
