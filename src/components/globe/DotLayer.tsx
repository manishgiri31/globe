"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { dotGeometry } from "./geometry";
import { createDotSpriteTexture } from "./dotSprite";
import { DOT_SIZE, GLOBE_COLORS } from "@/lib/constants";

/**
 * Cyan procedural dot matrix. The positions are a Fibonacci-sphere lattice
 * (see geometry.ts) rendered as a single `Points` draw call — thousands of
 * dots for the cost of one mesh, instead of one small sphere mesh per dot.
 */
export default function DotLayer() {
  const material = useMemo(() => {
    const map = createDotSpriteTexture();
    return new THREE.PointsMaterial({
      map,
      color: GLOBE_COLORS.dots,
      size: DOT_SIZE,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
  }, []);

  return <points geometry={dotGeometry} material={material} renderOrder={2} />;
}
