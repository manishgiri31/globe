"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { sphereGeometry } from "./geometry";
import { ATMOSPHERE_SCALE, GLOBE_COLORS } from "@/lib/constants";

// Deliberately the one custom shader in this build: a Fresnel term (glow
// that grows toward the silhouette edge, based on the angle between the
// surface normal and the view direction) has no built-in Three.js
// material. Every "atmosphere rim" effect — however premium the product —
// ultimately comes down to these same handful of shader lines.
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

  varying vec3 vNormal;
  varying vec3 vViewPosition;

  void main() {
    vec3 viewDir = normalize(vViewPosition);
    float fresnel = pow(1.0 - abs(dot(vNormal, viewDir)), 3.0);
    vec3 color = mix(colorInner, colorOuter, fresnel);
    gl_FragColor = vec4(color, fresnel * intensity);
  }
`;

/** Thin, view-dependent rim glow wrapping the core in a cyan-to-purple halo. */
export default function Atmosphere() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          colorInner: { value: new THREE.Color(GLOBE_COLORS.atmosphereInner) },
          colorOuter: { value: new THREE.Color(GLOBE_COLORS.atmosphereOuter) },
          intensity: { value: 0.85 },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  return (
    <mesh
      geometry={sphereGeometry}
      material={material}
      scale={ATMOSPHERE_SCALE}
      renderOrder={3}
    />
  );
}
