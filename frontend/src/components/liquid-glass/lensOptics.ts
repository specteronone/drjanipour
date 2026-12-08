/**
 * Optical lens displacement map generator & capability detection
 * for Apple iOS 26–inspired Liquid Glass refraction.
 */

const mapCache = new Map<string, string>();

/**
 * Signed Distance Field for a centered rounded rectangle.
 */
function sdRoundedBox(px: number, py: number, halfW: number, halfH: number, radius: number): number {
  const qx = Math.abs(px) - halfW + radius;
  const qy = Math.abs(py) - halfH + radius;
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - radius;
}

/**
 * Generates an RGBA displacement map data URL encoding surface normals of a
 * smooth convex glass droplet/pill bevel into Red (X) and Green (Y) channels
 * for SVG `<feDisplacementMap>`.
 */
export function generateLensDisplacementMap(
  width: number,
  height: number,
  radius: number,
  bevelThickness = 15
): string {
  const w = Math.max(40, Math.round(width));
  const h = Math.max(28, Math.round(height));
  const r = Math.min(Math.round(radius), Math.floor(Math.min(w, h) / 2));
  const cacheKey = `${w}x${h}:${r}:${bevelThickness}`;

  const cached = mapCache.get(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(w, h);
  const data = img.data;
  const halfW = w / 2;
  const halfH = h / 2;

  // Compute height field from rounded-box SDF (smooth dome near perimeter, gentle curvature in core)
  const heightField = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - halfW;
      const py = y + 0.5 - halfH;
      const sdf = sdRoundedBox(px, py, halfW, halfH, r);
      const distInside = Math.max(0, -sdf);

      // Squircle-like convex bevel curve in outer bezel + mild optical magnification dome inside
      const t = Math.min(1, distInside / bevelThickness);
      const bevelHeight = Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t)));
      const nxCenter = px / Math.max(1, halfW);
      const nyCenter = py / Math.max(1, halfH);
      const dome = Math.max(0, 1 - (nxCenter * nxCenter * 0.14 + nyCenter * nyCenter * 0.24));

      heightField[y * w + x] = sdf > 0 ? 0 : bevelHeight * 0.85 + dome * 0.15;
    }
  }

  for (let y = 0; y < h; y++) {
    const yPrev = Math.max(0, y - 1);
    const yNext = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const xPrev = Math.max(0, x - 1);
      const xNext = Math.min(w - 1, x + 1);

      const dx = heightField[y * w + xNext] - heightField[y * w + xPrev];
      const dy = heightField[yNext * w + x] - heightField[yPrev * w + x];

      // Clamp slope cleanly so pixels stay inside natural optical range [0, 255]
      const strength = 2.6;
      const offsetX = Math.max(-1, Math.min(1, -dx * strength));
      const offsetY = Math.max(-1, Math.min(1, -dy * strength));

      const idx = (y * w + x) * 4;
      data[idx] = Math.round(128 + offsetX * 127);
      data[idx + 1] = Math.round(128 + offsetY * 127);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  mapCache.set(cacheKey, url);
  return url;
}

/**
 * Chromium supports SVG filters inside CSS `backdrop-filter: url(#id)`.
 * Safari/WebKit and Firefox do not currently render SVG backdrop filters reliably,
 * so they receive our tuned frosted multi-layer specular lens fallback.
 */
export function supportsSvgBackdropFilter(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isChromium = /(Chrome|Chromium|Edg)\//i.test(ua) && !/CriOS|FxiOS/i.test(ua);
  const supportsBackdrop =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    (CSS.supports('backdrop-filter', 'blur(1px)') ||
      CSS.supports('-webkit-backdrop-filter', 'blur(1px)'));
  return isChromium && supportsBackdrop;
}
