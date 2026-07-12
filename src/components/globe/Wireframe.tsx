"use client";

import { Line } from "@react-three/drei";
import { wireframeEdgePoints } from "./geometry";
import { GLOBE_COLORS } from "@/lib/constants";

/**
 * Purple neon geodesic overlay. Built on an icosahedron's unique edges
 * (not a lat/long UV-sphere) so it reads as a deliberate engineered mesh
 * rather than the "globe grid" every Three.js tutorial reaches for.
 *
 * Rendered with drei's fat-line `<Line>` (three.js's LineMaterial/Line2)
 * instead of `wireframe: true` on a mesh: native GL_LINES are clamped to
 * ~1px on most platforms and were nearly invisible against the dark core.
 * Fat lines are true screen-space pixel width and are what makes this
 * layer read as "neon" instead of scattered noise. `<Line>` memoizes its
 * own LineMaterial/LineGeometry internally, matching the create-once
 * pattern used by every other layer's material.
 */
export default function Wireframe() {
  return (
    <Line
      points={wireframeEdgePoints}
      segments
      color={GLOBE_COLORS.wireframe}
      lineWidth={1.5}
      transparent
      opacity={0.8}
      depthWrite={false}
      toneMapped={false}
      renderOrder={1}
    />
  );
}
