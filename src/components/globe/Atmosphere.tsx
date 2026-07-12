"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sphereGeometry } from "./geometry";
import {
  ATMOSPHERE_COLOR_SHIFT_AMOUNT,
  ATMOSPHERE_COLOR_SHIFT_SPEED,
  ATMOSPHERE_SCALE,
  ATMOSPHERE_SHARP_FRESNEL_POWER,
  ATMOSPHERE_SHARP_WEIGHT,
  ATMOSPHERE_SHIMMER_AMOUNT,
  ATMOSPHERE_SHIMMER_SPEED,
  ATMOSPHERE_SOFT_FRESNEL_POWER,
  ATMOSPHERE_SOFT_WEIGHT,
  GLOBE_COLORS,
} from "@/lib/constants";

// Deliberately one of the only two custom shaders in this build: a
// Fresnel term (glow that grows toward the silhouette edge, based on the
// angle between the surface normal and the view direction) has no
// built-in Three.js material. Every "atmosphere rim" effect — however
// premium the product — ultimately comes down to these same handful of
// shader lines.
const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPosition = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 colorInner;
  uniform vec3 colorOuter;
  uniform float intensity;
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float facing = abs(dot(vNormal, viewDir));

    // Two Fresnel terms, not one: a wide soft falloff (the halo) plus a
    // much tighter one (the crisp bright limb) — two visually distinct
    // effects layered together, instead of a single blended gradient.
    float fresnelSoft = pow(1.0 - facing, ${ATMOSPHERE_SOFT_FRESNEL_POWER.toFixed(2)});
    float fresnelSharp = pow(1.0 - facing, ${ATMOSPHERE_SHARP_FRESNEL_POWER.toFixed(2)});

    // Slow drift in the cyan/purple mix point — a static gradient reads
    // as a fixed painted material; nudging it over time is what makes
    // the shell feel like it's actually alive.
    float shift = ${ATMOSPHERE_COLOR_SHIFT_AMOUNT.toFixed(4)} * sin(uTime * ${ATMOSPHERE_COLOR_SHIFT_SPEED.toFixed(4)});
    vec3 color = mix(colorInner, colorOuter, clamp(fresnelSoft + shift, 0.0, 1.0));

    // Subtle overall shimmer, its own independent frequency from the
    // color-shift drift above so the two never lock into one visible
    // combined pulse — small enough to read as "alive," not a strobe.
    float shimmer = 1.0 + ${ATMOSPHERE_SHIMMER_AMOUNT.toFixed(4)} * sin(uTime * ${ATMOSPHERE_SHIMMER_SPEED.toFixed(4)});

    // Clamped to 1.0 *before* the shimmer/intensity multiply: the sharp
    // term's weight is deliberately > 1 so it dominates and reaches this
    // same ceiling over a narrower angular band (reads tighter/brighter)
    // without the peak itself ever exceeding what this shell already
    // topped out at — the guard against an "unrealistic bloom explosion."
    float glowShape = clamp(fresnelSoft * ${ATMOSPHERE_SOFT_WEIGHT.toFixed(2)} + fresnelSharp * ${ATMOSPHERE_SHARP_WEIGHT.toFixed(2)}, 0.0, 1.0);

    gl_FragColor = vec4(color, glowShape * shimmer * intensity);
  }
`;

/** Thin, view-dependent rim glow wrapping the core in a cyan-to-purple halo. */
export default function Atmosphere() {
  // Plain mutable object, not React state — bound as the shader's `uTime`
  // uniform once at compile time (see the material below); mutating
  // `.value` per frame is picked up by Three's uniform diffing with no
  // re-render, same pattern as DotLayer's shimmer.
  const timeUniform = useMemo(() => ({ value: 0 }), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          colorInner: { value: new THREE.Color(GLOBE_COLORS.atmosphereInner) },
          colorOuter: { value: new THREE.Color(GLOBE_COLORS.atmosphereOuter) },
          // Lowered from 0.85 alongside ATMOSPHERE_SCALE/SOFT_WEIGHT in
          // constants.ts — together these are what turn a thick, solid-
          // reading purple shell into a thin holographic rim.
          intensity: { value: 0.78 },
          uTime: timeUniform,
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      }),
    [timeUniform]
  );

  useFrame((state) => {
    timeUniform.value = state.clock.elapsedTime;
  });

  return (
    <mesh
      geometry={sphereGeometry}
      material={material}
      scale={ATMOSPHERE_SCALE}
      renderOrder={3}
    />
  );
}
