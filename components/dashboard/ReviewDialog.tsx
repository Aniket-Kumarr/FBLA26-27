"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { HiCheck, HiOutlineStar, HiStar, HiX } from "react-icons/hi";
import { SECTION_STYLE } from "@/lib/communityData";
import type { Listing } from "@/lib/listings";
import { useDialog } from "@/lib/useDialog";

const STARS = [1, 2, 3, 4, 5];
const CLOSE_AFTER_MS = 1500;

type Props = {
  listing: Listing;
  onSubmit: (rating: number, comment: string) => void;
  onClose: () => void;
  reduceMotion: boolean;
};

/** Small squares that burst out from the tick, in the listing's category colour. */
function Confetti({ color }: { color: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2;
        const distance = 90 + (i % 4) * 30;
        return (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/3 h-2 w-2 rounded-sm"
            style={{ background: color }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance + 40, opacity: 0, rotate: 180 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        );
      })}
    </div>
  );
}

/** Rate a listing from one to five stars and add a comment. Closes itself after saving. */
export default function ReviewDialog({ listing, onSubmit, onClose, reduceMotion }: Props) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sent, setSent] = useState(false);
  const ref = useDialog<HTMLDivElement>(true, onClose);
  const starRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!sent) return;
    const timer = window.setTimeout(() => close.current(), CLOSE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [sent]);

  // radio group keyboard support: arrows change the rating and move focus with it
  const onStarKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = Math.min(5, Math.max(1, rating + step));
    setRating(next);
    starRefs.current[next - 1]?.focus();
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0b1020]/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl bg-[#fffdf9] p-6 shadow-2xl sm:p-8"
      >
        {sent ? (
          <div className="py-8 text-center" role="status">
            {!reduceMotion && <Confetti color={SECTION_STYLE[listing.category].hex} />}
            <motion.div initial={reduceMotion ? false : { scale: 0.4, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 520, damping: 14 }}>
              <HiCheck aria-hidden="true" className="mx-auto h-16 w-16 text-teal-300" />
            </motion.div>
            <h2 id="review-title" className="mt-3 text-2xl font-extrabold text-white" style={{ fontFamily: "Nunito, sans-serif" }}>
              Review saved
            </h2>
            <p className="mt-2 text-gray-300">Your review of {listing.name} is on its card.</p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!rating) return;
              onSubmit(rating, comment);
              setSent(true);
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="review-title" className="text-2xl font-extrabold leading-tight text-white" style={{ fontFamily: "Nunito, sans-serif" }}>
                Review {listing.name}
              </h2>
              <button
                type="button"
                aria-label="Close review form"
                onClick={onClose}
                className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-300 transition-colors hover:bg-gray-900 hover:text-white"
              >
                <HiX aria-hidden="true" className="h-6 w-6" />
              </button>
            </div>

            <p id="rating-label" className="mt-6 font-semibold text-gray-200">
              Rating <span className="font-normal text-gray-400">(required)</span>
            </p>
            <div className="-ml-2 mt-1 flex gap-1" role="radiogroup" aria-labelledby="rating-label" onKeyDown={onStarKey}>
              {STARS.map((star) => (
                <motion.button
                  key={star}
                  ref={(el) => {
                    starRefs.current[star - 1] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={star === rating}
                  aria-label={`${star} star${star > 1 ? "s" : ""}`}
                  tabIndex={star === (rating || 1) ? 0 : -1}
                  onClick={() => setRating(star)}
                  whileHover={reduceMotion ? undefined : { scale: 1.15 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.9 }}
                  className="rounded-lg p-2 text-3xl"
                >
                  {star <= rating ? <HiStar aria-hidden="true" className="text-yellow-400" /> : <HiOutlineStar aria-hidden="true" className="text-gray-400" />}
                </motion.button>
              ))}
            </div>

            <label htmlFor="review-comment" className="mt-5 block font-semibold text-gray-200">
              Comment
            </label>
            <textarea
              id="review-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="What was it like?"
              rows={4}
              className="mt-2 w-full resize-none rounded-xl border-2 border-gray-600 bg-black px-4 py-3 text-base text-white placeholder-gray-400 transition-colors focus:border-teal-300"
            />
            <p className="mt-2 text-sm text-gray-400">Reviews are kept in this browser, so only you can see them for now.</p>

            <div className="mt-6 flex gap-3">
              <button type="button" onClick={onClose} className="btn-glass min-h-[48px] flex-1 px-5 text-base">
                Cancel
              </button>
              <button type="submit" disabled={rating === 0} className="btn-primary min-h-[48px] flex-1 px-5 text-base disabled:pointer-events-none disabled:opacity-50">
                Save review
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
