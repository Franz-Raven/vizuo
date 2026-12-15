"use client";

import { useCallback } from "react";
import useSWR, { type KeyedMutator } from "swr";
import { getMoodboards } from "@/lib/api/moodboard";
import { getSavedImages } from "@/lib/api/save-image";
import type { Moodboard } from "@/types/moodboard";
import type { SavedImage } from "@/types/save-image";

// Shared, cached data. Pages that use these hooks show the cached list right away when
// you navigate back to them, then refresh it in the background.

export const SWR_KEYS = {
  moodboards: "/moodboards",
  savedImages: "/saved-images",
} as const;

const swrOptions = {
  // Tab focus would refetch every list constantly; navigation already refreshes on mount
  revalidateOnFocus: false,
  // Two components mounting together share one request
  dedupingInterval: 5000,
};

type Updater<T> = T | ((prev: T) => T);

/**
 * Lets pages keep their `setThing(prev => ...)` style while writing to the shared cache.
 * Local edits don't trigger a refetch; the server response the page already has is the truth.
 */
function useCacheSetter<T>(mutate: KeyedMutator<T>, empty: T) {
  return useCallback(
    (update: Updater<T>) => {
      void mutate(
        (prev) =>
          typeof update === "function"
            ? (update as (p: T) => T)(prev ?? empty)
            : update,
        { revalidate: false }
      );
    },
    // `empty` is a module constant, so mutate is the only real dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mutate]
  );
}

const NO_MOODBOARDS: Moodboard[] = [];
const NO_SAVED_IMAGES: SavedImage[] = [];

export function useMoodboards() {
  const { data, error, isLoading, mutate } = useSWR<Moodboard[]>(
    SWR_KEYS.moodboards,
    getMoodboards,
    swrOptions
  );
  const setMoodboards = useCacheSetter(mutate, NO_MOODBOARDS);
  return { moodboards: data ?? NO_MOODBOARDS, error, isLoading, setMoodboards, refresh: mutate };
}

export function useSavedImages() {
  const { data, error, isLoading, mutate } = useSWR<SavedImage[]>(
    SWR_KEYS.savedImages,
    getSavedImages,
    swrOptions
  );
  const setSavedImages = useCacheSetter(mutate, NO_SAVED_IMAGES);
  return { savedImages: data ?? NO_SAVED_IMAGES, error, isLoading, setSavedImages, refresh: mutate };
}
