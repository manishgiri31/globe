"use client";

import { useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { MarkerDatum } from "@/lib/markerData";
import { computeHorizonFade, computePopupPlacement } from "./coordinateUtils";
import { usePopupState } from "@/components/popup/PopupState";
import {
  GLOBE_COLORS,
  MARKER_BASE_OPACITY,
  MARKER_BASE_SCALE,
  MARKER_BREATH_AMPLITUDE,
  MARKER_BREATH_SPEED,
  MARKER_CLICK_DECAY_RATE,
  MARKER_CLICK_OPACITY_BOOST,
  MARKER_CLICK_SCALE_BOOST,
  MARKER_FADE_END,
  MARKER_FADE_START,
  MARKER_FLOAT_AMPLITUDE,
  MARKER_FLOAT_SPEED,
  MARKER_HIDE_THRESHOLD,
  MARKER_HOVER_EASE_RATE,
  MARKER_HOVER_OPACITY_BOOST,
  MARKER_HOVER_SCALE_BOOST,
  MARKER_PULSE_AMPLITUDE,
  MARKER_PULSE_SPEED,
} from "@/lib/constants";

interface MarkerProps {
  data: MarkerDatum;
  /** Fixed surface point, in the rotating globe group's local space. */
  position: THREE.Vector3;
  /** Aligns local +Z with the outward normal at `position`. */
  quaternion: THREE.Quaternion;
  /** Offsets this marker's pulse/float cycles so 4 markers don't sync up. */
  phaseOffset: number;
  /** Shared across every marker — see MarkerLayer, created exactly once. */
  glowTexture: THREE.Texture;
  /** GlobeGroup's own group, read for its current rotation.y each frame
   *  (see computeHorizonFade) — not touched, only read. */
  rotationGroupRef: MutableRefObject<THREE.Group | null>;
}

/**
 * One clickable city marker: a single additively-blended sprite (core +
 * halo baked into one gradient texture — see markerTextures.ts) whose
 * scale and material.opacity are the only things animated, all from
 * refs mutated inside useFrame. No React state, no per-frame allocation:
 * every quantity below is either a primitive number or a mutation of an
 * object (sprite.scale, sprite.position, material) that already exists.
 */
export default function Marker({
  data,
  position,
  quaternion,
  phaseOffset,
  glowTexture,
  rotationGroupRef,
}: MarkerProps) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const hoverTargetRef = useRef(0);
  const hoverAmountRef = useRef(0);
  const clickPulseRef = useRef(0);
  const { camera, size } = useThree();
  const { select } = usePopupState();

  // Direction from globe center through this marker, in the group's local
  // (unrotated) space — the input computeHorizonFade rotates by the
  // group's current rotation.y to test against the camera each frame.
  const localNormal = useMemo(() => position.clone().normalize(), [position]);

  const material = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: GLOBE_COLORS.marker,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: MARKER_BASE_OPACITY,
      }),
    [glowTexture]
  );

  useFrame((state, delta) => {
    const sprite = spriteRef.current;
    const rotationGroup = rotationGroupRef.current;
    if (!sprite || !rotationGroup) return;

    hoverAmountRef.current += (hoverTargetRef.current - hoverAmountRef.current) * Math.min(delta * MARKER_HOVER_EASE_RATE, 1);
    clickPulseRef.current = Math.max(0, clickPulseRef.current - delta * MARKER_CLICK_DECAY_RATE);

    const fade = computeHorizonFade(
      localNormal,
      rotationGroup.rotation.y,
      state.camera.position,
      MARKER_FADE_START,
      MARKER_FADE_END
    );

    if (fade < MARKER_HIDE_THRESHOLD) {
      sprite.visible = false;
      return;
    }
    sprite.visible = true;

    const elapsed = state.clock.elapsedTime;
    const pulse = 1 + MARKER_PULSE_AMPLITUDE * Math.sin(elapsed * MARKER_PULSE_SPEED + phaseOffset);
    // Local +Z is the outward direction post-quaternion — a tiny bob along it.
    sprite.position.z = MARKER_FLOAT_AMPLITUDE * Math.sin(elapsed * MARKER_FLOAT_SPEED + phaseOffset * 1.3);

    const scaleBoost =
      1 + hoverAmountRef.current * MARKER_HOVER_SCALE_BOOST + clickPulseRef.current * MARKER_CLICK_SCALE_BOOST;
    sprite.scale.setScalar(MARKER_BASE_SCALE * pulse * scaleBoost);

    // A separate, slower brightness-only breathing cycle — deliberately
    // its own frequency and phase multiplier so it never locks into
    // mechanical unison with the size pulse above.
    const breathe = 1 + MARKER_BREATH_AMPLITUDE * Math.sin(elapsed * MARKER_BREATH_SPEED + phaseOffset * 0.7);

    material.opacity =
      fade *
      breathe *
      (MARKER_BASE_OPACITY +
        hoverAmountRef.current * MARKER_HOVER_OPACITY_BOOST +
        clickPulseRef.current * MARKER_CLICK_OPACITY_BOOST);
  });

  return (
    <group position={position} quaternion={quaternion}>
      <sprite
        ref={spriteRef}
        material={material}
        renderOrder={4}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverTargetRef.current = 1;
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          hoverTargetRef.current = 0;
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          e.stopPropagation();
          clickPulseRef.current = 1;

          // One-off, event-driven — not a per-frame call, so allocating
          // a scratch vector here doesn't matter the way it would in
          // useFrame. getWorldPosition is safe at click time (unlike a
          // continuous per-frame read) since it's a discrete, human-paced
          // event, not part of the render loop.
          const sprite = spriteRef.current;
          if (!sprite) return;
          const worldPosition = new THREE.Vector3();
          sprite.getWorldPosition(worldPosition);
          const ndc = worldPosition.project(camera);
          select(data, computePopupPlacement(ndc.x, ndc.y, size.width, size.height));
        }}
      />
    </group>
  );
}
