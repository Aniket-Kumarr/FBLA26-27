"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listingKey } from "@/lib/listings";

const STORAGE_KEY = "clt-saved-listings";

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return []; // storage blocked or unreadable: start with nothing saved
  }
}

/**
 * The listings this visitor saved, newest last. They are kept in this browser, so they are
 * still there after a reload, and other open tabs stay in step.
 */
export function useSavedListings() {
  const [saved, setSaved] = useState<string[]>([]);
  const latest = useRef<string[]>([]); // the current list, readable straight after a change

  const update = useCallback((next: string[]) => {
    latest.current = next;
    setSaved(next);
  }, []);

  useEffect(() => {
    update(read());
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) update(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [update]);

  /** Saves or removes a listing. Returns true when it is now saved. */
  const toggle = useCallback(
    (name: string) => {
      const key = listingKey(name);
      const nowSaved = !latest.current.includes(key);
      const next = nowSaved ? [...latest.current, key] : latest.current.filter((k) => k !== key);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: it still works until the page is closed */
      }
      update(next);
      return nowSaved;
    },
    [update],
  );

  return { saved, toggle };
}
