"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { ARCS } from "./arcData";
import {
  ARC_COLOR_END,
  ARC_COLOR_START,
  ARC_LINE_RESOLUTION,
  ARC_LINE_WIDTH,
  ARC_OPACITY,
  PACKET_PULSE_AMPLITUDE,
  PACKET_PULSE_SPEED,
  PACKET_RADIUS,
} from "@/lib/constants";

// Scratch objects for the per-frame packet-matrix loop — module scope,
// mutated in place every frame, never allocated per packet or per frame.
const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _identityQuaternion = new THREE.Quaternion(); // packets are spheres, no orientation needed

interface FlatPacket {
  curve: THREE.CatmullRomCurve3;
  duration: number;
  phase: number;
}

/**
 * Great-circle-ish connection arcs between every pair of city markers,
 * plus small glowing "packets" traveling along them — the globe's
 * "network traffic" layer. Mounted inside GlobeGroup (see GlobeGroup.tsx)
 * so it rotates rigidly with the globe, the same way markers/dots do.
 *
 * The arcs themselves are deliberately NOT instanced: each connection has
 * a genuinely different curve shape, and instancing is for repeated
 * *identical* geometry with varying transforms, not uniquely-shaped
 * curves. Instead every arc's shares one draw call anyway, the same way
 * Wireframe.tsx already does for its geodesic mesh: all curves' sampled
 * points are flattened into one segments-mode fat line, built once in the
 * useMemo below and never rebuilt per frame.
 *
 * The traveling packets *are* the instancing case — many small,
 * identical, additively-blended glows differing only in position/scale —
 * a single InstancedMesh whose per-instance matrices update every frame,
 * with its geometry untouched after creation.
 */
export default function ArcLayer() {
  const { points, colors } = useMemo(() => {
    const points: [number, number, number][] = [];
    const colors: [number, number, number][] = [];
    const start = new THREE.Color(ARC_COLOR_START);
    const end = new THREE.Color(ARC_COLOR_END);
    const scratch = new THREE.Color();

    for (const arc of ARCS) {
      const curvePoints = arc.curve.getPoints(ARC_LINE_RESOLUTION);
      for (let i = 0; i < curvePoints.length - 1; i++) {
        const p0 = curvePoints[i]!;
        const p1 = curvePoints[i + 1]!;
        points.push([p0.x, p0.y, p0.z], [p1.x, p1.y, p1.z]);

        const t0 = i / (curvePoints.length - 1);
        const t1 = (i + 1) / (curvePoints.length - 1);
        colors.push(
          scratch.copy(start).lerp(end, t0).toArray() as [number, number, number],
          scratch.copy(start).lerp(end, t1).toArray() as [number, number, number]
        );
      }
    }

    return { points, colors };
  }, []);

  const packets = useMemo<FlatPacket[]>(
    () =>
      ARCS.flatMap((arc) =>
        arc.packets.map((packet) => ({
          curve: arc.curve,
          duration: packet.duration,
          phase: packet.phase,
        }))
      ),
    []
  );

  const packetGeometry = useMemo(() => new THREE.IcosahedronGeometry(PACKET_RADIUS, 1), []);
  const packetMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: ARC_COLOR_START,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );

  const packetMeshRef = useRef<THREE.InstancedMesh>(null);

  // Per-instance color is static (baked once), same as every other
  // InstancedMesh in this codebase — only the transform animates per frame.
  useLayoutEffect(() => {
    const mesh = packetMeshRef.current;
    if (!mesh) return;

    const start = new THREE.Color(ARC_COLOR_START);
    const end = new THREE.Color(ARC_COLOR_END);
    const scratch = new THREE.Color();

    packets.forEach((_, i) => {
      // Alternates tint by index so a 2-packet arc doesn't render as two
      // identical clones of the same color.
      mesh.setColorAt(i, scratch.copy(start).lerp(end, i % 2 === 0 ? 0.15 : 0.65));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [packets]);

  useFrame((state) => {
    const mesh = packetMeshRef.current;
    if (!mesh) return;
    const elapsed = state.clock.elapsedTime;

    packets.forEach((packet, i) => {
      const t = (elapsed / packet.duration + packet.phase) % 1;
      packet.curve.getPointAt(t, _position);

      const pulse = 1 + PACKET_PULSE_AMPLITUDE * Math.sin(elapsed * PACKET_PULSE_SPEED + packet.phase * 10);
      _scale.setScalar(pulse);
      _matrix.compose(_position, _identityQuaternion, _scale);
      mesh.setMatrixAt(i, _matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <Line
        points={points}
        segments
        vertexColors={colors}
        lineWidth={ARC_LINE_WIDTH}
        transparent
        opacity={ARC_OPACITY}
        depthWrite={false}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
        renderOrder={3}
      />
      <instancedMesh
        ref={packetMeshRef}
        args={[packetGeometry, packetMaterial, packets.length]}
        renderOrder={4}
      />
    </>
  );
}
