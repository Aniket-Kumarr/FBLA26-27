"use client";

import { HiBookmark } from "react-icons/hi";
import { DASHBOARD_SECTIONS, SECTION_STYLE, type DashboardSection } from "@/lib/communityData";

export type Filter = "all" | "saved" | DashboardSection;

type Props = {
  filter: Filter;
  onChange: (filter: Filter) => void;
  /** How many listings each filter would show for the current search. Null while loading. */
  counts: Record<Filter, number> | null;
};

/**
 * One row of filters: everything, the visitor's saved listings, then each category.
 * On phones the row scrolls sideways so the listings stay near the top of the screen.
 */
export default function ListingFilters({ filter, onChange, counts }: Props) {
  const options: Filter[] = ["all", "saved", ...DASHBOARD_SECTIONS];

  return (
    <div
      role="group"
      aria-label="Filter listings"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
    >
      {options.map((option) => {
        const on = option === filter;
        const section = option === "all" || option === "saved" ? null : SECTION_STYLE[option];
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(option)}
            style={on ? { backgroundColor: section?.hex ?? "#1e2140" } : undefined}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
              on ? "text-black" : "bg-[#fffdf9] text-gray-300 shadow-[0_2px_8px_-3px_rgba(30,33,64,0.3)] hover:text-white"
            }`}
          >
            {option === "saved" && <HiBookmark aria-hidden="true" className="h-4 w-4" />}
            {section && <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: on ? "currentColor" : section.building }} />}
            {option === "all" ? "All" : option === "saved" ? "Saved" : option}
            {counts && <span className={on ? "" : "text-gray-400"}>{counts[option]}</span>}
          </button>
        );
      })}
    </div>
  );
}
