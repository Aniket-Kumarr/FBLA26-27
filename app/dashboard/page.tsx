"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";
import { HiChatAlt2, HiInformationCircle, HiMap } from "react-icons/hi";
import { useA11y } from "@/components/a11y/A11yProvider";
import BackToTop from "@/components/dashboard/BackToTop";
import ClubCard from "@/components/dashboard/ClubCard";
import DashboardGuide from "@/components/dashboard/DashboardGuide";
import EmptyState from "@/components/dashboard/EmptyState";
import ListingFilters, { type Filter } from "@/components/dashboard/ListingFilters";
import SearchBox from "@/components/SearchBox";
import ReviewDialog from "@/components/dashboard/ReviewDialog";
import RouteDivider from "@/components/dashboard/RouteDivider";
import SavedSkyline from "@/components/dashboard/SavedSkyline";
import SkeletonCard from "@/components/dashboard/SkeletonCard";
import ChatbotButton from "@/components/ChatbotButton";
import DashboardNavbar from "@/components/DashboardNavbar";
import PageBackdrop from "@/components/fx/PageBackdrop";
import ScrollProgress from "@/components/fx/ScrollProgress";
import SiteFooter from "@/components/SiteFooter";
import { DASHBOARD_SECTIONS } from "@/lib/communityData";
import { known, listingKey, type Listing } from "@/lib/listings";
import { matchScore } from "@/lib/search";
import { useDirectory } from "@/lib/useDirectory";
import { useReviews } from "@/lib/useReviews";
import { useSavedListings } from "@/lib/useSavedListings";

// the 3D GPS that holds the map (same component as the home page) and the category chart sit
// lower on the page, so their code is downloaded separately
const Gps = dynamic(() => import("@/components/objects/Gps"), { ssr: false });
const CategoryRings = dynamic(() => import("@/components/dashboard/CategoryRings"), { ssr: false });

/** Cards shown at first, and how many more each press of "Show more" adds (fits 2 or 3 columns). */
const FIRST = 6;
const MORE = 12;

const HEADING = "text-3xl font-extrabold tracking-tight text-white md:text-4xl";
const NUNITO = { fontFamily: "Nunito, sans-serif" };

const hasPosition = (l: Listing): l is Listing & { lat: number; lng: number } => l.lat !== undefined && l.lng !== undefined;
const plural = (n: number) => `${n} listing${n === 1 ? "" : "s"}`;

/**
 * The member dashboard. In order of how often people need it: search and filters, the listings
 * themselves, then the map and a chart of the categories.
 */
