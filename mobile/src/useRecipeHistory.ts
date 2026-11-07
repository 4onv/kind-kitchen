import { useCallback, useEffect, useRef, useState } from "react";
import type { KitchenConnection } from "./connection";
import { fetchWithTimeout } from "./network";
import { parseSearchHistory, type SearchHistoryItem } from "./searchHistory";

type HistoryRecord = { originalQuery: string; query: string; recipeId: string; recipeTitle: string };

export function useRecipeHistory(getConnection: () => Promise<KitchenConnection | null>, enabled: boolean) {
  const connection = useRef(getConnection);
  connection.current = getConnection;
  const [items, setItems] = useState<SearchHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const mounted = useRef(true);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);

  const request = useCallback(async (method: string, body?: HistoryRecord) => {
    const active = await connection.current();
    if (!active) throw Error("Connect to the internet to see your online search history.");
    const response = await fetchWithTimeout(active.base.replace(/\/$/, "") + "/history", {
      method,
      headers: { Authorization: "Bearer " + active.token, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }, 10000);
    if (!response.ok) throw Error("Your recent searches could not sync. Your saved recipes are still here.");
    return response.status === 204 ? {} : response.json();
  }, []);

  const refresh = useCallback(async () => {
    const current = ++generation.current;
    if (mounted.current) setBusy(true);
    try {
      const data = await request("GET");
      if (mounted.current && current === generation.current) { setItems(parseSearchHistory(data.items)); setError(""); }
    } catch (e) {
      if (mounted.current && current === generation.current) setError(e instanceof Error ? e.message : "Recent searches are unavailable.");
    } finally {
      if (mounted.current && current === generation.current) setBusy(false);
    }
  }, [request]);

  useEffect(() => { if (enabled) void refresh(); }, [enabled, refresh]);

  const record = useCallback((body: HistoryRecord) => {
    const work = writes.current.catch(() => {}).then(async () => {
      try { await request("POST", body); await refresh(); return true; }
      catch { if (mounted.current) setError("This search is on your phone. Its online copy could not be saved yet."); return false; }
    });
    writes.current = work;
    return work;
  }, [request, refresh]);

  const clear = useCallback(() => {
    // Queue behind earlier records so a slow save cannot reappear after deletion.
    generation.current++;
    if (mounted.current) setBusy(true);
    const work = writes.current.catch(() => {}).then(async () => {
      const current = ++generation.current;
      try {
        await request("DELETE");
        if (mounted.current && current === generation.current) { setItems([]); setError(""); }
        return true;
      } catch {
        if (mounted.current && current === generation.current) setError("Search history could not be cleared. Please try again.");
        return false;
      } finally { if (mounted.current && current === generation.current) setBusy(false); }
    });
    writes.current = work;
    return work;
  }, [request]);

  return { items, busy, error, refresh, record, clear };
}
