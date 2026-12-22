"use client";

import type { Review } from "@/types";

const REVIEWS_STORAGE_KEY = "jadexpress_product_reviews_v1";

// Reviews are stored per device until the storefront has a shared review
// backend. We deliberately do NOT invent "seed" reviews or star ratings for
// products — an empty shelf should read as "no reviews yet", not a fake 5.0.

function getStoredUserReviews(): Record<string, Review[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(REVIEWS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function saveStoredUserReviews(data: Record<string, Review[]>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

/** Get reviews submitted on this device for a product. */
export function getProductReviews(productId: string): Review[] {
  const userReviewsMap = getStoredUserReviews();
  return userReviewsMap[productId] || [];
}

/**
 * Composite rating and review count from real data only: backend rating when
 * present, plus any reviews submitted locally.
 */
export function getProductRatingSummary(
  productId: string,
  initialRating = 0,
  initialCount = 0,
): { rating: number; reviewCount: number } {
  const localReviews = getProductReviews(productId);
  if (localReviews.length === 0) {
    return { rating: initialRating, reviewCount: initialCount };
  }
  const localSum = localReviews.reduce((acc, r) => acc + r.rating, 0);
  const totalCount = initialCount + localReviews.length;
  const avg = (initialRating * initialCount + localSum) / totalCount;
  return {
    rating: Math.round(avg * 10) / 10,
    reviewCount: totalCount,
  };
}

/** Add and persist a new customer review on this device. */
export function addProductReview(
  productId: string,
  review: { author: string; rating: number; comment: string },
): Review {
  const userReviewsMap = getStoredUserReviews();
  const existing = userReviewsMap[productId] || [];

  const newReview: Review = {
    id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId,
    author: review.author || "Shopper",
    rating: Math.min(5, Math.max(1, review.rating)),
    comment: review.comment.trim(),
    createdAt: new Date().toISOString(),
  };

  userReviewsMap[productId] = [newReview, ...existing];
  saveStoredUserReviews(userReviewsMap);

  return newReview;
}