export default function DashboardPage() {
    const { prefs } = useA11y();
    const { data: session } = useSession();
    const { listings, status, retry } = useDirectory();
    const { saved, toggle } = useSavedListings();
    const { add: addReview, reviewsOf } = useReviews();

    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");
    const [pickedId, setPickedId] = useState<string | null>(null); // one listing, chosen by name
    const [mapTargetId, setMapTargetId] = useState<string | null>(null);
    const [limit, setLimit] = useState(FIRST);
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [showGuide, setShowGuide] = useState(false);
    const [reviewing, setReviewing] = useState<Listing | null>(null);
    const [justPosted, setJustPosted] = useState<string | null>(null);
    const [message, setMessage] = useState(""); // read out by screen readers after saving

    const resultsRef = useRef<HTMLHeadingElement>(null);
    const gridRef = useRef<HTMLUListElement>(null);
    const mapRef = useRef<HTMLHeadingElement>(null);
    const focusCard = useRef<number | null>(null); // card to move to once it has rendered

    const firstName = session?.user?.name?.trim().split(/\s+/)[0];
    const savedKeys = useMemo(() => new Set(saved), [saved]);
    const isSaved = (l: Listing) => savedKeys.has(listingKey(l.name));

    // one forgiving search (see lib/search.ts): any field, any word order, small typos allowed,
    // names ranked first
    const matches = useMemo(
        () =>
            listings
                .map((listing) => ({
                    listing,
                    score: matchScore(query, [
                        { text: listing.name, weight: 3 },
                        { text: listing.category, weight: 2 },
                        { text: listing.location },
                        { text: listing.meetingTime },
                        { text: listing.description },
                    ]),
                }))
                .filter(({ score }) => score > 0)
                .sort((a, b) => b.score - a.score)
                .map(({ listing }) => listing),
        [listings, query],
    );

    const counts = {
        all: matches.length,
        saved: matches.filter(isSaved).length,
        ...Object.fromEntries(DASHBOARD_SECTIONS.map((s) => [s, matches.filter((l) => l.category === s).length])),
    } as Record<Filter, number>;

    const results = pickedId
        ? listings.filter((l) => l.id === pickedId)
        : matches.filter((l) => filter === "all" || (filter === "saved" ? isSaved(l) : l.category === filter));
    const shown = results.slice(0, limit);

    // newest first, so the building just added is always in view
    const skyline = [...saved].reverse().flatMap((key) => listings.find((l) => listingKey(l.name) === key) ?? []);
    const pins = useMemo(() => listings.filter(hasPosition), [listings]);

    // the home page hands over what the visitor typed as /dashboard?q=...
    useEffect(() => {
        const handedOver = new URLSearchParams(window.location.search).get("q");
        if (handedOver) setQuery(handedOver);
    }, []);

    useEffect(() => {
        if (focusCard.current === null) return;
        gridRef.current?.querySelector<HTMLElement>(`[data-card="${focusCard.current}"]`)?.focus();
        focusCard.current = null;
    }, [limit, pickedId, status]);

    const goTo = (ref: React.RefObject<HTMLElement>) => {
        ref.current?.scrollIntoView({ behavior: prefs.reduceMotion ? "auto" : "smooth", block: "start" });
        ref.current?.focus({ preventScroll: true });
    };

    const search = (next: string) => {
        setQuery(next);
        setPickedId(null);
        setLimit(FIRST);
    };

    const changeFilter = (next: Filter) => {
        // a listing picked by name is only one card, so choosing a filter starts a fresh list
        if (pickedId) search("");
        setFilter(next);
        setLimit(FIRST);
    };

    const showEverything = () => {
        search("");
        setFilter("all");
    };

    /** Shows one listing on its own, and sets it as the GPS destination. */
    const open = (listing: Listing) => {
        setQuery(listing.name);
        setPickedId(listing.id);
        setMapTargetId(listing.id);
        setFilter("all");
    };

    const toggleSaved = (listing: Listing) => {
        const nowSaved = toggle(listing.name);
        setMessage(nowSaved ? `${listing.name} saved. Its building is in your skyline.` : `${listing.name} removed from your saved listings.`);
        // the card is about to leave the Saved list, so give keyboard users somewhere to land
        if (!nowSaved && filter === "saved") resultsRef.current?.focus({ preventScroll: true });
    };

    const toggleExpanded = (id: string) =>
        setExpanded((prev) => {
            const next = new Set(prev);
            if (!next.delete(id)) next.add(id);
            return next;
        });

    const title = pickedId
        ? "Showing one listing"
        : query.trim()
            ? `Results for “${query.trim()}”`
            : filter === "all"
                ? "All listings"
                : filter === "saved"
                    ? "Saved listings"
                    : filter;

    return (
        <div className="relative min-h-screen overflow-x-clip bg-black">
            <ScrollProgress />
            <PageBackdrop />
            <DashboardNavbar />
            <ChatbotButton />
            <BackToTop reduceMotion={prefs.reduceMotion} />

            <main id="main" tabIndex={-1} className="relative z-10 px-4 pb-24 pt-36 outline-none md:px-12">
                <div className="mx-auto max-w-7xl">
                    {/* ============ search, filters and the visitor's skyline ============ */}
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
                        <div className="flex flex-col">
                            <div className="mb-5 flex items-center gap-2 sm:mb-7">
                                <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white [overflow-wrap:anywhere] sm:text-5xl lg:text-6xl" style={NUNITO}>
                                    {firstName ? `Welcome, ${firstName}` : "Your dashboard"}
                                </h1>
                                <button
                                    type="button"
                                    onClick={() => setShowGuide(true)}
                                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-400 transition-colors hover:bg-gray-900 hover:text-white"
                                    aria-label="How to use the dashboard"
                                    aria-haspopup="dialog"
                                >
                                    <HiInformationCircle aria-hidden="true" className="h-7 w-7" />
                                </button>
                            </div>
                            <SearchBox
                                id="listing-search"
                                label="What are you looking for?"
                                placeholder="Try tutoring or volunteering"
                                hint="Search by name, topic or neighborhood. Small typos are fine."
                                query={query}
                                onQueryChange={search}
                                suggestions={query.trim() && !pickedId ? matches.slice(0, 5) : []}
                                detailOf={(l) => [known(l.location), known(l.meetingTime)].filter(Boolean).join(" · ") || l.category}
                                onPick={open}
                                reduceMotion={prefs.reduceMotion}
                            />
                        </div>
                        {/* on phones it only takes up room once something is saved */}
                        <div className={skyline.length === 0 ? "hidden lg:grid" : "grid"}>
                            <SavedSkyline
                                listings={skyline}
                                onOpen={(listing) => {
                                    focusCard.current = 0;
                                    open(listing);
                                }}
                                onShowAll={() => {
                                    showEverything();
                                    setFilter("saved");
                                    goTo(resultsRef);
                                }}
                                reduceMotion={prefs.reduceMotion}
                            />
                        </div>
                    </div>

                    <div className="mt-5">
                        <ListingFilters filter={filter} onChange={changeFilter} counts={status === "loading" ? null : counts} />
                    </div>

                    {/* ============ the listings ============ */}
                    <section aria-labelledby="results-title" className="mt-6">
                        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                            <div className="flex flex-wrap items-baseline gap-x-3">
                                <h2 id="results-title" ref={resultsRef} tabIndex={-1} className={`${HEADING} scroll-mt-32 outline-none [overflow-wrap:anywhere]`} style={NUNITO}>
                                    {title}
                                </h2>
                                <p role="status" className="text-gray-400">
                                    {status === "loading" ? "Loading listings…" : plural(results.length)}
                                </p>
                                {(pickedId || query.trim()) && (
                                    <button type="button" onClick={showEverything} className="inline-flex min-h-[44px] items-center font-semibold text-teal-300 underline-offset-4 hover:underline">
                                        Show all listings
                                    </button>
                                )}
                            </div>
                            {/* phones already have the chat button in the corner */}
                            <div className="flex gap-2">
                                <button type="button" onClick={() => goTo(mapRef)} className="btn-glass min-h-[44px] px-4 text-sm">
                                    <HiMap aria-hidden="true" className="h-5 w-5" />
                                    Go to the map
                                </button>
                                <button type="button" onClick={() => document.getElementById("clt-chatbot-trigger")?.click()} className="btn-glass hidden min-h-[44px] px-4 text-sm sm:inline-flex">
                                    <HiChatAlt2 aria-hidden="true" className="h-5 w-5" />
                                    Ask the assistant
                                </button>
                            </div>
                        </div>

                        {status === "written" && (
                            <div role="status" className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl bg-gray-900 px-5 py-3 text-gray-200">
                                <p>Live details aren&apos;t loading right now. This is our saved copy of all {listings.length} listings, without places, times or map pins.</p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        // this button goes away while loading, so move focus somewhere that stays
                                        resultsRef.current?.focus({ preventScroll: true });
                                        retry();
                                    }}
                                    className="inline-flex min-h-[44px] items-center font-semibold text-teal-300 underline-offset-4 hover:underline"
                                >
                                    Try again
                                </button>
                            </div>
                        )}

                        <div className="mt-6">
                            {status === "loading" ? (
                                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                                    {Array.from({ length: FIRST }, (_, i) => (
                                        <SkeletonCard key={i} />
                                    ))}
                                </div>
                            ) : results.length > 0 ? (
                                <ul ref={gridRef} className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                                    {shown.map((listing, index) => (
                                        <li key={listing.id} className="min-w-0">
                                            <ClubCard
                                                listing={listing}
                                                saved={isSaved(listing)}
                                                onToggleSaved={() => toggleSaved(listing)}
                                                onShowOnMap={
                                                    known(listing.location) && hasPosition(listing)
                                                        ? () => {
                                                            setMapTargetId(listing.id);
                                                            goTo(mapRef);
                                                        }
                                                        : undefined
                                                }
                                                hasDetails={status === "live"}
                                                reviews={reviewsOf(listing)}
                                                onOpenReview={() => setReviewing(listing)}
                                                expanded={expanded.has(listing.id)}
                                                onToggleDescription={() => toggleExpanded(listing.id)}
                                                index={index}
                                                highContrast={prefs.highContrast}
                                                highlightReview={justPosted}
                                                reduceMotion={prefs.reduceMotion}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            ) : filter === "saved" && !query.trim() ? (
                                <EmptyState
                                    kind="saved"
                                    title="Nothing saved yet"
                                    body="Press Save on a listing to keep it here and light up its building."
                                    action={
                                        <button type="button" onClick={showEverything} className="btn-primary min-h-[44px] px-6">
                                            Browse all listings
                                        </button>
                                    }
                                    reduceMotion={prefs.reduceMotion}
                                />
                            ) : matches.length > 0 ? (
                                <EmptyState
                                    kind="search"
                                    title={`No match in ${filter === "saved" ? "your saved listings" : filter}`}
                                    body={`We found ${plural(matches.length)} for “${query.trim()}” in other categories.`}
                                    action={
                                        <button type="button" onClick={() => changeFilter("all")} className="btn-primary min-h-[44px] px-6">
                                            Search everything
                                        </button>
                                    }
                                    reduceMotion={prefs.reduceMotion}
                                />
                            ) : (
                                <EmptyState
                                    kind="search"
                                    title="No route found"
                                    body="Try a shorter word, a category such as “STEM”, or a neighborhood name."
                                    action={
                                        <button type="button" onClick={showEverything} className="btn-primary min-h-[44px] px-6">
                                            Show all listings
                                        </button>
                                    }
                                    reduceMotion={prefs.reduceMotion}
                                />
                            )}
                        </div>

                        {results.length > shown.length && (
                            <div className="mt-8 text-center">
                                <button
                                    type="button"
                                    onClick={() => {
                                        focusCard.current = shown.length;
                                        setLimit((n) => n + MORE);
                                    }}
                                    className="btn-primary min-h-[48px] px-7 text-base"
                                >
                                    Show more listings ({results.length - shown.length} left)
                                </button>
                            </div>
                        )}
                        <p role="status" className="sr-only">
                            {message}
                        </p>
                    </section>

                    <div className="mt-16">
                        <RouteDivider reduceMotion={prefs.reduceMotion} />
                    </div>

                    {/* ============ the map ============ */}
                    <section aria-labelledby="map-title" className="pt-14">
                        <h2 id="map-title" ref={mapRef} tabIndex={-1} className={`${HEADING} scroll-mt-32 outline-none`} style={NUNITO}>
                            Find them on the map
                        </h2>
                        <p className="mt-2 text-gray-300">Press the GPS screen to pull out the map. Every pin is also in the list above.</p>
                        <div className="theme-night mt-6 rounded-3xl bg-black px-4 py-6">
                            <Gps
                                listings={pins}
                                status={status === "loading" ? "loading" : status === "live" ? "ready" : "error"}
                                selectedId={mapTargetId}
                                member
                            />
                        </div>
                    </section>

                    <div className="mt-16">
                        <RouteDivider reduceMotion={prefs.reduceMotion} />
                    </div>

                    {/* ============ the categories, as a chart ============ */}
                    <section aria-labelledby="categories-title" className="pt-14">
                        <h2 id="categories-title" className={HEADING} style={NUNITO}>
                            What&apos;s on the hub
                        </h2>
                        <p className="mt-2 text-gray-300">Press a category to see its listings.</p>
                        <div className="mt-6 min-h-[18rem] rounded-3xl bg-[#fffdf9] p-6 shadow-[0_18px_40px_-26px_rgba(30,33,64,0.5)] md:p-10">
                            {status !== "loading" && (
                                <CategoryRings
                                    listings={listings}
                                    activeSection={filter === "all" || filter === "saved" ? null : filter}
                                    onSelectSection={(section) => {
                                        showEverything();
                                        setFilter(section ?? "all");
                                        goTo(resultsRef);
                                    }}
                                    reduceMotion={prefs.reduceMotion}
                                />
                            )}
                        </div>
                    </section>
                </div>
            </main>

            <SiteFooter signedIn />

            <DashboardGuide open={showGuide} onClose={() => setShowGuide(false)} />
            {reviewing && (
                <ReviewDialog
                    key={reviewing.id}
                    listing={reviewing}
                    onSubmit={(rating, comment) => setJustPosted(addReview(reviewing, rating, comment).createdAt)}
                    onClose={() => setReviewing(null)}
                    reduceMotion={prefs.reduceMotion}
                />
            )}
        </div>
    );
}
