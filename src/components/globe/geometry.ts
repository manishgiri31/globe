import * as THREE from "three";
import {
  DOT_COUNT,
  DOT_LAYER_RADIUS_SCALE,
  GLOBE_RADIUS,
  GLOBE_SEGMENTS,
  WIREFRAME_DETAIL,
} from "@/lib/constants";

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

function fibonacciSpherePositions(count: number, radius: number): Float32Array {
  const positions = new Float32Array(count * 3);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const ringRadius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;

    positions[i * 3] = Math.cos(theta) * ringRadius * radius;
    positions[i * 3 + 1] = y * radius;
    positions[i * 3 + 2] = Math.sin(theta) * ringRadius * radius;
  }

  return positions;
}

// A deterministic, evenly-distributed point cloud (procedural placement,
// no imagery of any kind) rendered later as a single Points draw call.
export const dotGeometry = new THREE.BufferGeometry();
dotGeometry.setAttribute(
  "position",
  new THREE.BufferAttribute(
    fibonacciSpherePositions(DOT_COUNT, GLOBE_RADIUS * DOT_LAYER_RADIUS_SCALE),
    3
  )
);
