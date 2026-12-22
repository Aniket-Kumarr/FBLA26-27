"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { HiBookmark, HiClock, HiExternalLink, HiLocationMarker, HiOutlineBookmark, HiStar } from "react-icons/hi";
import TiltCard from "@/components/fx/TiltCard";
import { SECTION_STYLE } from "@/lib/communityData";
import { known, websiteIn, type Listing } from "@/lib/listings";
import type { Review } from "@/lib/useReviews";
import ListingBuilding from "./ListingBuilding";
import { sectionIcon } from "./sectionIcon";

type Props = {
  listing: Listing;
  saved: boolean;
  onToggleSaved: () => void;
  /** Left out when the listing has no known place, so nobody is sent to a made-up spot. */
  onShowOnMap?: () => void;
  /** False while the written directory is showing: it has no places or times to be missing. */
  hasDetails: boolean;
  reviews: Review[];
  onOpenReview: () => void;
  expanded: boolean;
  onToggleDescription: () => void;
  index: number;
  highContrast: boolean;
  /** createdAt of a review that was just posted, so it can flash once on this card. */
  highlightReview?: string | null;
  reduceMotion?: boolean;
};

const ACTION =
  "inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-gray-300 transition-colors hover:bg-gray-900 hover:text-white";

/**
 * One listing: its building, what it does, where and when it meets, and what you can do next
 * (save it, find out how to join, open its website, see it on the map or review it).
 */
export default function ClubCard({
  listing,
  saved,
  onToggleSaved,
  onShowOnMap,
  hasDetails,
  reviews,
  onOpenReview,
  expanded,
  onToggleDescription,
  index,
  highContrast,
  highlightReview,
  reduceMotion,
}: Props) {
  const { name, description, category } = listing;
  const style = SECTION_STYLE[category];
  const Icon = sectionIcon(category);
  const place = known(listing.location);
  const time = known(listing.meetingTime);
  const website = websiteIn(description);
  const titleId = `listing-${listing.id}`;

  return (
    <motion.div
      className="h-full"
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: (index % 9) * 0.04 }}
    >
      <TiltCard max={3} raise={0} className="h-full">
        <article
          aria-labelledby={titleId}
          data-card={index}
          tabIndex={-1}
          className="flex h-full flex-col bg-[#fffdf9] p-5 pb-3 focus-visible:-outline-offset-2"
        >
          <div className="flex items-start gap-3">
            <ListingBuilding name={name} section={category} lit={saved} className="-ml-1 h-[92px] w-auto shrink-0" />
            <div className="min-w-0 flex-1 pt-1">
              <h3 id={titleId} className="text-lg font-extrabold leading-snug text-white [overflow-wrap:anywhere]" style={{ fontFamily: "Nunito, sans-serif" }}>
                {name}
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold" style={{ color: highContrast ? "rgb(var(--c-white))" : style.hex }}>
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                {category}
              </p>
            </div>
          </div>

          <div className="mt-3">
            <p className={`text-[15px] leading-relaxed text-gray-300 [overflow-wrap:anywhere] ${expanded ? "" : "line-clamp-3"}`}>{description}</p>
            {description.length > 130 && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={`${expanded ? "Show less" : "Show more"} about ${name}`}
                onClick={onToggleDescription}
                className="-ml-2 inline-flex min-h-[44px] items-center rounded-lg px-2 text-sm font-semibold text-gray-400 transition-colors hover:text-white"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            )}
          </div>

          {place || time ? (
            <dl className="mt-2 space-y-1.5 text-sm text-gray-300">
              {place && (
                <div className="flex gap-2">
                  <dt>
                    <HiLocationMarker aria-hidden="true" className="mt-0.5 h-4 w-4 text-gray-400" />
                    <span className="sr-only">Where</span>
                  </dt>
                  <dd>{place}</dd>
                </div>
              )}
              {time && (
                <div className="flex gap-2">
                  <dt>
                    <HiClock aria-hidden="true" className="mt-0.5 h-4 w-4 text-gray-400" />
                    <span className="sr-only">When</span>
                  </dt>
                  <dd>{time}</dd>
                </div>
              )}
            </dl>
          ) : (
            hasDetails && <p className="mt-2 text-sm text-gray-400">Place and time not listed yet.</p>
          )}

          {reviews.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-gray-700 pt-3">
              <h4 className="text-sm font-semibold text-gray-300">Your reviews</h4>
              {reviews.map((review) => {
                const isNew = !!highlightReview && review.createdAt === highlightReview;
                return (
                  <motion.div
                    key={review.createdAt}
                    className="rounded-lg border border-gray-700 p-3"
                    // a just-posted review pops and glows in the category colour, then settles
                    initial={isNew && !reduceMotion ? { scale: 0.85, boxShadow: `0 0 0 2px ${style.hex}, 0 0 28px ${style.hex}` } : false}
                    animate={{ scale: 1, boxShadow: `0 0 0 0px ${style.hex}00, 0 0 0px ${style.hex}00` }}
                    transition={{ scale: { type: "spring", stiffness: 500, damping: 15 }, boxShadow: { duration: 1.2, delay: 0.3 } }}
                  >
                    <p className="flex items-center gap-1">
                      <span className="sr-only">Rated {review.rating} out of 5 stars.</span>
                      {Array.from({ length: review.rating }, (_, i) => (
                        <HiStar aria-hidden="true" key={i} className="text-sm text-yellow-400" />
                      ))}
                    </p>
                    {review.comment && <p className="mt-1 text-sm text-gray-300 [overflow-wrap:anywhere]">{review.comment}</p>}
                  </motion.div>
                );
              })}
            </div>
          )}

          <div className="-mx-2 mt-auto pt-3">
            <div className="flex flex-wrap items-center gap-y-1 border-t border-gray-700 pt-3">
              <motion.button
                type="button"
                onClick={onToggleSaved}
                whileTap={reduceMotion ? undefined : { scale: 0.88 }}
                transition={{ type: "spring", stiffness: 600, damping: 16 }}
                aria-label={saved ? `Saved. Remove ${name} from your saved listings` : `Save ${name}`}
                className={`mr-1 inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors ${
                  saved ? "bg-teal-300 text-black hover:bg-teal-200" : "bg-gray-900 text-white hover:bg-gray-800"
                }`}
              >
                {saved ? <HiBookmark aria-hidden="true" className="h-5 w-5" /> : <HiOutlineBookmark aria-hidden="true" className="h-5 w-5" />}
                {saved ? "Saved" : "Save"}
              </motion.button>
              <Link href="/dashboard/join-us" aria-label={`How to join ${name}`} className={`${ACTION} text-teal-300 hover:text-teal-200`}>
                How to join
              </Link>
              {website && (
                <a href={website.href} target="_blank" rel="noopener noreferrer" aria-label={`Website for ${name}: ${website.label} (opens in a new tab)`} className={ACTION}>
                  Website
                  <HiExternalLink aria-hidden="true" className="h-4 w-4" />
                </a>
              )}
              {onShowOnMap && (
                <button type="button" onClick={onShowOnMap} aria-label={`Show ${name} on the map`} className={ACTION}>
                  Show on map
                </button>
              )}
              <button type="button" aria-haspopup="dialog" aria-label={`Review ${name}`} onClick={onOpenReview} className={ACTION}>
                Review
              </button>
            </div>
          </div>
        </article>
      </TiltCard>
    </motion.div>
  );
}
