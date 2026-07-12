"use client";

import { useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { MARKER_DATA } from "@/lib/markerData";
import type { MarkerDatum } from "@/lib/markerData";
import { computeHorizonFade, latLonToVector3, outwardQuaternion } from "./coordinateUtils";
import { createMarkerGlowTexture, createMarkerHaloTexture, createRippleRingTexture } from "./markerTextures";
import Marker from "./Marker";
import Popup from "@/components/popup/Popup";
import { usePopupState } from "@/components/popup/PopupState";
import {
  GLOBE_COLORS,
  GLOBE_RADIUS,
  MARKER_FADE_END,
  MARKER_FADE_START,
  MARKER_HIDE_THRESHOLD,
  MARKER_RADIUS_SCALE,
  MARKER_SELECT_RING_BOOST,
  POPUP_ANCHOR_EASE_RATE,
  RIPPLE_CYCLE_DURATION,
  RIPPLE_END_SCALE,
  RIPPLE_MAX_BRIGHTNESS,
  RIPPLE_PHASE_OFFSETS,
  RIPPLE_START_SCALE,
} from "@/lib/constants";

interface MarkerLayerProps {
  rotationGroupRef: MutableRefObject<THREE.Group | null>;
}

// Unit plane, reused by every ripple-ring instance — one geometry, scaled
// per instance rather than one geometry per marker.
const ringGeometry = new THREE.PlaneGeometry(1, 1);

// Scratch objects for the ripple instance-matrix/color loop below: created
// once at module scope and mutated every frame instead of allocated per
// frame per instance. Marker position/quaternion are fixed (read, never
// written here), so only scale needs a scratch — compose() only reads
// its position/quaternion arguments.
const _scratchScale = new THREE.Vector3();
const _scratchMatrix = new THREE.Matrix4();
const _scratchColor = new THREE.Color();

interface PreparedMarker {
  data: MarkerDatum;
  position: THREE.Vector3;
  normal: THREE.Vector3;
  quaternion: THREE.Quaternion;
  phaseOffset: number;
}

/**
 * Composes the 4 city markers, owns the one shared InstancedMesh that
 * drives all 4 ripple rings, and hosts the popup's 3D anchor.
 *
 * The popup anchor is a single <group> whose position eases toward
 * whichever marker is selected (read from PopupState, not a prop) —
 * Popup.tsx itself never needs to know where anything is in 3D space; it
 * just renders as this group's child and lets drei's Html do the
 * projection. Nesting the anchor inside this same rotating parent (like
 * every marker) is what keeps it glued to the globe's spin for free.
 *
 * The ripple InstancedMesh is the genuine InstancedMesh use case here: 4
 * non-interactive, identically-behaved (aside from a time offset)
 * repeats of one shape. Markers themselves are deliberately *not*
 * instanced — each needs its own click/hover handling, and separating 4
 * draw calls buys nothing at this count.
 */
export default function MarkerLayer({ rotationGroupRef }: MarkerLayerProps) {
  const { selectedMarker, close } = usePopupState();

  const glowTexture = useMemo(() => createMarkerGlowTexture(), []);
  const haloTexture = useMemo(() => createMarkerHaloTexture(), []);
  const ringTexture = useMemo(() => createRippleRingTexture(), []);

  const ringMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: ringTexture,
        color: GLOBE_COLORS.marker,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [ringTexture]
  );

  const markers: PreparedMarker[] = useMemo(() => {
    const surfaceRadius = GLOBE_RADIUS * MARKER_RADIUS_SCALE;
    return MARKER_DATA.map((data, index) => {
      const position = latLonToVector3(data.lat, data.lon, surfaceRadius);
      const normal = position.clone().normalize();
      return {
        data,
        position,
        normal,
        quaternion: outwardQuaternion(normal),
        phaseOffset: index * 2.1,
      };
    });
  }, []);

  const ringsRef = useRef<THREE.InstancedMesh>(null);
  const popupAnchorRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const rings = ringsRef.current;
    const rotationGroup = rotationGroupRef.current;
    if (!rings || !rotationGroup) return;

    const elapsed = state.clock.elapsedTime;

    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i]!;
      const fade = computeHorizonFade(
        marker.normal,
        rotationGroup.rotation.y,
        state.camera.position,
        MARKER_FADE_START,
        MARKER_FADE_END
      );

      // The popup can't rely on depth-buffer occlusion any more than the
      // markers themselves can (see computeHorizonFade) — if its marker
      // rotates to the far side while open, close it rather than let it
      // sit anchored to a point that's no longer visible.
      if (selectedMarker && marker.data.id === selectedMarker.id && fade < MARKER_HIDE_THRESHOLD) {
        close();
      }

      if (fade < MARKER_HIDE_THRESHOLD) {
        _scratchScale.setScalar(0);
        _scratchMatrix.compose(marker.position, marker.quaternion, _scratchScale);
        rings.setMatrixAt(i, _scratchMatrix);
        continue;
      }

      const cycleT = ((elapsed + RIPPLE_PHASE_OFFSETS[i]!) % RIPPLE_CYCLE_DURATION) / RIPPLE_CYCLE_DURATION;
      const ringScale = RIPPLE_START_SCALE + (RIPPLE_END_SCALE - RIPPLE_START_SCALE) * cycleT;
      const ringFade = (1 - cycleT) * (1 - cycleT);

      _scratchScale.setScalar(ringScale);
      _scratchMatrix.compose(marker.position, marker.quaternion, _scratchScale);
      rings.setMatrixAt(i, _scratchMatrix);

      // The selected marker's ring reads brighter — a sustained cue that
      // survives even if the marker sprite itself is dim from the
      // horizon fade, mirroring the same selectionAmount boost Marker.tsx
      // applies to the sprite (see MARKER_SELECT_RING_BOOST).
      const ringBrightness =
        selectedMarker && marker.data.id === selectedMarker.id
          ? RIPPLE_MAX_BRIGHTNESS * MARKER_SELECT_RING_BOOST
          : RIPPLE_MAX_BRIGHTNESS;
      _scratchColor.set(GLOBE_COLORS.marker).multiplyScalar(ringFade * fade * ringBrightness);
      rings.setColorAt(i, _scratchColor);
    }

    rings.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;

    // Ease the popup anchor toward the selected marker's (local, fixed)
    // position — a THREE.js object mutation, not a DOM/React update, so
    // this runs every frame same as everything else in this loop.
    if (selectedMarker && popupAnchorRef.current) {
      const target = markers.find((m) => m.data.id === selectedMarker.id);
      if (target) {
        const t = 1 - Math.exp(-POPUP_ANCHOR_EASE_RATE * delta);
        popupAnchorRef.current.position.lerp(target.position, t);
      }
    }
  });

  return (
    <>
      {markers.map((marker) => (
        <Marker
          key={marker.data.id}
          data={marker.data}
          position={marker.position}
          quaternion={marker.quaternion}
          phaseOffset={marker.phaseOffset}
          glowTexture={glowTexture}
          haloTexture={haloTexture}
          rotationGroupRef={rotationGroupRef}
        />
      ))}
      <instancedMesh
        ref={ringsRef}
        args={[ringGeometry, ringMaterial, markers.length]}
        renderOrder={4}
      />
      <group ref={popupAnchorRef}>
        <Popup />
      </group>
    </>
  );
}
