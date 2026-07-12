"use client";

import { Line } from "@react-three/drei";
import { wireframeEdgePoints } from "./geometry";
import { GLOBE_COLORS, WIREFRAME_LINE_WIDTH, WIREFRAME_OPACITY } from "@/lib/constants";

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
 *
 * Deliberately dim (see WIREFRAME_OPACITY) relative to the dots/markers/
 * arcs: this is structural scaffolding establishing the sphere's geodesic
 * shape, not the scene's focal content — it should read as present but
 * secondary, not compete with the layers that are the actual "data."
 */
export default function Wireframe() {
  return (
    <Line
      points={wireframeEdgePoints}
      segments
      color={GLOBE_COLORS.wireframe}
      lineWidth={WIREFRAME_LINE_WIDTH}
      transparent
      opacity={WIREFRAME_OPACITY}
      depthWrite={false}
      toneMapped={false}
      renderOrder={1}
    />
  );
}
