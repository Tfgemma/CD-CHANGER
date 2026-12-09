import { useEffect, useState } from "react";

export type Palette = {
  /** Bright, readable accent for text, bar and active buttons */
  accent: string;
  /** Deep background colors for the gradient */
  bgA: string;
  bgB: string;
  /** Tint used for button fills */
  tint: string;
  /** Bright mid-tone colors used under the color-burn layer */
  burnA: string;
  burnB: string;
  /** Duotone halftone colors (deep background, mid tone, dots) */
  duoA: string;
  duoB: string;
  dot: string;
  /** Neon script title: light core plus two glow colors */
  neon: string;
  glowA: string;
  glowB: string;
  /** Holographic sticker foil: three hues around the album color */
  holoA: string;
  holoB: string;
  holoC: string;
};

type HSL = [number, number, number];

const rgbToHsl = (r: number, g: number, b: number): HSL => {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h * 360, s, l];
};

const hsl = (h: number, s: number, l: number, a = 1) =>
  `hsla(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%, ${a})`;

const FALLBACK_HSL: HSL = [348, 1, 0.61]; // watchOS pink

export function paletteFromHsl(main: HSL, second?: HSL): Palette {
  const [h, s] = main;
  const grey = s < 0.12;
  const [h2, s2] = second ?? [h + 25, s, 0];
  return {
    accent: grey ? hsl(0, 0, 0.92) : hsl(h, Math.max(s, 0.55), 0.68),
    bgA: grey ? hsl(0, 0, 0.16) : hsl(h, Math.min(Math.max(s, 0.35), 0.75), 0.2),
    bgB: grey ? hsl(0, 0, 0.05) : hsl(h2, Math.min(Math.max(s2, 0.3), 0.7), 0.07),
    tint: grey ? hsl(0, 0, 1, 0.12) : hsl(h, Math.max(s, 0.4), 0.75, 0.16),
    burnA: grey ? hsl(0, 0, 0.78) : hsl(h, Math.max(s, 0.7), 0.62),
    burnB: grey ? hsl(0, 0, 0.42) : hsl(h2, Math.max(s2, 0.65), 0.5),
    // greyscale covers get the classic Y2K blue
    duoA: grey ? hsl(238, 0.72, 0.42) : hsl(h, Math.max(s, 0.62), 0.36),
    duoB: grey ? hsl(242, 0.8, 0.12) : hsl(h, Math.max(s, 0.7), 0.1),
    dot: grey ? hsl(236, 1, 0.8, 0.55) : hsl(h, 1, 0.78, 0.5),
    // greyscale covers keep the classic pink neon
    neon: grey ? hsl(322, 1, 0.89) : hsl(h, Math.max(s, 0.8), 0.84),
    glowA: grey ? hsl(318, 1, 0.6, 0.55) : hsl(h, 1, 0.58, 0.6),
    glowB: grey ? hsl(270, 1, 0.65, 0.4) : hsl(h2, 1, 0.55, 0.42),
    // grey covers get a silver foil with a pastel rainbow
    holoA: grey ? hsl(210, 0.25, 0.8) : hsl(h, 1, 0.58),
    holoB: grey ? hsl(300, 0.6, 0.82) : hsl(h + 50, 1, 0.66),
    holoC: grey ? hsl(170, 0.6, 0.8) : hsl(h - 50, 1, 0.62),
  };
}

export const defaultPalette = paletteFromHsl(FALLBACK_HSL);

export function paletteFromRgb(rgb?: number[]): Palette {
  if (!rgb || rgb.length < 3) return defaultPalette;
  return paletteFromHsl(rgbToHsl(rgb[0], rgb[1], rgb[2]));
}

/**
 * Read the two most prominent colorful colors from the album art.
 * Returns null if the image can't be read (e.g. cross-origin), so the caller
 * can fall back to the color DeskThing sends with the song.
 */
function extract(img: HTMLImageElement): [HSL, HSL | undefined] | null {
  try {
    const size = 48;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Bucket by hue (24 buckets) weighted by saturation; keep greys separately
    const buckets = new Map<number, { w: number; h: number; s: number; l: number }>();
    let greyW = 0;
    let greyL = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (l < 0.07 || l > 0.95 || s < 0.15) {
        greyW += 1;
        greyL += l;
        continue;
      }
      const key = Math.floor(h / 15);
      const w = s * (1 - Math.abs(l - 0.5));
      const b = buckets.get(key) ?? { w: 0, h: 0, s: 0, l: 0 };
      b.w += w;
      b.h += h * w;
      b.s += s * w;
      b.l += l * w;
      buckets.set(key, b);
    }
    const ranked = [...buckets.values()]
      .filter((b) => b.w > 0)
      .map((b) => [b.h / b.w, b.s / b.w, b.l / b.w, b.w] as const)
      .sort((a, b) => b[3] - a[3]);

    const totalColorful = ranked.reduce((sum, r) => sum + r[3], 0);
    if (!ranked.length || totalColorful < (size * size) * 0.04) {
      return [[0, 0, greyW ? greyL / greyW : 0.5], undefined];
    }
    const main: HSL = [ranked[0][0], ranked[0][1], ranked[0][2]];
    // second color: the strongest one with a clearly different hue
    const other = ranked.find((r) => {
      const d = Math.abs(r[0] - main[0]);
      return Math.min(d, 360 - d) > 30;
    });
    return [main, other ? [other[0], other[1], other[2]] : undefined];
  } catch {
    return null;
  }
}

/** Palette for the current album art, recalculated whenever the cover changes */
export function useAlbumPalette(thumbnail: string | null | undefined, fallbackRgb?: number[]) {
  const [palette, setPalette] = useState<Palette>(() => paletteFromRgb(fallbackRgb));
  const fallbackKey = fallbackRgb?.join(",");

  useEffect(() => {
    if (!thumbnail) {
      setPalette(paletteFromRgb(fallbackRgb));
      return;
    }
    let cancelled = false;
    const img = new Image();
    if (!thumbnail.startsWith("data:")) img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const result = extract(img);
      setPalette(result ? paletteFromHsl(result[0], result[1]) : paletteFromRgb(fallbackRgb));
    };
    img.onerror = () => !cancelled && setPalette(paletteFromRgb(fallbackRgb));
    img.src = thumbnail;
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumbnail, fallbackKey]);

  return palette;
}
