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
  uniform vec3 colorEdge;
  uniform float intensity;
  uniform float uTime;

  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float facing = abs(dot(vNormal, viewDir));

    // Two Fresnel terms, not one: a wide-ish soft falloff (a subtle
    // purple transition band just inside the true edge) plus a much
    // tighter one (the bright cyan hairline right at the silhouette) —
    // two visually distinct effects layered together, instead of a
    // single blended gradient. Both powers are high enough that neither
    // term is meaningfully non-zero until close to facing = 0: this is
    // what keeps the whole effect a thin rim instead of a glow that
    // washes across the visible face of the sphere.
    float fresnelSoft = pow(1.0 - facing, ${ATMOSPHERE_SOFT_FRESNEL_POWER.toFixed(2)});
    float fresnelSharp = pow(1.0 - facing, ${ATMOSPHERE_SHARP_FRESNEL_POWER.toFixed(2)});

    // Slow drift in the transition band's mix point — a static gradient
    // reads as a fixed painted material; nudging it over time is what
    // makes the rim feel like energy rather than glass.
    float shift = ${ATMOSPHERE_COLOR_SHIFT_AMOUNT.toFixed(4)} * sin(uTime * ${ATMOSPHERE_COLOR_SHIFT_SPEED.toFixed(4)});

    // Layered, not a single lerp: start from the (almost never visible —
    // see glowShape below) inner tone, blend in the subtle purple
    // transition across the soft term's band, then lay the bright cyan
    // edge on top driven by the much narrower sharp term. This ordering
    // is what puts cyan at the true silhouette and purple only in a thin
    // band just inside it, instead of the reverse.
    vec3 color = mix(colorInner, colorOuter, clamp(fresnelSoft + shift, 0.0, 1.0));
    color = mix(color, colorEdge, clamp(fresnelSharp, 0.0, 1.0));

    // Subtle overall shimmer, its own independent frequency from the
    // color-shift drift above so the two never lock into one visible
    // combined pulse — small enough to read as "alive," not a strobe.
    float shimmer = 1.0 + ${ATMOSPHERE_SHIMMER_AMOUNT.toFixed(4)} * sin(uTime * ${ATMOSPHERE_SHIMMER_SPEED.toFixed(4)});

    // Clamped to 1.0 *before* the shimmer/intensity multiply. At
    // facing = 1 (dead center of the visible disk) both Fresnel terms are
    // exactly 0, so glowShape — and therefore alpha — is exactly 0: the
    // center is genuinely invisible, not just dim. The sharp term's much
    // higher weight is what lets it dominate and punch through to this
    // same ceiling over its far narrower angular band, reading as a
    // bright hairline rather than a wide glow.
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
          colorEdge: { value: new THREE.Color(GLOBE_COLORS.atmosphereEdge) },
          // Raised from 0.78: coverage area shrank a lot (see the far
          // higher Fresnel powers in constants.ts), so the rim needs more
          // peak brightness to read as energetic rather than fainter
          // overall — this is what keeps "thin" from also meaning "weak."
          intensity: { value: 0.95 },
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
