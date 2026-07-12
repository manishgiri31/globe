"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { sphereGeometry } from "./geometry";
import { GLOBE_COLORS } from "@/lib/constants";

/**
 * The core mass of the globe: a dark, glassy, physically-lit sphere.
 * Left un-opinionated about tone mapping (unlike the neon layers) so it
 * responds to scene lights like a real rendered object, not a flat graphic.
 */
export default function Globe() {
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: GLOBE_COLORS.core,
        emissive: GLOBE_COLORS.coreEmissive,
        emissiveIntensity: 0.18,
        roughness: 0.35,
        metalness: 0.15,
        // Clearcoat raised slightly and its own roughness lowered
        // (0.6/0.25 -> 0.72/0.16): a tighter, glossier topcoat is what
        // turns the retuned key light (see SCENE_KEY_LIGHT_* in
        // constants.ts) into a small, crisp specular highlight instead of
        // a broad soft sheen — the actual mechanism behind "reflections"
        // reading as premium glass rather than matte plastic.
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
        transparent: true,
        opacity: 0.92,
        // The wireframe/dot/atmosphere shells sit only fractionally
        // outside this radius; at their shared distance from camera the
        // depth buffer can't reliably resolve that gap, so the core would
        // intermittently win the depth test and eat the layers above it.
        // None of the four layers need to occlude each other — they're
        // meant to blend — so depth writes are off across the board and
        // explicit renderOrder (see each component) does the back-to-front
        // compositing instead: same-origin transparent objects have no
        // reliable distance-sort order of their own to fall back on.
        depthWrite: false,
      }),
    []
  );

  return <mesh geometry={sphereGeometry} material={material} renderOrder={0} />;
}
