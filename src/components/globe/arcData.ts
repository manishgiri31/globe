import * as THREE from "three";
import { latLonToVector3, slerpOnSphere } from "./coordinateUtils";
import { MARKER_DATA, type MarkerDatum } from "@/lib/markerData";
import {
  ARC_MAX_HEIGHT_FACTOR,
  ARC_MIN_HEIGHT_FACTOR,
  ARC_SHAPE_SAMPLES,
  GLOBE_RADIUS,
  MARKER_RADIUS_SCALE,
  PACKET_COUNT_PER_ARC,
  PACKET_MAX_DURATION,
  PACKET_MIN_DURATION,
} from "@/lib/constants";

export interface ArcPacket {
  /** Seconds for one full start-to-end traverse of the curve. */
  duration: number;
  /** 0..1 starting offset along the curve, so packets don't all launch in sync. */
  phase: number;
}

export interface ArcDatum {
  curve: THREE.CatmullRomCurve3;
  packets: ArcPacket[];
}

// Coarse slerp+bulge samples define the *shape*; wrapping them in a
// CatmullRomCurve3 gives smooth continuous evaluation for both the
// rendered line (getPoints) and the packets' arc-length-correct motion
// (getPointAt) without hand-rolling spline math.
function buildArcCurve(a: THREE.Vector3, b: THREE.Vector3): THREE.CatmullRomCurve3 {
  const angleBetween = a.clone().normalize().angleTo(b.clone().normalize());
  const heightFactor = ARC_MIN_HEIGHT_FACTOR + Math.random() * (ARC_MAX_HEIGHT_FACTOR - ARC_MIN_HEIGHT_FACTOR);
  // Farther-apart cities arch higher, like a real flight path — the
  // random heightFactor on top is what makes two similar-distance arcs
  // still look visually distinct ("varying heights" beyond just distance).
  const peakHeight = GLOBE_RADIUS * heightFactor * (angleBetween / Math.PI);

  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= ARC_SHAPE_SAMPLES; i++) {
    const t = i / ARC_SHAPE_SAMPLES;
    const point = slerpOnSphere(a, b, t);
    const bulge = Math.sin(Math.PI * t) * peakHeight; // 0 at both ends, peak at t=0.5
    point.addScaledVector(point.clone().normalize(), bulge);
    points.push(point);
  }

  return new THREE.CatmullRomCurve3(points);
}

// Every unique pair of markers, generated procedurally — add or remove a
// city in markerData.ts and the arc network follows with no changes here.
function markerPairs(): [MarkerDatum, MarkerDatum][] {
  const pairs: [MarkerDatum, MarkerDatum][] = [];
  for (let i = 0; i < MARKER_DATA.length; i++) {
    for (let j = i + 1; j < MARKER_DATA.length; j++) {
      pairs.push([MARKER_DATA[i]!, MARKER_DATA[j]!]);
    }
  }
  return pairs;
}

// Computed once at module load — same singleton pattern as every other
// geometry/data source in this codebase (geometry.ts, continentDots.ts).
export const ARCS: readonly ArcDatum[] = markerPairs().map(([from, to]) => {
  const surfaceRadius = GLOBE_RADIUS * MARKER_RADIUS_SCALE;
  const a = latLonToVector3(from.lat, from.lon, surfaceRadius);
  const b = latLonToVector3(to.lat, to.lon, surfaceRadius);

  const packets: ArcPacket[] = Array.from({ length: PACKET_COUNT_PER_ARC }, (_, i) => ({
    duration: PACKET_MIN_DURATION + Math.random() * (PACKET_MAX_DURATION - PACKET_MIN_DURATION),
    // Evenly spaced base offset (a 2-packet arc reads as a spaced-out
    // stream) plus jitter so different arcs don't all look identically
    // paced against each other either.
    phase: i / PACKET_COUNT_PER_ARC + Math.random() * 0.15,
  }));

  return { curve: buildArcCurve(a, b), packets };
});
