"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { HiSearch, HiX } from "react-icons/hi";
import { known, type Listing } from "@/lib/listings";

type Props = {
  query: string;
  onQueryChange: (query: string) => void;
  /** The best matches for what has been typed so far. */
  suggestions: Listing[];
  onPick: (listing: Listing) => void;
  reduceMotion: boolean;
};

/**
 * The dashboard's search box, following the WAI-ARIA combobox pattern: arrow keys move through
 * the suggestions, Enter opens one, Escape clears the box.
 */
export default function ListingSearch({ query, onQueryChange, suggestions, onPick, reduceMotion }: Props) {
  const [active, setActive] = useState(-1);
  const current = suggestions[active];

  const change = (next: string) => {
    onQueryChange(next);
    setActive(-1);
  };
  const pick = (listing: Listing) => {
    onPick(listing);
    setActive(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const count = suggestions.length;
    if (e.key === "ArrowDown" && count) {
      e.preventDefault();
      setActive((i) => (i + 1) % count);
    } else if (e.key === "ArrowUp" && count) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (e.key === "Enter" && current) {
      e.preventDefault();
      pick(current);
    } else if (e.key === "Escape") {
      change("");
    }
  };

  return (
    <div className="relative z-40">
      <label htmlFor="listing-search" className="mb-2 block text-base font-semibold text-gray-200">
        What are you looking for?
      </label>
      <div className="relative">
        <HiSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <input
          id="listing-search"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={suggestions.length > 0}
          aria-controls="listing-suggestions"
          aria-describedby="search-help"
          aria-activedescendant={current ? `suggestion-${current.id}` : undefined}
          autoComplete="off"
          placeholder="Try tutoring or volunteering"
          value={query}
          onKeyDown={onKeyDown}
          onChange={(e) => change(e.target.value)}
          className="h-14 w-full rounded-2xl border-2 border-gray-600 bg-[#fffdf9] pl-12 pr-14 text-base text-white placeholder-gray-400 transition-colors duration-150 focus:border-teal-300 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => change("")}
            className="absolute inset-y-0 right-0 flex w-14 items-center justify-center rounded-r-2xl text-gray-300 transition-colors hover:text-white"
          >
            <HiX aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
        {suggestions.length > 0 && (
          <ul
            id="listing-suggestions"
            role="listbox"
            aria-label="Search suggestions"
            className="absolute z-50 mt-2 w-full overflow-hidden rounded-2xl border border-gray-600 bg-[#fffdf9] shadow-[0_24px_48px_-20px_rgba(30,33,64,0.5)]"
          >
            {suggestions.map((listing, i) => {
              const details = [known(listing.location), known(listing.meetingTime)].filter(Boolean).join(" · ");
              return (
                <motion.li
                  key={listing.id}
                  id={`suggestion-${listing.id}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(listing)}
                  initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.12, delay: i * 0.03 }}
                  className={`cursor-pointer px-4 py-3 transition-colors hover:bg-gray-900 ${i === active ? "bg-gray-800" : ""}`}
                >
                  <span className="block font-semibold text-white">{listing.name}</span>
                  <span className="mt-0.5 block text-sm text-gray-400">{details || listing.category}</span>
                </motion.li>
              );
            })}
          </ul>
        )}
      </div>
      <p id="search-help" className="mt-2 text-sm text-gray-400">
        Search by name, topic or neighborhood. Small typos are fine.
      </p>
    </div>
  );
}
