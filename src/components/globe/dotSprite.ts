import * as THREE from "three";

/**
 * Procedurally draws a soft circular alpha mask so point sprites read as
 * glowing dots instead of hard-edged squares. Built from a canvas, not an
 * image asset — and must run client-side only (never at module scope),
 * since R3F components still get instantiated during SSR's module graph
 * resolution before the browser's `document` exists.
 *
 * Retuned for a crisper core: the previous gradient (full alpha only at
 * the exact center, already down to 0.6 by 40% radius) let each dot's
 * bright point spread thin enough that overlapping/adjacent dots read as
 * one blurry smear rather than distinct points. This version holds full
 * alpha out to 20% of the radius before falling off, and the falloff
 * itself is steeper (0.85 at 35%, not 0.6 at 40%) — a well-defined bright
 * core with a shorter glow tail, instead of a uniformly soft blob.
 */
export function createDotSpriteTexture(): THREE.Texture {
  const size = 96;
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
  gradient.addColorStop(0.2, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.85)");
  gradient.addColorStop(0.65, "rgba(255,255,255,0.3)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
