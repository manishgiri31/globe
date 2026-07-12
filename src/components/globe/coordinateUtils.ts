import * as THREE from "three";

/**
 * Pure geometry/math helpers for placing markers on the globe. No React,
 * no rendering — reusable anywhere a lat/lon needs to become a 3D point.
 */

const DEG_TO_RAD = Math.PI / 180;

/** Standard geographic-to-sphere conversion (+Y is the pole axis). Not
 *  called per frame — used once per marker during setup, so allocating a
 *  fresh Vector3 here is fine. */
export function latLonToVector3(lat: number, lon: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * DEG_TO_RAD;
  const theta = (lon + 180) * DEG_TO_RAD;

  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

const UNIT_Z = new THREE.Vector3(0, 0, 1);

/** Quaternion that rotates local +Z to point along `normal` — "face
 *  outward from the globe." Setup-time only, like latLonToVector3. */
export function outwardQuaternion(normal: THREE.Vector3): THREE.Quaternion {
  return new THREE.Quaternion().setFromUnitVectors(UNIT_Z, normal);
}

/**
 * How much a marker on a rotating globe should be visible from the
 * camera's current position — 0 on the far side, 1 facing the camera,
 * smoothly interpolated across the horizon in between. Depth-buffer
 * occlusion isn't used for this (the four globe layers all run with
 * depthWrite: false to avoid the z-fighting a paper-thin shell gap causes
 * at this camera distance — see Globe.tsx), so markers need their own
 * visibility test instead of relying on the depth test to hide them on
 * the far side.
 *
 * `localNormal` is the marker's outward direction in the globe group's
 * *unrotated* local space; `groupRotationY` is that group's current
 * rotation.y. Only a Y-axis rotation is applied (that's the only
 * transform GlobeGroup ever has), so the world-space normal is derived
 * with a plain 2D rotation instead of a full matrix multiply. Pure scalar
 * math, no allocations — safe to call every frame per marker.
 */
export function computeHorizonFade(
  localNormal: THREE.Vector3,
  groupRotationY: number,
  cameraPosition: THREE.Vector3,
  fadeStart: number,
  fadeEnd: number
): number {
  const cos = Math.cos(groupRotationY);
  const sin = Math.sin(groupRotationY);
  const worldX = localNormal.x * cos + localNormal.z * sin;
  const worldZ = -localNormal.x * sin + localNormal.z * cos;
  const worldY = localNormal.y;

  const camLength = cameraPosition.length();
  if (camLength === 0) return 1;

  const dot =
    (worldX * cameraPosition.x + worldY * cameraPosition.y + worldZ * cameraPosition.z) / camLength;

  const t = Math.min(Math.max((dot - fadeStart) / (fadeEnd - fadeStart), 0), 1);
  return t * t * (3 - 2 * t); // smoothstep
}

/**
 * Spherical linear interpolation between two arbitrary-length vectors:
 * interpolates direction along the great-circle arc between them and
 * magnitude linearly, rather than a straight (chord) lerp that would cut
 * through the sphere's interior. Setup-time only (arc sampling in
 * arcData.ts) — allocates freely, like latLonToVector3 above.
 */
export function slerpOnSphere(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const aLen = a.length();
  const bLen = b.length();
  const aDir = a.clone().normalize();
  const bDir = b.clone().normalize();

  const dot = THREE.MathUtils.clamp(aDir.dot(bDir), -1, 1);
  const theta = Math.acos(dot) * t;

  const relative = bDir.addScaledVector(aDir, -dot);
  if (relative.lengthSq() > 1e-10) relative.normalize();

  const direction = aDir.multiplyScalar(Math.cos(theta)).addScaledVector(relative, Math.sin(theta));
  return direction.multiplyScalar(aLen + (bLen - aLen) * t);
}

export interface PopupPlacement {
  vertical: "above" | "below";
  horizontal: "left" | "center" | "right";
}

// Matches popup.module.css's --panel width/height budget closely enough
// for a placement decision — doesn't need to be exact, just conservative
// enough that a fixed-fraction threshold (which ignores viewport size
// entirely) can't let the panel clip on a narrow phone screen the way it
// did before this accounted for actual pixel geometry.
//
// Height raised from 180 to 320 for the thumbnail + CTA button added to
// PopupContent.tsx's card — a taller estimate makes the "should this
// open below instead of above" check trigger sooner, which is the safe
// direction to be wrong in (a little extra headroom vs. an actual clip).
const ESTIMATED_PANEL_WIDTH = 320;
const ESTIMATED_PANEL_HEIGHT = 320;
const VIEWPORT_MARGIN = 16;

/**
 * Which side of the marker its popup should open on, given the marker's
 * screen position at the moment it was clicked — computed once (a click
 * is a discrete event, not a per-frame concern) so the popup never opens
 * clipped off an edge of the viewport. `ndcX`/`ndcY` are normalized
 * device coordinates (-1..1, Three.js convention: +Y is up); `viewportWidth`/
 * `viewportHeight` are the canvas's current CSS pixel size.
 *
 * Deliberately pixel-aware rather than a fixed screen-fraction threshold:
 * a marker at 75% across a 1280px desktop viewport has ~320px of room to
 * its right — plenty for a centered panel. The same 75% on a 390px phone
 * viewport leaves under 100px, not enough, and a fraction-only threshold
 * (e.g. "flip past 78%") would still center the panel and let it clip.
 */
export function computePopupPlacement(
  ndcX: number,
  ndcY: number,
  viewportWidth: number,
  viewportHeight: number
): PopupPlacement {
  const screenX = ((ndcX + 1) / 2) * viewportWidth;
  const screenY = ((1 - ndcY) / 2) * viewportHeight;
  const halfPanel = ESTIMATED_PANEL_WIDTH / 2;

  let horizontal: PopupPlacement["horizontal"] = "center";
  if (screenX - halfPanel < VIEWPORT_MARGIN) {
    horizontal = "left";
  } else if (screenX + halfPanel > viewportWidth - VIEWPORT_MARGIN) {
    horizontal = "right";
  }

  const vertical: PopupPlacement["vertical"] =
    screenY - ESTIMATED_PANEL_HEIGHT - VIEWPORT_MARGIN < 0 ? "below" : "above";

  return { vertical, horizontal };
}
