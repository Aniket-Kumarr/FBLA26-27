"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseClient } from "@/lib/supabase-client";
import { fromRow, fromText, inDisplayOrder, type Listing } from "@/lib/listings";

/** Stop waiting for the database after this long and show the written directory instead. */
const TIMEOUT_MS = 8000;

/**
 * Loads every listing for the dashboard.
 *
 *  - "live": the listings came from the database
 *  - "written": the database couldn't be reached, so these come from the team's written
 *    directory. Names and descriptions are real; places, times and map pins are not included.
 */
export function useDirectory() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [status, setStatus] = useState<"loading" | "live" | "written">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

    async function load() {
      let live: Listing[] = [];
      try {
        const { data, error } = await supabaseClient.from("lisitngs").select("*").abortSignal(controller.signal);
        if (error) throw error;
        live = (data ?? []).map(fromRow).filter((l): l is Listing => l !== null);
      } catch {
        // the notice on the page tells visitors what happened
      } finally {
        window.clearTimeout(timer);
      }
      if (cancelled) return;

      if (live.length > 0) {
        setListings(inDisplayOrder(live));
        setStatus("live");
        return;
      }
      // only downloaded when it is needed
      const { LISTING_TEXT } = await import("@/lib/listingText");
      if (cancelled) return;
      setListings(inDisplayOrder(fromText(LISTING_TEXT)));
      setStatus("written");
    }

    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus("loading");
    setAttempt((n) => n + 1);
  }, []);

  return { listings, status, retry };
}
