"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HiArrowRight, HiLockClosed } from "react-icons/hi";
import { useA11y } from "@/components/a11y/A11yProvider";
import { CATEGORIES, CATEGORY_STYLE, ORGS, kindLabel, type Category, type Org } from "@/lib/communityData";

/**
 * Home page: "Browse what's already here".
 *
 * One choice, shown twice: the 3D mini Charlotte for looking around, and a plain list of the same
 * organizations for reading, keyboards and screen readers. Picking something in one updates the
 * other, because both read the same `category` and `selected` state.
 *
 * `request` is a listing picked in the hero's search box. It is wrapped in an object so that
 * picking the same listing twice still counts as a new request.
 */

// WebGL only runs in the browser; keep three.js out of the server bundle
const MiniCharlotte = dynamic(() => import("@/components/three/mini-charlotte/MiniCharlotte"), { ssr: false });

const slug = (c: string) => c.toLowerCase().replace(/[^a-z]+/g, "-");
const orgsIn = (c: Category) => ORGS.filter((o) => o.category === c);

export default function CityExplorer({ request }: { request: { org: Org } | null }) {
  const { prefs } = useA11y();
  const [category, setCategory] = useState<Category>("STEM");
  const [selected, setSelected] = useState<Org | null>(null);
  const [near, setNear] = useState(false);
  const cityRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const list = orgsIn(category);

  // build the city only when the visitor gets close to it
  useEffect(() => {
    const el = cityRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNear(true);
        io.disconnect();
      },
      { rootMargin: "700px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const pickCategory = useCallback((next: Category) => {
    setCategory(next);
    setSelected(null);
  }, []);
  const pickOrg = useCallback((org: Org) => {
    setCategory(org.category);
    setSelected(org);
  }, []);

  // picked in the hero: build the city, light up the building and take the visitor to it
  useEffect(() => {
    if (!request) return;
    setNear(true);
    pickOrg(request.org);
    cityRef.current?.scrollIntoView({ block: "start", behavior: prefs.reduceMotion ? "auto" : "smooth" });
    cardRef.current?.focus({ preventScroll: true });
    // only a new request should move the page, not a changed setting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  /** From the list: also bring the city into view if it has scrolled away. */
  const pickFromList = (org: Org) => {
    pickOrg(org);
    const box = cityRef.current?.getBoundingClientRect();
    if (box && box.bottom < window.innerHeight * 0.45) {
      cityRef.current?.scrollIntoView({ block: "start", behavior: prefs.reduceMotion ? "auto" : "smooth" });
    }
  };

  // WAI-ARIA tabs pattern: arrow keys move between categories, Home/End jump to the ends
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const last = CATEGORIES.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (next < 0) return;
    e.preventDefault();
    pickCategory(CATEGORIES[next]);
    tabRefs.current[next]?.focus();
  };

  return (
    <div>
      <div className="flex flex-wrap justify-center gap-2" role="tablist" aria-label="Listing categories">
        {CATEGORIES.map((c, i) => (
          <button
            key={c}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${slug(c)}`}
            aria-selected={c === category}
            aria-controls="explore-panel"
            tabIndex={c === category ? 0 : -1}
            onKeyDown={(e) => onTabKey(e, i)}
            onClick={() => pickCategory(c)}
            style={c === category ? { backgroundColor: CATEGORY_STYLE[c].hex } : undefined}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors md:text-base ${
              c === category ? "text-black" : "bg-[#fffdf9] text-gray-300 shadow-[0_2px_8px_-3px_rgba(30,33,64,0.3)] hover:text-white"
            }`}
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: c === category ? "currentColor" : CATEGORY_STYLE[c].building }}
            />
            {c}
          </button>
        ))}
      </div>

      <div ref={cityRef} className="relative scroll-mt-28">
        {/* full-bleed on phones and tablets so the city meets the edges of the screen */}
        <div className="-mx-4 h-[400px] sm:h-[520px] md:-mx-12 lg:mx-0 lg:h-[640px]">
          {near && (
            <MiniCharlotte
              key={prefs.reduceMotion ? "still" : "live"}
              category={category}
              selected={selected?.name ?? null}
              onPickOrg={pickOrg}
              onPickCategory={pickCategory}
              className="h-full w-full"
            />
          )}
        </div>

        <div
          ref={cardRef}
          tabIndex={-1}
          role="status"
          className="mx-auto max-w-md rounded-2xl bg-[#fffdf9] p-5 text-center shadow-[0_18px_40px_-22px_rgba(30,33,64,0.55)] lg:absolute lg:bottom-8 lg:left-0 lg:w-80 lg:text-left"
        >
          <p className="text-sm font-semibold" style={{ color: CATEGORY_STYLE[category].hex }}>
            {!selected ? `${list.length} in ${category}` : selected.kind === "class" ? "Class" : `${kindLabel(selected)} · ${category}`}
          </p>
          <p className="mt-1 text-xl font-extrabold leading-snug text-white" style={{ fontFamily: "Nunito, sans-serif" }}>
            {selected ? selected.name : "Every building is a real listing"}
          </p>
          <p className="mt-2 text-base leading-relaxed text-gray-300">
            {selected ? selected.blurb : "Tap a building to see who is inside, or drag to spin the city."}
          </p>
        </div>
      </div>

      <div id="explore-panel" role="tabpanel" aria-labelledby={`tab-${slug(category)}`} className="mt-8">
        <ul className="grid gap-1 rounded-3xl bg-[#fffdf9] p-3 shadow-[0_18px_40px_-26px_rgba(30,33,64,0.5)] sm:grid-cols-2 lg:grid-cols-3">
          {list.map((org) => {
            const on = selected?.name === org.name;
            return (
              <li key={org.name}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => pickFromList(org)}
                  className={`flex h-full w-full flex-col items-start rounded-2xl p-4 text-left transition-colors ${on ? "bg-gray-800" : "hover:bg-gray-900"}`}
                >
                  <span className="text-base font-bold leading-snug text-white">{org.name}</span>
                  <span className="mt-0.5 text-sm font-semibold" style={{ color: CATEGORY_STYLE[category].hex }}>
                    {kindLabel(org)}
                  </span>
                  <span className="mt-1.5 text-sm leading-relaxed text-gray-300">{org.blurb}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-10 flex flex-col items-center justify-center gap-3 text-center sm:flex-row">
        <HiLockClosed aria-hidden="true" className="h-4 w-4 text-gray-400" />
        <p className="text-gray-400">Meeting times, locations and the full map are available once you&apos;re signed in.</p>
        <Link href="/get-started" className="inline-flex items-center gap-1.5 font-semibold text-white underline-offset-4 hover:underline">
          Create a free account
          <HiArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
