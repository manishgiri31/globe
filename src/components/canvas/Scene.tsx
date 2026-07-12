"use client";

import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import {
  CAMERA_CONFIG,
  SCENE_AMBIENT_COLOR,
  SCENE_AMBIENT_INTENSITY,
  SCENE_BACKGROUND_COLOR,
  SCENE_FILL_LIGHT_COLOR,
  SCENE_FILL_LIGHT_INTENSITY,
  SCENE_FILL_LIGHT_POSITION,
  SCENE_KEY_LIGHT_COLOR,
  SCENE_KEY_LIGHT_INTENSITY,
  SCENE_KEY_LIGHT_POSITION,
} from "@/lib/constants";
import GlobeGroup from "@/components/globe/GlobeGroup";
import GlobeControls from "@/components/canvas/GlobeControls";
import Starfield from "@/components/canvas/Starfield";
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
          {/* Key + fill + ambient — exactly three lights, no more (see
              constants.ts for the full reasoning behind each). No light
              here sets castShadow and this Canvas never sets `shadows`:
              with one lit object and nothing to catch a shadow, a
              shadow-map pass would be pure added GPU cost for nothing
              visible. */}
          <ambientLight intensity={SCENE_AMBIENT_INTENSITY} color={SCENE_AMBIENT_COLOR} />
          <pointLight
            position={SCENE_KEY_LIGHT_POSITION}
            intensity={SCENE_KEY_LIGHT_INTENSITY}
            color={SCENE_KEY_LIGHT_COLOR}
          />
          <pointLight
            position={SCENE_FILL_LIGHT_POSITION}
            intensity={SCENE_FILL_LIGHT_INTENSITY}
            color={SCENE_FILL_LIGHT_COLOR}
          />
          <Starfield />
          <GlobeGroup interactingRef={interactingRef} lastInteractionEndRef={lastInteractionEndRef} />
          <GlobeControls interactingRef={interactingRef} lastInteractionEndRef={lastInteractionEndRef} />
        </Canvas>
      </div>
    </PopupProvider>
  );
}
