const CLOUDINARY_UPLOAD_SEGMENT = "/image/upload/";

/** True for Cloudinary delivery URLs we can resize on the fly. */
export function isCloudinaryUrl(src: string): boolean {
  return src.startsWith("https://res.cloudinary.com/") && src.includes(CLOUDINARY_UPLOAD_SEGMENT);
}

/**
 * Returns the Cloudinary URL with a resize transformation inserted after `/image/upload/`.
 * - f_auto: best format for the browser (WebP/AVIF)
 * - q_auto: perceptual quality
 * - c_limit: never upscale beyond the original
 */
export function cloudinaryResize(src: string, width: number): string {
  if (!isCloudinaryUrl(src)) return src;
  const [base, rest] = src.split(CLOUDINARY_UPLOAD_SEGMENT, 2);
  return `${base}${CLOUDINARY_UPLOAD_SEGMENT}f_auto,q_auto,c_limit,w_${Math.round(width)}/${rest}`;
}
