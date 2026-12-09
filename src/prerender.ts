import { useEffect, useState } from "react";

/**
 * The Echo's browser struggles with live blend modes and masks, so the heavy
 * visuals are drawn once per song on a canvas and shown as plain images.
 */

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Draw `img` covering a w×h box (like background-size: cover) */
const drawCover = (ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s;
  const dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

/* ---------------- printed disc ---------------- */

export async function renderDisc(art: string | null | undefined, size = 512, mono = false): Promise<string> {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const r = size / 2;
  const cx = r;
  const cy = r;

  // solid disc
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fillStyle = "#0d0d12";
  ctx.fill();

  // printed cover on the outer area
  if (art) {
    try {
      const img = await loadImage(art);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.985, 0, Math.PI * 2);
      ctx.arc(cx, cy, r * 0.23, 0, Math.PI * 2, true);
      ctx.clip("evenodd");
      drawCover(ctx, img, 0, 0, size, size);
      ctx.restore();
    } catch {
      /* keep the plain disc */
    }
  } else {
    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    g.addColorStop(0, "#2a2e3a");
    g.addColorStop(1, "#0f1118");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.985, 0, Math.PI * 2);
    ctx.fill();
  }

  // clear plastic center: cut it out, then draw the rings
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.225, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const ring = (rad: number, width: number, color: string) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * rad, 0, Math.PI * 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  // faint clear-plastic fill between hole and print
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.225, 0, Math.PI * 2);
  ctx.arc(cx, cy, r * 0.078, 0, Math.PI * 2, true);
  ctx.fillStyle = "rgba(200, 212, 235, 0.16)";
  ctx.fill("evenodd");
  ring(0.228, size * 0.008, "rgba(10,10,14,0.9)");
  ring(0.236, size * 0.003, "rgba(255,255,255,0.35)");
  ring(0.2, size * 0.004, "rgba(255,255,255,0.5)");
  ring(0.155, size * 0.004, "rgba(255,255,255,0.45)");
  ring(0.12, size * 0.0035, "rgba(255,255,255,0.4)");
  ring(0.09, size * 0.005, "rgba(255,255,255,0.65)");

  // rainbow diffraction, only on the clear center and the outer edge
  const conic = (ctx as CanvasRenderingContext2D & {
    createConicGradient?: (a: number, x: number, y: number) => CanvasGradient;
  }).createConicGradient;
  if (conic) {
    const rb = conic.call(ctx, Math.PI * 1.1, cx, cy);
    ["#ff5f6d", "#ffc371", "#f9ff6b", "#6bffb0", "#5fd3ff", "#7b6bff", "#ff6bd8", "#ff5f6d"].forEach((col, i, arr) =>
      rb.addColorStop(i / (arr.length - 1), col)
    );
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = rb;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.215, 0, Math.PI * 2);
    ctx.arc(cx, cy, r * 0.085, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.995, 0, Math.PI * 2);
    ctx.arc(cx, cy, r * 0.955, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.restore();
  }

  // center hole
  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // thin outer edge
  ring(0.99, size * 0.006, "rgba(255,255,255,0.22)");

  // monochrome theme: the whole disc in black and white
  if (mono) {
    try {
      const im = ctx.getImageData(0, 0, size, size);
      const d = im.data;
      for (let p = 0; p < d.length; p += 4) {
        const y = d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114;
        d[p] = d[p + 1] = d[p + 2] = y;
      }
      ctx.putImageData(im, 0, 0);
    } catch {
      /* a cover we can't read back stays in color */
    }
  }
  return c.toDataURL("image/png");
}

/* ---------------- halftone duotone background ---------------- */

