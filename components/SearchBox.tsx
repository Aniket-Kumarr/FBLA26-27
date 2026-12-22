"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { HiSearch, HiX } from "react-icons/hi";

type Props<T> = {
  /** Used for the input's id, and as the start of every other id in here. */
  id: string;
  label: string;
  placeholder: string;
  hint: string;
  query: string;
  onQueryChange: (query: string) => void;
  /** The best matches for what has been typed so far. */
  suggestions: T[];
  /** The smaller second line under a suggestion's name. */
  detailOf: (item: T) => string;
  onPick: (item: T) => void;
  /** Enter opens the best match even when no suggestion has been highlighted. */
  enterPicksFirst?: boolean;
  reduceMotion: boolean;
};

/**
 * The search box used on the home page and the dashboard, following the WAI-ARIA combobox
 * pattern: arrow keys move through the suggestions, Enter opens one, Escape clears the box.
 *
 * The box itself always uses the light colours (`theme-day`), so it reads the same on the cream
 * dashboard and on the dark hero.
 */
export default function SearchBox<T extends { name: string }>({
  id,
  label,
  placeholder,
  hint,
  query,
  onQueryChange,
  suggestions,
  detailOf,
  onPick,
  enterPicksFirst = false,
  reduceMotion,
}: Props<T>) {
  const [active, setActive] = useState(-1);
  const current = suggestions[active];

  const change = (next: string) => {
    onQueryChange(next);
    setActive(-1);
  };
  const pick = (item: T) => {
    onPick(item);
    setActive(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const count = suggestions.length;
    const chosen = current ?? (enterPicksFirst ? suggestions[0] : undefined);
    if (e.key === "ArrowDown" && count) {
      e.preventDefault();
      setActive((i) => (i + 1) % count);
    } else if (e.key === "ArrowUp" && count) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? count - 1 : i - 1));
    } else if (e.key === "Enter" && chosen) {
      e.preventDefault();
      pick(chosen);
    } else if (e.key === "Escape") {
      change("");
    }
  };

  return (
    <div className="relative z-40">
      <label htmlFor={id} className="mb-2 block text-base font-semibold text-gray-200">
        {label}
      </label>
      <div className="theme-day relative">
        <HiSearch aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <input
          id={id}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={suggestions.length > 0}
          aria-controls={`${id}-suggestions`}
          aria-describedby={`${id}-hint`}
          aria-activedescendant={current ? `${id}-suggestion-${active}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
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
            id={`${id}-suggestions`}
            role="listbox"
            aria-label="Search suggestions"
            className="absolute z-50 mt-2 w-full overflow-hidden rounded-2xl border border-gray-600 bg-[#fffdf9] shadow-[0_24px_48px_-20px_rgba(30,33,64,0.5)]"
          >
            {suggestions.map((item, i) => (
              <motion.li
                key={`${item.name}-${i}`}
                id={`${id}-suggestion-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(item)}
                initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.12, delay: i * 0.03 }}
                className={`cursor-pointer px-4 py-3 transition-colors hover:bg-gray-900 ${i === active ? "bg-gray-800" : ""}`}
              >
                <span className="block font-semibold text-white">{item.name}</span>
                <span className="mt-0.5 block text-sm text-gray-400">{detailOf(item)}</span>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
      <p id={`${id}-hint`} className="mt-2 text-sm text-gray-400">
        {hint}
      </p>
    </div>
  );
}
