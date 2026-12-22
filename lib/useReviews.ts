"use client";

import { useCallback, useEffect, useState } from "react";
import { listingKey, type Listing } from "@/lib/listings";

const STORAGE_KEY = "clubReviews";

export type Review = {
  /** Database id of the listing. */
  clubId: string;
  /** Key made from the listing's name, so a review still matches if the id changes. */
  key?: string;
  rating: number;
  comment: string;
  createdAt: string;
};

/** Reviews this visitor has written. They are kept in this browser and are not shared yet. */
export function useReviews() {
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(stored)) setReviews(stored as Review[]);
    } catch {
      /* storage blocked or unreadable: start with no reviews */
    }
  }, []);

  /** Adds a review and returns it. */
  const add = useCallback(
    (listing: Listing, rating: number, comment: string) => {
      const review: Review = { clubId: listing.id, key: listingKey(listing.name), rating, comment: comment.trim(), createdAt: new Date().toISOString() };
      const next = [...reviews, review];
      setReviews(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage blocked: the review stays until the page is closed */
      }
      return review;
    },
    [reviews],
  );

  /** This visitor's reviews of one listing, newest first. */
  const reviewsOf = (listing: Listing) =>
    reviews
      .filter((r) => r.clubId === listing.id || r.key === listingKey(listing.name))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return { add, reviewsOf };
}
