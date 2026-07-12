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
  MARKER_HALO_BREATH_AMPLITUDE,
  MARKER_HALO_BREATH_SPEED,
  MARKER_HALO_OPACITY,
  MARKER_HALO_SCALE,
  MARKER_HIDE_THRESHOLD,
  MARKER_HOVER_EASE_RATE,
  MARKER_HOVER_OPACITY_BOOST,
  MARKER_HOVER_SCALE_BOOST,
  MARKER_PULSE_AMPLITUDE,
  MARKER_PULSE_SPEED,
  MARKER_SELECT_EASE_RATE,
  MARKER_SELECT_OPACITY_BOOST,
  MARKER_SELECT_SCALE_BOOST,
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
  /** Shared across every marker, same lifecycle as glowTexture. */
  haloTexture: THREE.Texture;
  /** GlobeGroup's own group, read for its current rotation.y each frame
   *  (see computeHorizonFade) — not touched, only read. */
  rotationGroupRef: MutableRefObject<THREE.Group | null>;
}

/**
 * One clickable city marker, built from two additively-blended sprites
 * sharing a group: a tight "core" (createMarkerGlowTexture) and a larger,
 * dimmer "halo" (createMarkerHaloTexture) breathing on its own slower
 * cycle — splitting them is what makes the two read as independently
 * alive instead of one shape scaling uniformly. The instanced ripple ring
 * around each marker lives in MarkerLayer.tsx, not here.
 *
 * Every animated quantity (scale, opacity, position) is a ref mutated
 * inside useFrame — no React state, no per-frame allocation. Four
 * largely-independent "amounts" are eased/decayed per frame and then
 * combined into the core sprite's final scale/opacity:
 *   - hoverAmountRef:     eases toward 1 while the pointer is over it
 *   - clickPulseRef:      jumps to 1 on click, decays away (~400ms) —
 *                         the instant "tap" feedback
 *   - selectionAmountRef: eases toward 1 for as long as this marker is
 *                         PopupState's selectedMarker — sustained, unlike
 *                         the click pulse, and independent of hover
 *   - pulse/breathe:      the pre-existing idle "alive" cycles
 */
export default function Marker({
  data,
  position,
  quaternion,
  phaseOffset,
  glowTexture,
  haloTexture,
  rotationGroupRef,
}: MarkerProps) {
  const spriteRef = useRef<THREE.Sprite>(null);
  const haloSpriteRef = useRef<THREE.Sprite>(null);
  const hoverTargetRef = useRef(0);
  const hoverAmountRef = useRef(0);
  const clickPulseRef = useRef(0);
  const selectionAmountRef = useRef(0);
  const { camera, size } = useThree();
  const { select, selectedMarker } = usePopupState();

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

  const haloMaterial = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: haloTexture,
        color: GLOBE_COLORS.marker,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        opacity: MARKER_HALO_OPACITY,
      }),
    [haloTexture]
  );

  useFrame((state, delta) => {
    const sprite = spriteRef.current;
    const haloSprite = haloSpriteRef.current;
    const rotationGroup = rotationGroupRef.current;
    if (!sprite || !haloSprite || !rotationGroup) return;

    hoverAmountRef.current += (hoverTargetRef.current - hoverAmountRef.current) * Math.min(delta * MARKER_HOVER_EASE_RATE, 1);
    clickPulseRef.current = Math.max(0, clickPulseRef.current - delta * MARKER_CLICK_DECAY_RATE);

    const isSelected = selectedMarker?.id === data.id;
    selectionAmountRef.current +=
      ((isSelected ? 1 : 0) - selectionAmountRef.current) * Math.min(delta * MARKER_SELECT_EASE_RATE, 1);

    const fade = computeHorizonFade(
      localNormal,
      rotationGroup.rotation.y,
      state.camera.position,
      MARKER_FADE_START,
      MARKER_FADE_END
    );

    if (fade < MARKER_HIDE_THRESHOLD) {
      sprite.visible = false;
      haloSprite.visible = false;
      return;
    }
    sprite.visible = true;
    haloSprite.visible = true;

    const elapsed = state.clock.elapsedTime;
    const pulse = 1 + MARKER_PULSE_AMPLITUDE * Math.sin(elapsed * MARKER_PULSE_SPEED + phaseOffset);
    // Local +Z is the outward direction post-quaternion — a tiny bob along it.
    const floatZ = MARKER_FLOAT_AMPLITUDE * Math.sin(elapsed * MARKER_FLOAT_SPEED + phaseOffset * 1.3);
    sprite.position.z = floatZ;
    haloSprite.position.z = floatZ;

    const scaleBoost =
      1 +
      hoverAmountRef.current * MARKER_HOVER_SCALE_BOOST +
      clickPulseRef.current * MARKER_CLICK_SCALE_BOOST +
      selectionAmountRef.current * MARKER_SELECT_SCALE_BOOST;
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
        clickPulseRef.current * MARKER_CLICK_OPACITY_BOOST +
        selectionAmountRef.current * MARKER_SELECT_OPACITY_BOOST);

    // Halo: its own breathing cycle (slower, own phase multiplier) plus a
    // share of the same hover/selection boosts, scaled down — it should
    // read as reacting alongside the core, not just as a bigger copy of it.
    const haloBreathe =
      1 + MARKER_HALO_BREATH_AMPLITUDE * Math.sin(elapsed * MARKER_HALO_BREATH_SPEED + phaseOffset * 0.5);
    const haloScaleBoost =
      1 +
      hoverAmountRef.current * MARKER_HOVER_SCALE_BOOST * 0.5 +
      selectionAmountRef.current * MARKER_SELECT_SCALE_BOOST * 0.6;
    haloSprite.scale.setScalar(MARKER_BASE_SCALE * MARKER_HALO_SCALE * haloBreathe * haloScaleBoost);
    haloMaterial.opacity =
      fade *
      MARKER_HALO_OPACITY *
      (1 + hoverAmountRef.current * 0.3 + selectionAmountRef.current * 0.5);
  });

  return (
    <group position={position} quaternion={quaternion}>
      <sprite ref={haloSpriteRef} material={haloMaterial} renderOrder={4} />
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