export async function renderHalftone(art: string, dotColor: string, w = 620, h = 520, cell = 6): Promise<string | null> {
  try {
    const img = await loadImage(art);
    // sample the cover in grayscale at one pixel per halftone cell
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const sample = document.createElement("canvas");
    sample.width = cols;
    sample.height = rows;
    const sctx = sample.getContext("2d", { willReadFrequently: true })!;
    drawCover(sctx, img, 0, 0, cols, rows);
    const data = sctx.getImageData(0, 0, cols, rows).data;

    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = dotColor;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4;
        let lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        lum = Math.min(1, Math.max(0, (lum - 0.5) * 1.5 + 0.5)); // contrast
        // fade out toward the left and right edges
        const fx = x / cols;
        const fade = Math.min(1, fx / 0.3) * Math.min(1, (1 - fx) / 0.18);
        const rad = (cell / 2) * Math.sqrt(lum) * fade * 1.05;
        if (rad < 0.35) continue;
        ctx.beginPath();
        ctx.arc(x * cell + cell / 2, y * cell + cell / 2, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    return c.toDataURL("image/png");
  } catch {
    return null;
  }
}

/* ---------------- hooks ---------------- */

const discCache = new Map<string, string>();

export function useDiscImage(art: string | null | undefined, mono = false) {
  const key = (mono ? "m:" : "") + (art ?? "__blank");
  const [url, setUrl] = useState<string | null>(discCache.get(key) ?? null);
  useEffect(() => {
    let cancelled = false;
    const cached = discCache.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    renderDisc(art, 512, mono).then((u) => {
      // keep the cache small
      if (discCache.size > 14) discCache.delete(discCache.keys().next().value as string);
      discCache.set(key, u);
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [key, art, mono]);
  return url;
}

export function useHalftone(art: string | null | undefined, dotColor: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!art) {
      setUrl(null);
      return;
    }
    renderHalftone(art, dotColor).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [art, dotColor]);
  return url;
}

/* ---------------- laser-engraved disc (screensaver) ---------------- */

/**
 * A smoked, translucent CD with the cover laser-etched into it as frosted
 * white, an engraved text ring and a bright hub, drawn once per song.
 * The etch keeps the parts of the cover that stand out from its background,
 * plus its edges, with a little grain, like real laser frosting.
 */
export async function renderEngravedDisc(
  art: string | null | undefined,
  tint: string,
  ringText: string,
  hubText: string,
  mono: boolean,
  size = 640,
  clear = false
): Promise<string> {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const r = size / 2;
  const TAU = Math.PI * 2;

  const annulus = (inner: number, outer: number) => {
    ctx.beginPath();
    ctx.arc(r, r, outer * r, 0, TAU);
    ctx.arc(r, r, inner * r, 0, TAU, true);
  };

  if (clear) return renderClearDisc(ctx, size, art, ringText, hubText, mono, annulus);

  // smoked metal body
  ctx.save();
  annulus(0.145, 0.985);
  ctx.clip("evenodd");
  const body = ctx.createRadialGradient(r, r, r * 0.14, r, r, r);
  body.addColorStop(0, "#5b5f74");
  body.addColorStop(0.55, "#262938");
  body.addColorStop(1, "#45495f");
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, size, size);

  // brushed sheen in four soft sectors
  const anyCtx = ctx as unknown as { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient };
  if (anyCtx.createConicGradient) {
    const sheen = anyCtx.createConicGradient(0.6, r, r);
    for (let k = 0; k < 8; k++) {
      sheen.addColorStop(k / 8, k % 2 ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.16)");
    }
    sheen.addColorStop(1, "rgba(255,255,255,0.16)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  }

  // album color tint
  if (!mono) {
    ctx.globalCompositeOperation = "color";
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  // grooves
  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let rr = r * 0.16; rr < r * 0.98; rr += 2.6) {
    ctx.beginPath();
    ctx.arc(r, r, rr, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  // laser etching of the cover
  if (art) {
    try {
      const img = await loadImage(art);
      const N = size;
      const ec = document.createElement("canvas");
      ec.width = ec.height = N;
      const ex = ec.getContext("2d", { willReadFrequently: true })!;
      drawCover(ex, img, 0, 0, N, N);
      const id = ex.getImageData(0, 0, N, N);
      const p = id.data;
      const L = new Float32Array(N * N);
      // the background color: average of the border pixels
      let br = 0, bg = 0, bb = 0, bn = 0;
      for (let k = 0; k < N; k += 4) {
        for (const [u, v] of [[k, 0], [k, N - 1], [0, k], [N - 1, k]]) {
          const o = (v * N + u) * 4;
          br += p[o]; bg += p[o + 1]; bb += p[o + 2]; bn++;
        }
      }
      br /= bn; bg /= bn; bb /= bn;
      for (let j = 0; j < N * N; j++) {
        const o = j * 4;
        L[j] = (0.299 * p[o] + 0.587 * p[o + 1] + 0.114 * p[o + 2]) / 255;
      }
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          const j = y * N + x;
          const o = j * 4;
          const dist = Math.hypot(p[o] - br, p[o + 1] - bg, p[o + 2] - bb) / 255;
          const sub = Math.min(1, Math.max(0, (dist - 0.07) * 3.2));
          let e = 0;
          if (x > 0 && y > 0 && x < N - 1 && y < N - 1) {
            e = Math.min(1, Math.hypot(L[j + 1] - L[j - 1], L[j + N] - L[j - N]) * 3);
          }
          let a = Math.min(1, sub * (0.1 + 0.9 * Math.pow(L[j], 1.4)) + e * 0.8);
          a *= 0.55 + 0.45 * rnd();
          if (rnd() < a * 0.12) a = Math.min(1, a + 0.35);
          p[o] = p[o + 1] = p[o + 2] = 255;
          p[o + 3] = a * 215;
        }
      }
      ex.putImageData(id, 0, 0);
      ctx.save();
      annulus(0.16, 0.94);
      ctx.clip("evenodd");
      ctx.shadowColor = "rgba(255,255,255,0.6)";
      ctx.shadowBlur = 2;
      ctx.drawImage(ec, 0, 0);
      ctx.restore();
    } catch {
      /* a cover we can't read stays un-etched */
    }
  }

  // engraved text ring
  const ring = (text: string, radius: number, px: number, alpha: number, weight: string) => {
    ctx.save();
    ctx.font = `${weight} ${px}px Orbitron, "Space Mono", sans-serif`;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const unit = text + "  ✦  ";
    const circ = TAU * radius;
    let s = unit;
    while (ctx.measureText(s + unit).width < circ * 0.98) s += unit;
    const chars = [...s];
    const total = ctx.measureText(s).width;
    const spread = circ / total; // stretch to close the ring
    let angle = -Math.PI / 2;
    ctx.translate(r, r);
    for (const ch of chars) {
      const w = ctx.measureText(ch).width * spread;
      angle += w / 2 / radius;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(0, -radius);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      angle += w / 2 / radius;
    }
    ctx.restore();
  };
  ring(ringText.toUpperCase(), r * 0.89, size * 0.028, 0.82, "700");
  ring(hubText.toUpperCase(), r * 0.192, size * 0.0125, 0.6, "700");

  // hub: clear plastic rings around the hole
  const band = (a: number, b: number, color: string) => {
    ctx.save();
    annulus(a, b);
    ctx.fillStyle = color;
    ctx.fill("evenodd");
    ctx.restore();
  };
  band(0.075, 0.145, "rgba(220,230,255,0.10)");
  band(0.072, 0.08, "rgba(255,255,255,0.72)");
  band(0.122, 0.132, "rgba(255,255,255,0.8)");
  band(0.142, 0.148, "rgba(255,255,255,0.35)");
  band(0.975, 0.99, "rgba(255,255,255,0.75)");
  band(0.955, 0.962, "rgba(255,255,255,0.25)");

  return c.toDataURL("image/png");
}

/**
 * A clear polycarbonate CD with the cover printed on it in full color: the
 * cover's own background turns see-through, so the subject floats on the
 * clear disc (like a printed picture disc in a crystal case).
 */
async function renderClearDisc(
  ctx: CanvasRenderingContext2D,
  size: number,
  art: string | null | undefined,
  ringText: string,
  hubText: string,
  mono: boolean,
  annulus: (inner: number, outer: number) => void
): Promise<string> {
  const r = size / 2;
  const TAU = Math.PI * 2;
  const c = ctx.canvas;

  // the clear body: a faint smoky tint so it reads as plastic on any background
  ctx.save();
  annulus(0.145, 0.985);
  ctx.clip("evenodd");
  const body = ctx.createRadialGradient(r, r, r * 0.14, r, r, r);
  body.addColorStop(0, "rgba(10,12,20,0.30)");
  body.addColorStop(0.7, "rgba(10,12,20,0.38)");
  body.addColorStop(1, "rgba(200,210,235,0.18)");
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, size, size);

  // the printed cover
  if (art) {
    try {
      const img = await loadImage(art);
      const N = size;
      const ec = document.createElement("canvas");
      ec.width = ec.height = N;
      const ex = ec.getContext("2d", { willReadFrequently: true })!;
      drawCover(ex, img, 0, 0, N, N);
      const id = ex.getImageData(0, 0, N, N);
      const p = id.data;
      let br = 0, bg = 0, bb = 0, bn = 0;
      for (let k = 0; k < N; k += 4) {
        for (const [u, v] of [[k, 0], [k, N - 1], [0, k], [N - 1, k]]) {
          const o = (v * N + u) * 4;
          br += p[o]; bg += p[o + 1]; bb += p[o + 2]; bn++;
        }
      }
      br /= bn; bg /= bn; bb /= bn;
      const bgL = (0.299 * br + 0.587 * bg + 0.114 * bb) / 255;
      for (let j = 0; j < N * N; j++) {
        const o = j * 4;
        const dist = Math.hypot(p[o] - br, p[o + 1] - bg, p[o + 2] - bb) / 255;
        let a = Math.min(1, Math.max(0, (dist - 0.06) * 3.4));
        // dark backgrounds turn see-through, light ones stay printed
        a = Math.max(a, bgL > 0.35 ? 0.9 : 0.14);
        if (mono) {
          const L = 0.299 * p[o] + 0.587 * p[o + 1] + 0.114 * p[o + 2];
          p[o] = p[o + 1] = p[o + 2] = L;
        }
        p[o + 3] = a * 255;
      }
      ex.putImageData(id, 0, 0);
      ctx.drawImage(ec, 0, 0);
    } catch {
      /* no cover: just the clear disc */
    }
  }

  // grooves and a soft light band across the plastic
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 1;
  for (let rr = r * 0.16; rr < r * 0.98; rr += 2.6) {
    ctx.beginPath();
    ctx.arc(r, r, rr, 0, TAU);
    ctx.stroke();
  }
  const anyCtx = ctx as unknown as { createConicGradient?: (a: number, x: number, y: number) => CanvasGradient };
  if (anyCtx.createConicGradient) {
    const sheen = anyCtx.createConicGradient(0.5, r, r);
    sheen.addColorStop(0, "rgba(255,255,255,0.16)");
    sheen.addColorStop(0.1, "rgba(255,255,255,0)");
    sheen.addColorStop(0.4, "rgba(255,255,255,0)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0.14)");
    sheen.addColorStop(0.6, "rgba(255,255,255,0)");
    sheen.addColorStop(0.9, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(255,255,255,0.16)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.restore();

  // the clear data ring and its edges (like the reference's inner ring)
  const band = (a: number, b: number, color: string) => {
    ctx.save();
    annulus(a, b);
    ctx.fillStyle = color;
    ctx.fill("evenodd");
    ctx.restore();
  };
  band(0.075, 0.33, "rgba(225,235,255,0.07)");
  band(0.328, 0.336, "rgba(255,255,255,0.45)");
  band(0.24, 0.244, "rgba(255,255,255,0.25)");

  // engraved text rings
  const ring = (text: string, radius: number, px: number, alpha: number) => {
    ctx.save();
    ctx.font = `700 ${px}px Orbitron, "Space Mono", sans-serif`;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 3;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const unit = text + "  ✦  ";
    const circ = TAU * radius;
    let s = unit;
    while (ctx.measureText(s + unit).width < circ * 0.98) s += unit;
    const total = ctx.measureText(s).width;
    const spread = circ / total;
    let angle = -Math.PI / 2;
    ctx.translate(r, r);
    for (const ch of [...s]) {
      const w = ctx.measureText(ch).width * spread;
      angle += w / 2 / radius;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(0, -radius);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
      angle += w / 2 / radius;
    }
    ctx.restore();
  };
  ring(ringText.toUpperCase(), r * 0.9, size * 0.026, 0.85);
  ring(hubText.toUpperCase(), r * 0.192, size * 0.0125, 0.65);

  band(0.072, 0.08, "rgba(255,255,255,0.75)");
  band(0.122, 0.132, "rgba(255,255,255,0.7)");
  band(0.142, 0.148, "rgba(255,255,255,0.35)");
  band(0.975, 0.99, "rgba(255,255,255,0.8)");
  band(0.955, 0.962, "rgba(255,255,255,0.28)");
  return c.toDataURL("image/png");
}

const engravedCache = new Map<string, string>();

export function useEngravedDisc(
  art: string | null | undefined,
  tint: string,
  ringText: string,
  hubText: string,
  mono: boolean,
  enabled = true,
  clear = false
) {
  const key = [clear ? "clear" : "", mono ? "m" : tint, ringText, hubText, art ?? "_"].join("|");
  const [url, setUrl] = useState<string | null>(engravedCache.get(key) ?? null);
  useEffect(() => {
    let cancelled = false;
    const cached = engravedCache.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    if (!enabled) return;
    // wait for the ring font, so the engraving isn't drawn in a fallback font
    const fontReady = document.fonts?.load ? document.fonts.load("700 20px Orbitron").catch(() => null) : Promise.resolve(null);
    fontReady.then(() => renderEngravedDisc(art, tint, ringText, hubText, mono, 640, clear)).then((u) => {
      if (engravedCache.size > 6) engravedCache.delete(engravedCache.keys().next().value as string);
      engravedCache.set(key, u);
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [key, art, tint, ringText, hubText, mono, enabled, clear]);
  return url;
}


/**
 * The album art cut out along its own subject: the cover's background (read
 * from its border) turns see-through, so it sits in the case like something
 * pressed between the lid and the CD mold. Covers without one flat background
 * stay whole.
 */
async function renderCutout(art: string, mono: boolean, size = 560): Promise<string> {
  const img = await loadImage(art);
  const N = size;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  drawCover(ctx, img, 0, 0, N, N);
  const id = ctx.getImageData(0, 0, N, N);
  const p = id.data;
  const border: number[][] = [];
  for (let k = 0; k < N; k += 3) {
    for (const [u, v] of [[k, 0], [k, N - 1], [0, k], [N - 1, k], [k, 2], [2, k], [k, N - 3], [N - 3, k]]) {
      const o = (v * N + u) * 4;
      border.push([p[o], p[o + 1], p[o + 2]]);
    }
  }
  const mean = [0, 1, 2].map((i) => border.reduce((a, b) => a + b[i], 0) / border.length);
  const spread =
    Math.sqrt(border.reduce((a, b) => a + (b[0] - mean[0]) ** 2 + (b[1] - mean[1]) ** 2 + (b[2] - mean[2]) ** 2, 0) / border.length) / 255;
  const flat = spread < 0.16;
  const smooth = (e0: number, e1: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let j = 0; j < N * N; j++) {
    const o = j * 4;
    if (flat) {
      const dist = Math.hypot(p[o] - mean[0], p[o + 1] - mean[1], p[o + 2] - mean[2]) / 255;
      p[o + 3] = 255 * smooth(spread + 0.05, spread + 0.22, dist);
    } else {
      // a busy cover stays whole, but lets the mold show through a little
      p[o + 3] = 222;
    }
    if (mono) {
      const L = 0.299 * p[o] + 0.587 * p[o + 1] + 0.114 * p[o + 2];
      p[o] = p[o + 1] = p[o + 2] = L;
    }
  }
  ctx.putImageData(id, 0, 0);
  if (!flat) {
    // a whole cover: round its corners a little so it sits in the case like a card
    ctx.globalCompositeOperation = "destination-in";
    ctx.beginPath();
    const rr = N * 0.02;
    ctx.roundRect ? ctx.roundRect(0, 0, N, N, rr) : ctx.rect(0, 0, N, N);
    ctx.fill();
  }
  return c.toDataURL("image/png");
}

const cutoutCache = new Map<string, string>();

export function useCutoutArt(art: string | null | undefined, mono: boolean, enabled = true) {
  const key = `${mono ? "m" : "c"}|${art ?? "_"}`;
  const [url, setUrl] = useState<string | null>(cutoutCache.get(key) ?? null);
  useEffect(() => {
    let cancelled = false;
    if (!art) {
      setUrl(null);
      return;
    }
    const cached = cutoutCache.get(key);
    if (cached) {
      setUrl(cached);
      return;
    }
    if (!enabled) return;
    renderCutout(art, mono)
      .then((u) => {
        if (cutoutCache.size > 6) cutoutCache.delete(cutoutCache.keys().next().value as string);
        cutoutCache.set(key, u);
        if (!cancelled) setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setUrl(art);
      });
    return () => {
      cancelled = true;
    };
  }, [key, art, mono, enabled]);
  return url;
}
