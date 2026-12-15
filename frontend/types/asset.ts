export interface Asset {
  id: number;
  type: string;
  title: string;
  creator: string;
  likes: number;
  image: string;
  isLiked: boolean;
  /** Original image size in pixels, when the backend knows it (reserves space before load). */
  width?: number | null;
  height?: number | null;
}

export interface AssetGridProps {
  assets: Asset[];
  searchQuery: string;
  onToggleLike: (id: number, currentlyLiked: boolean) => void;
  /** A Set so each card's "is saved?" check is O(1) instead of scanning an array. */
  savedImageIds: ReadonlySet<number>;
  onToggleSave: (imageId: number) => void;
  onSelect: (id: number) => void;
}
