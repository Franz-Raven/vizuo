"use client";

import { useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { SendHorizontal } from "lucide-react";
import Header from "@/components/header";
import BackgroundBlobs from "@/components/background-blobs";
import { getHomeAssets, searchHomeAssets } from "@/lib/api/home";
import { likeAsset, unlikeAsset } from "@/lib/api/like";
import { saveImage, unsaveImage } from "@/lib/api/save-image";
import { getMoodboards, assignSavedImagesToMoodboard } from "@/lib/api/moodboard";
import { useMoodboards, useSavedImages } from "@/lib/swr";
import { Asset } from "@/types/asset";
import { ImageResponse } from "@/types/home";
import { SavedImage } from "@/types/save-image";

// Modals are downloaded only the first time they open, keeping the feed's initial JS small
const AssetViewerModal = dynamic(() => import("@/components/preview/asset-viewer-modal"), { ssr: false });
const OrganizeModal = dynamic(() => import("@/components/moodboard/organize-modal"), { ssr: false });

const LazyAssetGrid = lazy(() => import("@/components/home/assetgrid"));

function normalizeQuery(q: string) {
  return q.trim().replace(/\s+/g, " ");
}

// Snapshot of the feed taken when leaving Home. Coming back within a few minutes
// (e.g. after opening a moodboard) restores the list and scroll position instantly
// instead of refetching from the top.
type FeedSnapshot = {
  query: string;
  assets: Asset[];
  fullAssets: ImageResponse[];
  cursor: string | null;
  hasMore: boolean;
  scrollY: number;
  savedAt: number;
};

const FEED_SNAPSHOT_TTL_MS = 5 * 60 * 1000;
let feedSnapshot: FeedSnapshot | null = null;

function readFreshSnapshot(): FeedSnapshot | null {
  if (!feedSnapshot) return null;
  return Date.now() - feedSnapshot.savedAt < FEED_SNAPSHOT_TTL_MS ? feedSnapshot : null;
}

/** Scrolls to y once the restored grid is tall enough (masonry lays out over a few frames). */
function restoreScroll(y: number) {
  let attempts = 0;
  const step = () => {
    window.scrollTo(0, y);
    attempts += 1;
    if (Math.abs(window.scrollY - y) > 2 && attempts < 30) {
      requestAnimationFrame(step);
    }
  };
  requestAnimationFrame(step);
}

export default function HomePage() {
  // Read once on mount (pure read, safe under React strict mode's double render)
  const [restored] = useState(readFreshSnapshot);

  const [searchInput, setSearchInput] = useState(restored?.query ?? "");
  const [submittedSearch, setSubmittedSearch] = useState(restored?.query ?? "");
  const normalizedSearch = useMemo(
    () => normalizeQuery(submittedSearch),
    [submittedSearch]
  );
  const isSearchMode = normalizedSearch.length > 0;

  const [assets, setAssets] = useState<Asset[]>(() => restored?.assets ?? []);
  const [fullAssets, setFullAssets] = useState<ImageResponse[]>(() => restored?.fullAssets ?? []);

  // Saved images and moodboards come from the shared cache (also used by the moodboard page)
  const { savedImages, setSavedImages, refresh: refreshSavedImages } = useSavedImages();
  const { moodboards, setMoodboards } = useMoodboards();
  const [savedImageIds, setSavedImageIds] = useState<number[]>([]);

  useEffect(() => {
    setSavedImageIds(savedImages.map((s) => s.imageId));
  }, [savedImages]);

  const [loadingMain, setLoadingMain] = useState(!restored);

  const [viewerOpen, setViewerOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<ImageResponse | null>(null);

  const [isOrganizeOpen, setIsOrganizeOpen] = useState(false);
  const [organizeSavedIds, setOrganizeSavedIds] = useState<number[]>([]);

  const [cursor, setCursor] = useState<string | null>(restored?.cursor ?? null);
  const [hasMore, setHasMore] = useState(restored?.hasMore ?? true);
  const [loadingMore, setLoadingMore] = useState(false);

  const seenIdsRef = useRef<Set<number>>(
    new Set(restored?.fullAssets.map((a) => a.id) ?? [])
  );
  // Which query the feed currently shows; lets the fetch effect skip a restored feed
  const loadedQueryRef = useRef<string | null>(restored ? restored.query : null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const fetchingRef = useRef(false);

  const pathname = usePathname();

  // Refs mirror state so the card callbacks below can stay stable (memoized cards don't re-render)
  const fullAssetsRef = useRef<ImageResponse[]>([]);
  fullAssetsRef.current = fullAssets;
  const savedImageIdsRef = useRef<number[]>([]);
  savedImageIdsRef.current = savedImageIds;

  const savedImageIdSet = useMemo(() => new Set(savedImageIds), [savedImageIds]);

  // Keep the latest feed state and scroll position, and snapshot them when leaving the page
  const latestFeedRef = useRef({ query: "", assets, fullAssets, cursor, hasMore, loadingMain });
  latestFeedRef.current = { query: normalizedSearch, assets, fullAssets, cursor, hasMore, loadingMain };
  const scrollYRef = useRef(restored?.scrollY ?? 0);

  useEffect(() => {
    if (restored) {
      feedSnapshot = null;
      restoreScroll(restored.scrollY);
    }

    const onScroll = () => {
      scrollYRef.current = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      const { loadingMain: stillLoading, ...feed } = latestFeedRef.current;
      if (!stillLoading && feed.assets.length > 0) {
        feedSnapshot = { ...feed, scrollY: scrollYRef.current, savedAt: Date.now() };
      }
    };
  }, [restored]);

  const mapToAsset = (item: ImageResponse): Asset => ({
    id: item.id,
    type: "Photos",
    title: item.fileName || "Untitled",
    creator: item.uploaderUsername || "Unknown",
    likes: item.likesCount ?? 0,
    image: item.thumbnailUrl || "",
    isLiked: item.likedByCurrentUser ?? false,
    width: item.width ?? null,
    height: item.height ?? null
  });

  const resetFeedState = () => {
    setAssets([]);
    setFullAssets([]);
    setCursor(null);
    setHasMore(true);
    setLoadingMore(false);
    fetchingRef.current = false;
    seenIdsRef.current = new Set();
  };

  const fetchInitial = async (modeQuery: string) => {
    setLoadingMain(true);

    try {
      const feed = modeQuery
        ? await searchHomeAssets(modeQuery, 15, null)
        : await getHomeAssets(15, null);

      const newFull: ImageResponse[] = [];
      const newAssets: Asset[] = [];

      const nextSeen = new Set<number>();

      for (const item of feed.items) {
        nextSeen.add(item.id);
        newFull.push(item);
        newAssets.push(mapToAsset(item));
      }

      seenIdsRef.current = nextSeen;

      setFullAssets(newFull);
      setAssets(newAssets);
      loadedQueryRef.current = modeQuery;

      setCursor(feed.nextCursor);
      setHasMore(!!feed.nextCursor);
    } catch (e) {
      console.error(e);
      setFullAssets([]);
      setAssets([]);
      setCursor(null);
      setHasMore(false);
    } finally {
      setLoadingMain(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (pathname !== "/home") return;
      // Feed restored from a snapshot for this same query: nothing to fetch
      if (loadedQueryRef.current === normalizedSearch && latestFeedRef.current.assets.length > 0) return;
      resetFeedState();
      try {
        await fetchInitial(normalizedSearch);
      } finally {
        if (cancelled) return;
      }
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [pathname, normalizedSearch]);

  const fetchMore = async () => {
    if (!hasMore) return;
    if (fetchingRef.current) return;
    if (!cursor) return;

    fetchingRef.current = true;
    setLoadingMore(true);

    try {
      const feed = isSearchMode
        ? await searchHomeAssets(normalizedSearch, 15, cursor)
        : await getHomeAssets(15, cursor);

      const addFull: ImageResponse[] = [];
      const addAssets: Asset[] = [];

      for (const item of feed.items) {
        if (!seenIdsRef.current.has(item.id)) {
          seenIdsRef.current.add(item.id);
          addFull.push(item);
          addAssets.push(mapToAsset(item));
        }
      }

      setFullAssets((prev) => [...prev, ...addFull]);
      setAssets((prev) => [...prev, ...addAssets]);

      setCursor(feed.nextCursor);
      setHasMore(!!feed.nextCursor);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMore(false);
      fetchingRef.current = false;
    }
  };

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (first.isIntersecting) fetchMore();
      },
      { root: null, rootMargin: "800px 0px", threshold: 0 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [cursor, hasMore, isSearchMode, normalizedSearch]);

  const handleSelectAsset = useCallback((id: number) => {
    const found = fullAssetsRef.current.find((a) => a.id === id);
    if (found) {
      setSelectedAsset(found);
      setViewerOpen(true);
    }
  }, []);

  const handleToggleLike = useCallback(async (id: number, currentlyLiked: boolean) => {
    setAssets((prev) =>
      prev.map((asset) =>
        asset.id === id
          ? {
              ...asset,
              isLiked: !currentlyLiked,
              likes: asset.likes + (currentlyLiked ? -1 : 1)
            }
          : asset
      )
    );

    setFullAssets((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              likedByCurrentUser: !currentlyLiked,
              likesCount: (item.likesCount ?? 0) + (currentlyLiked ? -1 : 1)
            }
          : item
      )
    );

    try {
      if (currentlyLiked) {
        await unlikeAsset(id);
      } else {
        await likeAsset(id);
      }
    } catch (error) {
      console.error(error);
      setAssets((prev) =>
        prev.map((asset) =>
          asset.id === id
            ? {
                ...asset,
                isLiked: currentlyLiked,
                likes: asset.likes + (currentlyLiked ? 1 : -1)
              }
            : asset
        )
      );

      setFullAssets((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                likedByCurrentUser: currentlyLiked,
                likesCount: (item.likesCount ?? 0) + (currentlyLiked ? 1 : -1)
              }
            : item
        )
      );
    }
  }, []);

  const handleToggleSave = useCallback(async (imageId: number) => {
    const isCurrentlySaved = savedImageIdsRef.current.includes(imageId);

    setSavedImageIds((prev) =>
      isCurrentlySaved ? prev.filter((id) => id !== imageId) : [...prev, imageId]
    );

    try {
      if (isCurrentlySaved) {
        await unsaveImage(imageId);
      } else {
        await saveImage(imageId);
      }
      // Refresh the shared cache so the moodboard page sees the change
      void refreshSavedImages();
    } catch (error) {
      console.error(error);
      setSavedImageIds((prev) =>
        isCurrentlySaved ? [...prev, imageId] : prev.filter((id) => id !== imageId)
      );
    }
  }, [refreshSavedImages]);

  const handleSaveToMoodboards = async (imageId: number) => {
    try {
      const existing = savedImages.find((s) => s.imageId === imageId);
      let finalSaved: SavedImage;

      if (!existing) {
        const created = await saveImage(imageId);
        finalSaved = created as SavedImage;

        setSavedImages((prev) => [...prev, finalSaved]);
        setSavedImageIds((prev) => (prev.includes(imageId) ? prev : [...prev, imageId]));
      } else {
        finalSaved = existing;
      }

      if (moodboards.length === 0) {
        const boards = await getMoodboards();
        setMoodboards(boards);
      }

      setOrganizeSavedIds([finalSaved.id]);
      setIsOrganizeOpen(true);
    } catch (error) {
      console.error(error);
    }
  };

  const handleAssignToBoard = async (moodboardId: number, savedIds: number[]) => {
    if (!savedIds.length) return;
    try {
      const updated = await assignSavedImagesToMoodboard(moodboardId, savedIds);
      setMoodboards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setIsOrganizeOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateBoardWithImages = async () => {
    return;
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground">
      <BackgroundBlobs />
      <Header />

      {loadingMain ? (
        <main className="min-h-screen relative z-10 pt-16 flex justify-center items-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
            <p className="text-sm text-muted-foreground">
              {isSearchMode ? "Searching assets" : "Loading your assets"}
            </p>
          </div>
        </main>
      ) : (
        <main className="min-h-screen relative z-10 pt-16">
          <div className="max-w-7xl mx-auto px-6 py-8">
            <div className="mb-8 max-w-3xl mx-auto">
              <div className="relative">
                <svg
                  className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>

                <input
                  type="text"
                  placeholder="Search assets"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setSubmittedSearch(searchInput);
                    }
                  }}
                  className="w-full px-14 py-3 bg-card border-2 border-primary/30 rounded-xl focus:outline-none focus:border-primary transition text-foreground placeholder:text-muted-foreground shadow-lg shadow-primary/5"
                />

                <button
                  onClick={() => setSubmittedSearch(searchInput)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition"
                >
                  <SendHorizontal className="w-5 h-5" />
                </button>
              </div>
            </div>

            <Suspense>
              <LazyAssetGrid
                assets={assets}
                searchQuery={""}
                onToggleLike={handleToggleLike}
                savedImageIds={savedImageIdSet}
                onToggleSave={handleToggleSave}
                onSelect={handleSelectAsset}
              />
            </Suspense>

            <div ref={sentinelRef} className="h-1 w-full" />

            {loadingMore && (
              <div className="py-10 flex items-center justify-center gap-3 text-sm text-muted-foreground">
                <div className="h-5 w-5 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
                Loading more assets
              </div>
            )}

            {!hasMore && (
              <div className="py-12 text-center text-sm text-muted-foreground">
                You’ve reached the end.
              </div>
            )}
          </div>
        </main>
      )}

      {viewerOpen && selectedAsset && (
        <AssetViewerModal
          open={viewerOpen}
          onClose={() => setViewerOpen(false)}
          title={selectedAsset.fileName || "Untitled"}
          creator={selectedAsset.uploaderUsername || "Unknown"}
          imageUrl={selectedAsset.thumbnailUrl || ""}
          attachments={selectedAsset.attachments || []}
          isPremium={selectedAsset.premium ?? false}
          imageId={selectedAsset.id || 0}
          avatarUrl={selectedAsset.uploaderAvatar ?? null}
          onSaveToMoodboards={() => handleSaveToMoodboards(selectedAsset.id)}
        />
      )}

      {isOrganizeOpen && (
      <OrganizeModal
        open={isOrganizeOpen}
        onClose={() => setIsOrganizeOpen(false)}
        savedImages={savedImages}
        moodboards={moodboards}
        onAssignToBoard={handleAssignToBoard}
        onCreateBoardWithImages={handleCreateBoardWithImages}
        mode="single"
        preselectedSavedIds={organizeSavedIds}
        disableBack
      />
      )}
    </div>
  );
}
