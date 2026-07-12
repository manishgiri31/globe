"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createDotSpriteTexture } from "@/components/globe/dotSprite";
import {
  STARFIELD_COUNT,
  STARFIELD_MAX_BRIGHTNESS,
  STARFIELD_MAX_RADIUS,
  STARFIELD_MIN_BRIGHTNESS,
  STARFIELD_MIN_RADIUS,
  STARFIELD_ROTATE_SPEED,
  STARFIELD_SIZE,
} from "@/lib/constants";

// Computed once at module load — same singleton pattern as every other
// static geometry in this codebase (geometry.ts, continentDots.ts).
// Reuses DotLayer's soft circular sprite texture rather than generating
// a near-duplicate one — a star and a dot are the same visual primitive
// at a different scale/color.
function buildStarGeometry(): THREE.BufferGeometry {
  const positions = new Float32Array(STARFIELD_COUNT * 3);
  const colors = new Float32Array(STARFIELD_COUNT * 3);

  for (let i = 0; i < STARFIELD_COUNT; i++) {
    // Uniform random point on a spherical shell between the min/max
    // radius (not just "random xyz then normalize", which would bias
    // toward the corners of a cube) — standard rejection-free formula
    // via a uniform z and angle.
    const radius = STARFIELD_MIN_RADIUS + Math.random() * (STARFIELD_MAX_RADIUS - STARFIELD_MIN_RADIUS);
    const z = Math.random() * 2 - 1;
    const theta = Math.random() * Math.PI * 2;
    const ringRadius = Math.sqrt(Math.max(0, 1 - z * z));

    positions[i * 3] = Math.cos(theta) * ringRadius * radius;
    positions[i * 3 + 1] = Math.sin(theta) * ringRadius * radius;
    positions[i * 3 + 2] = z * radius;

    // Distance falloff (farther = dimmer) times a random per-star
    // variation — the combination is what reads as genuine depth rather
    // than a uniformly-lit sphere of dots.
    const distanceT = (radius - STARFIELD_MIN_RADIUS) / (STARFIELD_MAX_RADIUS - STARFIELD_MIN_RADIUS);
    const distanceFalloff = 1 - distanceT * 0.6;
    const brightness =
      (STARFIELD_MIN_BRIGHTNESS + Math.random() * (STARFIELD_MAX_BRIGHTNESS - STARFIELD_MIN_BRIGHTNESS)) *
      distanceFalloff;

    colors[i * 3] = brightness;
    colors[i * 3 + 1] = brightness;
    colors[i * 3 + 2] = brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Static background starfield: one `Points` draw call, mounted directly
 * in Scene.tsx's Canvas — a sibling of GlobeGroup, not a child of it — so
 * it never spins with the globe's own idle rotation. Its own rotation
 * here is independent and deliberately much slower (see
 * STARFIELD_ROTATE_SPEED), just enough to read as parallax over a long
 * time rather than an obvious second spinning object.
 *
 * Exists purely to fix "background lacks depth": a flat solid clear
 * color behind the globe gives the scene exactly one depth plane: the
 * globe itself. A wide shell of distance-dimmed points gives it a second,
 * distant one — the same technique real starfields in this genre of
 * visualization use, just reusing this codebase's existing "soft circular
 * sprite" texture instead of a new asset.
 */
export default function Starfield() {
  const pointsRef = useRef<THREE.Points>(null);
  const geometry = useMemo(() => buildStarGeometry(), []);
  const material = useMemo(() => {
    const map = createDotSpriteTexture();
    return new THREE.PointsMaterial({
      map,
      size: STARFIELD_SIZE,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
  }, []);

  useFrame((_state, delta) => {
    const points = pointsRef.current;
    if (!points) return;
    points.rotation.y += delta * STARFIELD_ROTATE_SPEED;
  });

  return (
    <points
      ref={pointsRef}
      geometry={geometry}
      material={material}
      renderOrder={-10}
      raycast={() => null}
    />
  );
}
