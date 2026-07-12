"use client";

import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { CAMERA_CONFIG, SCENE_BACKGROUND_COLOR } from "@/lib/constants";
import GlobeGroup from "@/components/globe/GlobeGroup";
import GlobeControls from "@/components/canvas/GlobeControls";
import { PopupProvider } from "@/components/popup/PopupState";

/**
 * Fullscreen R3F canvas host. dpr is capped below the usual [1, 2] because
 * the globe stacks four alpha-blended layers — on high-DPI Android glass
 * the dominant mobile cost is overdraw (blended pixels), not triangles, so
 * fill-rate is the knob that actually matters here.
 */
export default function Scene() {
  // Shared interaction state for GlobeGroup's idle-rotation state machine,
  // written imperatively by GlobeControls' onStart/onEnd. Plain refs, not
  // React state — mutating them must never trigger a re-render since
  // they're read every frame inside GlobeGroup's useFrame.
  const interactingRef = useRef(false);
  // -Infinity means "settled long ago": on first mount, before any
  // interaction has happened, idle rotation should already be at full
  // speed rather than waiting through a settle+ramp cycle meant for
  // post-interaction resume.
  const lastInteractionEndRef = useRef(-Infinity);

  return (
    <PopupProvider>
      <div className="fixed inset-0 h-dvh w-dvw touch-none">
        <Canvas dpr={[1, 1.5]} gl={{ antialias: true }}>
          <color attach="background" args={[SCENE_BACKGROUND_COLOR]} />
          <PerspectiveCamera
            makeDefault
            fov={CAMERA_CONFIG.fov}
            near={CAMERA_CONFIG.near}
            far={CAMERA_CONFIG.far}
            position={CAMERA_CONFIG.position}
          />
          <ambientLight intensity={0.35} color="#1e2340" />
          <pointLight position={[3, 2, 4]} intensity={1.4} color="#22d3ee" />
          <pointLight position={[-4, -2, -3]} intensity={0.9} color="#a855f7" />
          <GlobeGroup interactingRef={interactingRef} lastInteractionEndRef={lastInteractionEndRef} />
          <GlobeControls interactingRef={interactingRef} lastInteractionEndRef={lastInteractionEndRef} />
        </Canvas>
      </div>
    </PopupProvider>
  );
}
