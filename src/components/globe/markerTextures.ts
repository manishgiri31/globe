import * as THREE from "three";

/**
 * Procedural canvas textures for the marker system — no image assets, no
 * shaders. Both must be created client-side only (called lazily inside
 * useMemo, never at module scope): they touch `document`, which doesn't
 * exist during SSR's module evaluation of a "use client" component tree.
 */

/**
 * Core + halo combined into one soft radial gradient: a small hot center
 * (the "neon core") blending into an extended, softer falloff (the
 * "halo"). One texture on one sprite instead of a separate mesh per
 * glow layer.
 *
 * Retuned from the first pass: the hot pinpoint (near-1.0 alpha) now
 * covers a *smaller* fraction of the radius, while the mid/outer bands
 * carry meaningfully more alpha than before (e.g. 0.1 at r=0.6 became
 * 0.28 at r=0.45) so the halo has a floor it doesn't fall through —
 * it stays visibly present out to the edge instead of crashing to
 * near-zero by 60% radius. Shrinking the pure-white hotspot also helps
 * the tinted mid-tones read as cyan rather than getting overwhelmed by
 * an oversized all-channels-saturated core.
 */
export function createMarkerGlowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture();

  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.08, "rgba(255,255,255,0.9)");
  gradient.addColorStop(0.22, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.28)");
  gradient.addColorStop(0.7, "rgba(255,255,255,0.13)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * A large, very soft, dim aura — no hot center at all, just a wide,
 * low-peak falloff — layered behind createMarkerGlowTexture's sprite
 * (see Marker.tsx) at a bigger scale. Splitting this out from the core
 * texture is what makes "glowing core" and "outer halo" read as two
 * distinct, independently-animatable layers (the halo breathes on its
 * own slower cycle in Marker.tsx) instead of one fixed gradient.
 */
export function createMarkerHaloTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture();

  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, "rgba(255,255,255,0.4)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.22)");
  gradient.addColorStop(0.65, "rgba(255,255,255,0.1)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * A soft annular band — bright mid-radius, transparent at both the inner
 * and outer edge — for the expanding ripple ring. Kept as a texture on a
 * plain plane rather than THREE.RingGeometry so the edges stay soft
 * (glowy) instead of geometrically hard.
 *
 * Retuned from the first pass: peak band alpha cut from 0.9 to 0.55 and
 * the transition widened, so the ring itself reads as softer/gentler —
 * on top of RIPPLE_MAX_BRIGHTNESS and the smaller RIPPLE_END_SCALE in
 * constants.ts, which handle the ring's overall size/brightness budget.
 */
export function createRippleRingTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture();

  const c = size / 2;
  const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
  gradient.addColorStop(0, "rgba(255,255,255,0)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0)");
  gradient.addColorStop(0.7, "rgba(255,255,255,0.55)");
  gradient.addColorStop(0.88, "rgba(255,255,255,0.22)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}
