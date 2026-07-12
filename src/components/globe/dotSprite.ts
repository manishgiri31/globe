import * as THREE from "three";

/**
 * Procedurally draws a soft circular alpha mask so point sprites read as
 * glowing dots instead of hard-edged squares. Built from a canvas, not an
 * image asset — and must run client-side only (never at module scope),
 * since R3F components still get instantiated during SSR's module graph
 * resolution before the browser's `document` exists.
 *
 * Retuned again for point-sprite crispness: canvas resolution doubled
 * (96 -> 192) so the mask itself doesn't soften the dot under GPU
 * mipmapping/minification the way the old lower-res texture did at
 * typical viewing distance. The falloff is also tightened hard — full
 * alpha only to 12% of the radius, then a steep drop to fully transparent
 * by 45% — instead of the previous long 65%-radius glow tail, which is
 * what let overlapping/adjacent dots blur into soft blobs rather than
 * reading as individually distinct points, even when zoomed in.
 */
export function createDotSpriteTexture(): THREE.Texture {
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture();

  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.12, "rgba(255,255,255,1)");
  gradient.addColorStop(0.24, "rgba(255,255,255,0.75)");
  gradient.addColorStop(0.4, "rgba(255,255,255,0.25)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
