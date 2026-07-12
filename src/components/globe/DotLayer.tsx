"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CONTINENT_DOTS } from "./continentDots";
import { createDotSpriteTexture } from "./dotSprite";
import { DOT_SHIMMER_AMOUNT, DOT_SHIMMER_SPEED, DOT_SIZE, GLOBE_COLORS } from "@/lib/constants";

// Scratch objects for the one-time instance-matrix loop below — module
// scope, mutated in place, never allocated per instance or per frame.
const _matrix = new THREE.Matrix4();
const _scale = new THREE.Vector3();

/**
 * Continent-shaped dot field: one `InstancedMesh` (one draw call) whose
 * per-instance positions come from a GeoJSON-derived, land-masked point
 * pool (see continentDots.ts / data/landDots.ts) instead of a uniform
 * Fibonacci sphere — this is what makes Africa/Europe/Asia/the Americas/
 * Australia legible instead of an abstract dot ball.
 *
 * Each instance is a small camera-agnostic circle (not a billboarded
 * sprite): InstancedMesh instances don't auto-face the camera the way
 * `Points`/`Sprite` do, so every dot is oriented via `outwardQuaternion`
 * (continentDots.ts) to lie tangent to the sphere, facing radially
 * outward. `side: DoubleSide` covers the far hemisphere, where a dot's
 * front face points away from the camera — this globe's four core layers
 * already render without depth-writing (see Globe.tsx), so there's no
 * occlusion to rely on there either way.
 *
 * Brightness variance, per-dot scale, and the shimmer shader are the same
 * techniques (and the same onBeforeCompile anchor) as the previous
 * Points-based version — only the instancing mechanism changed.
 */
export default function DotLayer() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Plain mutable object, not React state — onBeforeCompile binds this
  // exact reference as the shader's `uTime` uniform once at compile time;
  // mutating `.value` per frame is picked up by Three's uniform diffing
  // with no re-render and no geometry/material churn.
  const timeUniform = useMemo(() => ({ value: 0 }), []);

  // Radius halved from DOT_SIZE: that constant was tuned as a Points
  // `size` (diameter-like, screen-attenuated); CircleGeometry's first
  // argument is a world-space radius, so halving keeps the same apparent
  // dot size as the previous Points-based layer.
  const geometry = useMemo(() => new THREE.CircleGeometry(DOT_SIZE / 2, 12), []);

  const material = useMemo(() => {
    const map = createDotSpriteTexture();
    const mat = new THREE.MeshBasicMaterial({
      map,
      color: GLOBE_COLORS.dots,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });

    // Deliberately no `vertexColors: true` here: InstancedMesh applies
    // `instanceColor` automatically once `setColorAt` has been called
    // (see the effect below), independent of that flag. Setting it
    // anyway turned out to be actively harmful — it also enables Three's
    // regular per-*vertex* color path in the same shader chunk, which
    // multiplies in a `color` geometry attribute this mesh never
    // provides; unbound, that attribute reads as zero and silently
    // blacked out every instance. Matches the pattern already used by
    // MarkerLayer's ripple-ring InstancedMesh.
    //
    // The shimmer splice itself reuses the same onBeforeCompile anchor
    // as the previous Points-based layer — `color_vertex` is the shared
    // chunk for both the regular-vertexColors and instanceColor paths.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", "attribute float aPhase;\nuniform float uTime;\nvoid main() {")
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>\n  vColor *= 1.0 + ${DOT_SHIMMER_AMOUNT.toFixed(4)} * sin(uTime * ${DOT_SHIMMER_SPEED.toFixed(4)} + aPhase);`
        );
    };

    return mat;
  }, [timeUniform]);

  // Instance transforms/colors/phases are all static — the continent
  // field never changes shape at runtime — so this runs exactly once
  // after mount, not per frame, regardless of DOT_COUNT.
  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const phases = new Float32Array(CONTINENT_DOTS.length);

    CONTINENT_DOTS.forEach((dot, i) => {
      _scale.setScalar(dot.scale);
      _matrix.compose(dot.position, dot.quaternion, _scale);
      mesh.setMatrixAt(i, _matrix);
      mesh.setColorAt(i, dot.color);
      phases[i] = dot.phase;
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.geometry.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
  }, []);

  // The only per-frame cost this layer adds: one scalar write. Shimmer
  // math itself runs per-instance on the GPU, so this stays O(1)
  // regardless of how many continent dots are in play.
  useFrame((state) => {
    timeUniform.value = state.clock.elapsedTime;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CONTINENT_DOTS.length]}
      renderOrder={2}
    />
  );
}
