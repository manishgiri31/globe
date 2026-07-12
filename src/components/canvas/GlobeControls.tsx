"use client";

import type { MutableRefObject } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import {
  ORBIT_DAMPING_FACTOR,
  ORBIT_MAX_DISTANCE,
  ORBIT_MAX_POLAR_ANGLE,
  ORBIT_MIN_DISTANCE,
  ORBIT_MIN_POLAR_ANGLE,
  ORBIT_ROTATE_SPEED,
  ORBIT_ZOOM_SPEED,
} from "@/lib/constants";

interface GlobeControlsProps {
  interactingRef: MutableRefObject<boolean>;
  lastInteractionEndRef: MutableRefObject<number>;
}

/**
 * Touch-first camera rig: drag to orbit, pinch to zoom, damped release.
 *
 * autoRotate is deliberately off — idle spin now lives on GlobeGroup so it
 * can be delta-time-correct and refresh-rate-independent (see that
 * component's doc comment for the full state machine). This component's
 * only job regarding idle rotation is reporting interaction start/end
 * through two refs shared via props, not React state, so neither a drag
 * nor a release triggers a re-render. `start`/`end` fire for every
 * gesture OrbitControls handles — drag-rotate, pinch/wheel-dolly, or
 * both — so any active manipulation pauses GlobeGroup's rotation, and a
 * continuous scroll/pinch session keeps pushing the resume timer back
 * with each tick rather than resuming mid-gesture.
 */
export default function GlobeControls({ interactingRef, lastInteractionEndRef }: GlobeControlsProps) {
  const clock = useThree((state) => state.clock);

  return (
    <OrbitControls
      makeDefault
      target={[0, 0, 0]}
      // Motion — idle rotation lives on GlobeGroup now, not here
      autoRotate={false}
      enableDamping
      dampingFactor={ORBIT_DAMPING_FACTOR}
      rotateSpeed={ORBIT_ROTATE_SPEED}
      zoomSpeed={ORBIT_ZOOM_SPEED}
      // Gestures: rotate + pinch-zoom only, no panning
      enableRotate
      enableZoom
      enablePan={false}
      // Zoom clamp: stay outside the atmosphere shell, never shrink to a speck
      minDistance={ORBIT_MIN_DISTANCE}
      maxDistance={ORBIT_MAX_DISTANCE}
      // Stop short of the poles so azimuth can't hit the gimbal
      // singularity — the source of any perceived "snap" mid-drag
      minPolarAngle={ORBIT_MIN_POLAR_ANGLE}
      maxPolarAngle={ORBIT_MAX_POLAR_ANGLE}
      onStart={() => {
        interactingRef.current = true;
      }}
      onEnd={() => {
        interactingRef.current = false;
        lastInteractionEndRef.current = clock.elapsedTime;
      }}
    />
  );
}
