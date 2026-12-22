"use client";

import { AnimatePresence, motion } from "framer-motion";
import type { Listing } from "@/lib/listings";
import ListingBuilding from "./ListingBuilding";

/** How many buildings fit side by side before the rest are counted instead. */
const SHOWN = 6;

/** Rough outlines that stand in until something is saved: x, width, height in a 360 × 100 view. */
const OUTLINE = [
  [14, 34, 46], [54, 28, 70], [88, 40, 38], [134, 30, 86], [170, 36, 58],
  [212, 28, 74], [246, 42, 42], [294, 28, 62], [328, 24, 48],
];

type Props = {
  /** Saved listings, newest first. */
  listings: Listing[];
  onOpen: (listing: Listing) => void;
  onShowAll: () => void;
  reduceMotion: boolean;
};

/**
 * The visitor's own skyline: every listing they save adds its building, with the lights on.
 * It is a shortcut as well as a picture. Each building is a button that opens its listing.
 */
export default function SavedSkyline({ listings, onOpen, onShowAll, reduceMotion }: Props) {
  const shown = listings.slice(0, SHOWN);
  const extra = listings.length - shown.length;

  return (
    <section aria-labelledby="skyline-title" className="theme-night relative flex flex-col overflow-hidden rounded-3xl bg-black px-5 pt-4 lg:min-h-[214px]">
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <h2 id="skyline-title" className="text-lg font-extrabold text-white" style={{ fontFamily: "Nunito, sans-serif" }}>
          Your skyline
        </h2>
        {listings.length > 0 && (
          <button
            type="button"
            onClick={onShowAll}
            className="-mr-2 inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-gray-300 underline-offset-4 hover:text-white hover:underline"
          >
            {extra > 0 ? `See all ${listings.length}` : `${listings.length} saved`}
          </button>
        )}
      </div>

      {listings.length === 0 ? (
        <>
          <p className="max-w-[34ch] text-sm leading-relaxed text-gray-300">Save a listing and its building lights up here, so you can find it again.</p>
          <svg viewBox="0 0 360 100" aria-hidden="true" className="mt-auto w-full pt-3">
            {OUTLINE.map(([x, w, h]) => (
              <rect key={x} x={x} y={100 - h} width={w} height={h} rx="2" fill="#1b2542" />
            ))}
          </svg>
        </>
      ) : (
        <ul className="mt-auto flex items-end gap-1 border-b border-white/15 pt-2">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((listing) => (
              <motion.li
                key={listing.id}
                layout={!reduceMotion}
                className="min-w-0 max-w-[52px] flex-1 sm:max-w-[76px]"
                style={{ originY: 1 }}
                initial={reduceMotion ? false : { scaleY: 0, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                exit={reduceMotion ? { opacity: 0, transition: { duration: 0 } } : { scaleY: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
              >
                <button
                  type="button"
                  onClick={() => onOpen(listing)}
                  aria-label={`Open ${listing.name}`}
                  title={listing.name}
                  className="block w-full rounded-t-lg transition-transform duration-200 hover:-translate-y-1 focus-visible:-outline-offset-2"
                >
                  <ListingBuilding name={listing.name} section={listing.category} lit className="block w-full" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
