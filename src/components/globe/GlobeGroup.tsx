"use client";

import { useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import Globe from "./Globe";
import Wireframe from "./Wireframe";
import DotLayer from "./DotLayer";
import Atmosphere from "./Atmosphere";
import ArcLayer from "./ArcLayer";
import MarkerLayer from "./MarkerLayer";
import {
  IDLE_ROTATE_SPEED,
  IDLE_RESUME_BLEND_DURATION,
  INTERACTION_SETTLE_DELAY,
} from "@/lib/constants";

interface GlobeGroupProps {
  /** True for the whole duration of a drag/pinch. Written by GlobeControls. */
  interactingRef: MutableRefObject<boolean>;
  /** clock.elapsedTime at the most recent release. Written by GlobeControls. */
  lastInteractionEndRef: MutableRefObject<number>;
}

/**
 * Composes the four globe layers, the connection-arc network, and the
 * marker system, and drives idle
 * rotation directly — OrbitControls' own autoRotate is disabled (see
 * GlobeControls), because its frame-counted formula ties rotation speed
 * to display refresh rate. This uses useFrame's real `delta` instead, so
 * the spin is identical on a 60Hz or a 120Hz screen.
 *
 * MarkerLayer is nested *inside* this same rotating group (not a sibling
 * in Scene.tsx) so markers inherit the group's rotation rigidly through
 * the normal scene-graph parent/child transform — no per-frame tracking
 * needed to keep them glued to their city coordinates as the globe spins.
 * MarkerLayer also reads this group's own ref directly (`groupRef`) to
 * know the current rotation angle for its horizon-fade test, and hosts
 * the popup's 3D anchor — selection state comes from PopupState's
 * context, not a prop threaded through this component.
 *
 * Per-frame state machine, pure scalar math, no allocations, no React
 * state:
 *   1. interacting                              -> paused, no rotation
 *   2. released, still within INTERACTION_SETTLE_DELAY -> still paused,
 *      leaving OrbitControls' own damped coast as the only motion
 *   3. settled                                   -> ease back up to
 *      IDLE_ROTATE_SPEED over IDLE_RESUME_BLEND_DURATION (smoothstep) so
 *      the resume itself never reads as a snap
 */
export default function GlobeGroup({ interactingRef, lastInteractionEndRef }: GlobeGroupProps) {
  const groupRef = useRef<Group>(null);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group || interactingRef.current) return;

    const sinceRelease = state.clock.elapsedTime - lastInteractionEndRef.current;
    if (sinceRelease < INTERACTION_SETTLE_DELAY) return;

    const rampT = Math.min((sinceRelease - INTERACTION_SETTLE_DELAY) / IDLE_RESUME_BLEND_DURATION, 1);
    const eased = rampT * rampT * (3 - 2 * rampT); // smoothstep
    group.rotation.y += delta * IDLE_ROTATE_SPEED * eased;
  });

  return (
    <group ref={groupRef}>
      <Globe />
      <Wireframe />
      <DotLayer />
      <Atmosphere />
      <ArcLayer />
      <MarkerLayer rotationGroupRef={groupRef} />
    </group>
  );
}
