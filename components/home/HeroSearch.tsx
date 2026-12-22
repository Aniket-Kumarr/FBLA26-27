"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { HiArrowRight } from "react-icons/hi";
import SearchBox from "@/components/SearchBox";
import { useA11y } from "@/components/a11y/A11yProvider";
import { LISTING_COUNT, ORGS, kindLabel, type Org } from "@/lib/communityData";
import { matchScore } from "@/lib/search";

/**
 * The hero's search box. It looks through the listings that have a building in the mini
 * Charlotte, and picking one takes the visitor down to that building. Anything that isn't in
 * the city is handed to the full directory, with the search already filled in.
 */
export default function HeroSearch({ onPick }: { onPick: (org: Org) => void }) {
  const { prefs } = useA11y();
  const [query, setQuery] = useState("");
  const typed = query.trim();

  const matches = useMemo(
    () =>
      typed
        ? ORGS.map((org) => ({
            org,
            score: matchScore(typed, [{ text: org.name, weight: 3 }, { text: org.category, weight: 2 }, { text: kindLabel(org) }, { text: org.blurb }]),
          }))
            .filter(({ score }) => score > 0)
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .map(({ org }) => org)
        : [],
    [typed]
  );

  return (
    <div>
      <SearchBox
        id="hero-search"
        label="What are you looking for?"
        placeholder="Try tutoring or volunteering"
        hint="Pick a result to see its building in our mini Charlotte."
        query={query}
        onQueryChange={setQuery}
        suggestions={matches}
        detailOf={(org) => `${kindLabel(org)} · ${org.category}`}
        onPick={(org) => {
          setQuery("");
          onPick(org);
        }}
        enterPicksFirst
        reduceMotion={prefs.reduceMotion}
      />
      <div role="status">
        {typed && matches.length === 0 && (
          <p className="mt-2 text-base text-gray-200">
            Nothing in the mini city matches that.{" "}
            <Link href={`/dashboard?q=${encodeURIComponent(typed)}`} className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-teal-300 underline-offset-4 hover:underline">
              Search all {LISTING_COUNT} listings
              <HiArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
