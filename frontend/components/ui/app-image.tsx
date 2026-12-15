"use client";

import Image, { type ImageLoader, type ImageProps } from "next/image";
import { cn } from "@/lib/utils";
import { cloudinaryResize, isCloudinaryUrl } from "@/lib/cloudinary";

/**
 * Presets for the places images appear in the app.
 * width/height are the default intrinsic size (used for layout and to pick download sizes);
 * sizes tells the browser how wide the image is drawn so it downloads the right variant.
 */
const VARIANTS = {
  /** Masonry / grid card, natural height. */
  card: {
    width: 400,
    height: 500,
    sizes: "(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw",
  },
  /** Thumbnail inside a fixed box (moodboard covers, saved images). */
  thumb: { width: 320, height: 320, sizes: "(min-width: 768px) 25vw, 50vw" },
  /** Tiny thumbnail in a list row (~48-64px). */
  mini: { width: 64, height: 64, sizes: "64px" },
  /** Round avatar. */
  avatar: { width: 64, height: 64, sizes: "64px" },
  /** Large avatar (profile header). */
  avatarLarge: { width: 160, height: 160, sizes: "160px" },
  /** Full-width cover banner. */
  cover: { width: 1600, height: 400, sizes: "100vw" },
  /** Asset viewer / detail view. */
  full: { width: 1600, height: 1600, sizes: "(min-width: 768px) 50vw, 100vw" },
} as const;

export type AppImageVariant = keyof typeof VARIANTS;

const cloudinaryLoader: ImageLoader = ({ src, width }) => cloudinaryResize(src, width);

type AppImageProps = Omit<ImageProps, "src" | "width" | "height" | "loader" | "alt" | "fill"> & {
  src: string | null | undefined;
  alt: string;
  variant?: AppImageVariant;
  /** Real intrinsic size when known (reserves exact space, so grids don't jump while loading). */
  width?: number | null;
  height?: number | null;
};

/**
 * App-wide image component built on next/image.
 * - Cloudinary images are resized by Cloudinary itself (right width per screen, WebP/AVIF),
 *   so they don't use Vercel's image optimization quota.
 * - Other hosts and local previews (blob:/data:) are shown as-is.
 * - Lazy-loads by default and shows a muted background until the image paints.
 */
export default function AppImage({
  src,
  alt,
  variant = "thumb",
  width,
  height,
  sizes,
  className,
  ...rest
}: AppImageProps) {
  if (!src) {
    return <div aria-hidden className={cn("bg-muted", className)} />;
  }

  const preset = VARIANTS[variant];
  const cloudinary = isCloudinaryUrl(src);

  return (
    <Image
      src={src}
      alt={alt}
      width={width || preset.width}
      height={height || preset.height}
      sizes={sizes ?? preset.sizes}
      loader={cloudinary ? cloudinaryLoader : undefined}
      unoptimized={!cloudinary}
      className={cn("bg-muted", className)}
      {...rest}
    />
  );
}
