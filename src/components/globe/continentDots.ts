import * as THREE from "three";
import { latLonToVector3, outwardQuaternion } from "./coordinateUtils";
import { LAND_DOT_LATLON } from "./data/landDots";
import {
  DOT_COUNT,
  DOT_HOT_FRACTION,
  DOT_HOT_RED_BOOST,
  DOT_LAYER_RADIUS_SCALE,
  DOT_MAX_BRIGHTNESS,
  DOT_MAX_SCALE,
  DOT_MIN_BRIGHTNESS,
  DOT_MIN_SCALE,
  GLOBE_RADIUS,
} from "@/lib/constants";

export interface ContinentDotInstance {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  color: THREE.Color;
  scale: number;
  phase: number;
}

// Evenly-strided subsample, not a random slice: lowering DOT_COUNT below
// the baked pool size thins the field uniformly across every continent
// instead of dropping whole regions (a random slice could, by chance,
// leave a continent sparse while another stays dense).
function subsampleLandPool(count: number): readonly (readonly [number, number])[] {
  const pool = LAND_DOT_LATLON;
  if (count >= pool.length) return pool;

  const stride = pool.length / count;
  const picked: (readonly [number, number])[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(pool[Math.floor(i * stride)]!);
  }
  return picked;
}

// Computed once at module load, same as every other geometry/data
// singleton in this codebase — no per-frame or per-render cost.
export const CONTINENT_DOTS: readonly ContinentDotInstance[] = subsampleLandPool(DOT_COUNT).map(
  ([lat, lon]) => {
    const position = latLonToVector3(lat, lon, GLOBE_RADIUS * DOT_LAYER_RADIUS_SCALE);
    const quaternion = outwardQuaternion(position.clone().normalize());

    const brightness = DOT_MIN_BRIGHTNESS + Math.random() * (DOT_MAX_BRIGHTNESS - DOT_MIN_BRIGHTNESS);
    const isHot = Math.random() < DOT_HOT_FRACTION;
    const color = new THREE.Color(
      isHot ? Math.min(brightness * DOT_HOT_RED_BOOST, 1) : brightness,
      brightness,
      brightness
    );

    // Brighter dots baked slightly larger — reinforces brightness
    // variance as "some points more prominent" instead of a uniform
    // field of identically-sized dots.
    const brightnessT = (brightness - DOT_MIN_BRIGHTNESS) / (DOT_MAX_BRIGHTNESS - DOT_MIN_BRIGHTNESS);
    const scale = DOT_MIN_SCALE + brightnessT * (DOT_MAX_SCALE - DOT_MIN_SCALE);

    return { position, quaternion, color, scale, phase: Math.random() * Math.PI * 2 };
  }
);
