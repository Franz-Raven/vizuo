"use client";

import { memo } from "react";
import Masonry, { ResponsiveMasonry } from "react-responsive-masonry";
import AppImage from "@/components/ui/app-image";
import { Asset, AssetGridProps } from "@/types/asset";

/** Cards above the fold load eagerly with high priority (helps Largest Contentful Paint). */
const EAGER_CARD_COUNT = 5;

type AssetCardProps = {
  asset: Asset;
  isSaved: boolean;
  priority: boolean;
  onToggleLike: (id: number, currentlyLiked: boolean) => void;
  onToggleSave: (imageId: number) => void;
  onSelect: (id: number) => void;
};

/**
 * One card in the feed. Memoized: liking, saving or loading more assets only re-renders
 * the card whose props changed, not every card in the grid.
 */
const AssetCard = memo(function AssetCard({
  asset,
  isSaved,
  priority,
  onToggleLike,
  onToggleSave,
  onSelect,
}: AssetCardProps) {
  return (
    <div
      className="group relative m-2 overflow-hidden rounded-xl bg-card border border-border cursor-pointer transition-[transform,box-shadow] duration-300 hover:shadow-xl hover:shadow-primary/10 hover:-translate-y-1"
      onClick={() => onSelect(asset.id)}
    >
      <div className="absolute top-0 left-0 right-0 p-4 z-20 bg-gradient-to-b from-black/70 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <p className="text-white text-sm font-semibold truncate">{asset.title}</p>
        <p className="text-white/70 text-xs mt-1">Free • {asset.creator}</p>
      </div>

      <AppImage
        src={asset.image}
        alt={asset.title}
        variant="card"
        width={asset.width}
        height={asset.height}
        priority={priority}
        className="w-full h-auto object-cover"
      />

      <div className="absolute inset-0 z-10 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <button
          type="button"
          aria-label={asset.isLiked ? "Unlike" : "Like"}
          onClick={(e) => {
            e.stopPropagation();
            onToggleLike(asset.id, asset.isLiked);
          }}
          className="absolute bottom-4 left-4 bg-black/80 rounded-full px-3 py-1.5 text-white text-sm font-medium flex items-center gap-1.5 active:scale-95"
        >
          <svg
            className={`w-4 h-4 transition-transform duration-200 ${
              asset.isLiked
                ? "fill-current text-red-400 scale-110"
                : "stroke-current text-red-400 fill-transparent"
            }`}
            viewBox="0 0 24 24"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          {asset.likes}
        </button>

        <button
          type="button"
          className={`absolute bottom-4 right-4 rounded-lg px-4 py-2 text-xs font-semibold transition-transform duration-300 hover:scale-105 active:scale-95 shadow-md ${
            isSaved ? "bg-primary/90 text-primary-foreground" : "bg-primary text-primary-foreground"
          }`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(asset.id);
          }}
        >
          {isSaved ? "Saved" : "Save"}
        </button>
      </div>
    </div>
  );
});

export default function AssetGridComponent({
  assets,
  onToggleLike,
  savedImageIds,
  onToggleSave,
  onSelect,
}: AssetGridProps) {
  return (
    <ResponsiveMasonry
      columnsCountBreakPoints={{
        0: 2,
        768: 3,
        1024: 4,
        1280: 5,
      }}
    >
      <Masonry gutter="24px">
        {assets.map((asset, index) => (
          <AssetCard
            key={asset.id}
            asset={asset}
            isSaved={savedImageIds.has(asset.id)}
            priority={index < EAGER_CARD_COUNT}
            onToggleLike={onToggleLike}
            onToggleSave={onToggleSave}
            onSelect={onSelect}
          />
        ))}
      </Masonry>
    </ResponsiveMasonry>
  );
}
