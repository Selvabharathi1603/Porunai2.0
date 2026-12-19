import type { SyntheticEvent } from "react";

/**
 * Stopgap for CMS images that point at /uploads files which are not deployed
 * (public/uploads is git-ignored). When such an image fails to load, swap in a
 * matching photo that ships with the repo under public/images. Real uploads
 * keep winning automatically as soon as the files exist.
 */
const FALLBACKS: Array<{ match: RegExp; src: string }> = [
  { match: /turf|football|cricket|volley|fifa/i, src: "/images/TURF.jpg" },
  { match: /pool|swim|salt|lap/i, src: "/images/swiiming%20pool.jpg" },
  { match: /co-?work|pod|gbps|workspace/i, src: "/images/co%20working%20space.jpg" },
  { match: /banquet|milestone|evening|hall/i, src: "/images/Banqurt%20hall.jpg" },
  { match: /cafe|refuel|coffee/i, src: "/images/cafe.jpg" },
];

export function fallbackImageFor(label: string): string | null {
  for (const { match, src } of FALLBACKS) {
    if (match.test(label)) return src;
  }
  return null;
}

export function handleImageError(event: SyntheticEvent<HTMLImageElement>) {
  const img = event.currentTarget;
  if (img.dataset.fallbackApplied) return;
  const fallback = fallbackImageFor(img.alt || "");
  if (!fallback) return;
  img.dataset.fallbackApplied = "1";
  img.src = fallback;
}