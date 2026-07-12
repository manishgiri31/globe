import * as THREE from "three";
import { GLOBE_RADIUS, GLOBE_SEGMENTS, WIREFRAME_DETAIL } from "@/lib/constants";

/**
 * Geometry singletons, created once at module load and shared by every
 * mesh that needs them — components attach materials/transforms, they
 * never allocate their own geometry.
 */

// Shared by Globe (core) and Atmosphere: the atmosphere renders this same
// buffer at a larger mesh scale instead of owning a second sphere.
export const sphereGeometry = new THREE.SphereGeometry(
  GLOBE_RADIUS,
  GLOBE_SEGMENTS.width,
  GLOBE_SEGMENTS.height
);

// An icosahedron subdivision draws as an engineered geodesic mesh instead
// of a lat/long grid, and stays low-poly at any subdivision level. Only
// its unique edges are kept (via EdgesGeometry) — the source mesh itself
// is never rendered.
const icosahedron = new THREE.IcosahedronGeometry(GLOBE_RADIUS * 1.002, WIREFRAME_DETAIL);
const wireframeEdges = new THREE.EdgesGeometry(icosahedron);
const edgePositions = wireframeEdges.getAttribute("position").array;

// Flattened to [x, y, z] triples; consecutive pairs (0-1, 2-3, ...) are the
// independent segments drei's fat-line <Line segments> expects. Plain
// `wireframe: true` + native GL_LINES was tried first and rejected: line
// width is clamped to ~1px on most platforms/ANGLE, so it read as
// scattered sparkle at vertices instead of a visible mesh.
export const wireframeEdgePoints: [number, number, number][] = [];
for (let i = 0; i < edgePositions.length; i += 3) {
  wireframeEdgePoints.push([edgePositions[i]!, edgePositions[i + 1]!, edgePositions[i + 2]!]);
}

// Continent-shaped dot placement (baked land/ocean data, InstancedMesh)
// lives in ./continentDots.ts + ./data/landDots.ts, not here — this file
// stays limited to the two shared, non-geographic shell geometries above.
