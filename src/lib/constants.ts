/** Scene-wide constants shared between the canvas and any future UI overlays. */

export const SCENE_BACKGROUND_COLOR = "#0A0A1A";

export const CAMERA_CONFIG = {
  fov: 45,
  near: 0.1,
  far: 100,
  position: [0, 0, 5] as [number, number, number],
};

/** Globe geometry, palette, and motion tuning — shared by every layer so
 *  there is one place to retune the look. */
export const GLOBE_RADIUS = 1.4;

// Kept modest on purpose: triangle count is not the bottleneck for this
// design (see Atmosphere/DotLayer notes) but mobile GPUs still pay for
// every vertex across four stacked, alpha-blended layers.
export const GLOBE_SEGMENTS = { width: 48, height: 48 } as const;

// Icosahedron subdivision level for the wireframe overlay. Level 1 gives
// bold, clearly-legible geodesic facets (Buckminster-dome read) instead of
// a fine mesh whose individual single-pixel edges wash out at a distance.
export const WIREFRAME_DETAIL = 1;

export const DOT_COUNT = 2200;
export const DOT_SIZE = 0.045;
// Dots sit just outside the core surface so they read as sitting "on" it
// rather than coincident with it (all four layers use depthWrite: false
// and explicit renderOrder, so this isn't guarding against z-fighting).
export const DOT_LAYER_RADIUS_SCALE = 1.012;

export const ATMOSPHERE_SCALE = 1.1;

/** Camera/OrbitControls tuning — see GlobeControls.tsx for how each is used. */

// Lower than OrbitControls' default of 1 for both: a full-width drag/pinch
// should feel deliberate, not twitchy, on a small high-density touchscreen.
export const ORBIT_ROTATE_SPEED = 0.6;
export const ORBIT_ZOOM_SPEED = 0.6;

// Higher than the default 0.05 so a flick's coast-to-stop reads as a
// quick, confident settle rather than a long drifting float.
export const ORBIT_DAMPING_FACTOR = 0.08;

// Keeps the camera from crossing through the translucent shell on zoom-in
// and from shrinking the globe to a speck on zoom-out.
export const ORBIT_MIN_DISTANCE = 2.6;
export const ORBIT_MAX_DISTANCE = 8;

// Stops just short of the poles so the azimuth can't hit the gimbal
// singularity at phi=0/π, which otherwise "snaps" the view — the likely
// culprit behind any perceived accidental snapping during a fast drag.
export const ORBIT_MIN_POLAR_ANGLE = Math.PI * 0.12;
export const ORBIT_MAX_POLAR_ANGLE = Math.PI * 0.88;

/** Idle rotation — lives on GlobeGroup itself, not OrbitControls'
 *  autoRotate (disabled in GlobeControls.tsx). Driven by useFrame's real
 *  `delta` each frame, so unlike three-stdlib's frame-counted autoRotate,
 *  this rate is identical on a 60Hz or a 120Hz display. */

// Radians/second; a full rotation takes ~100s — slow enough to read as
// "idle presentation," not a spinning logo.
export const IDLE_ROTATE_SPEED = 0.063;

// How long after release before idle rotation is even allowed to resume —
// long enough that OrbitControls' own damped coast has done virtually all
// of its decaying. Derived from ORBIT_DAMPING_FACTOR rather than picked by
// feel: sphericalDelta shrinks by (1 - dampingFactor) every frame, so
// after T seconds at an assumed 60fps it has decayed to
// (1-dampingFactor)^(60T) of its original size. Solving for the point
// where that residual drops below 2% gives ~0.78s at dampingFactor=0.08.
// Resuming earlier would visibly overlap two independent rotations
// (camera coast + object spin) while the camera is still noticeably moving.
const SETTLE_RESIDUAL_FRACTION = 0.02;
const ASSUMED_FPS = 60;
export const INTERACTION_SETTLE_DELAY =
  Math.log(SETTLE_RESIDUAL_FRACTION) / (ASSUMED_FPS * Math.log(1 - ORBIT_DAMPING_FACTOR));

// Once resumed, ease the rotation speed from 0 back up to
// IDLE_ROTATE_SPEED over this many seconds (smoothstep, not an instant
// jump) so the handoff itself is never a visible snap.
export const IDLE_RESUME_BLEND_DURATION = 0.7;

export const GLOBE_COLORS = {
  core: "#050814",
  coreEmissive: "#0e7490",
  wireframe: "#c084fc",
  dots: "#22d3ee",
  atmosphereInner: "#67e8f9",
  atmosphereOuter: "#a855f7",
  // Low red channel on purpose: additive blending pushes all-channel-hot
  // pixels toward white regardless of base hue, so the less headroom the
  // red channel has, the longer the result reads as cyan before clipping.
  marker: "#18e8ff",
} as const;

/** City markers — see Marker.tsx/MarkerLayer.tsx for how each is used. */

// Slightly further out than the dot layer (1.012) so markers always read
// as the topmost surface feature, never coincident with the dots.
export const MARKER_RADIUS_SCALE = 1.02;

// World-space size of the core+halo glow sprite (a fraction of GLOBE_RADIUS).
// Bumped up from the first pass (0.16) to give the enlarged halo (see
// markerTextures.ts) room to actually read at typical viewing distance,
// and it shrinks the ripple/marker size ratio for free (see RIPPLE_END_SCALE).
export const MARKER_BASE_SCALE = 0.24;

// Idle "breathing" — slow and small, per the "not exaggerated" brief.
export const MARKER_PULSE_AMPLITUDE = 0.15;
export const MARKER_PULSE_SPEED = 1.6; // rad/s

// A separate, subtler brightness-only breathing cycle (material.opacity,
// not scale) so the marker still visibly "lives" between ripples even if
// the size-pulse alone is too easy to miss. Deliberately a different
// speed from MARKER_PULSE_SPEED (and a different phase multiplier) so
// the two never lock into a mechanical-looking unison.
export const MARKER_BREATH_AMPLITUDE = 0.1;
export const MARKER_BREATH_SPEED = 1.1; // rad/s

// Outward float offset, in world units — intentionally tiny.
export const MARKER_FLOAT_AMPLITUDE = 0.015;
export const MARKER_FLOAT_SPEED = 0.8; // rad/s

// Hover/click feedback strength.
// Slightly below the first pass (0.88): leaves more headroom before the
// additive core clips all channels to white (see GLOBE_COLORS.marker).
export const MARKER_BASE_OPACITY = 0.82;
export const MARKER_HOVER_SCALE_BOOST = 0.25;
export const MARKER_HOVER_OPACITY_BOOST = 0.15;
// 1/s ease rate for the hover transition — quick but not instant.
export const MARKER_HOVER_EASE_RATE = 8;
export const MARKER_CLICK_SCALE_BOOST = 0.5;
export const MARKER_CLICK_OPACITY_BOOST = 0.3;
// 1/s linear decay rate for the click pulse. Deliberately slower than the
// first pass (was 3.5, ~286ms full decay) so the marker is still visibly
// settling for roughly as long as the popup takes to finish appearing
// (90ms animation-delay + 260ms reveal = 350ms — see popup.module.css's
// popupOpen keyframes) instead of fully settling partway through the
// popup's own reveal. The two aren't wired together explicitly; this is
// just picking a number that reads as one connected sequence rather than
// two independent, coincidentally-overlapping animations.
export const MARKER_CLICK_DECAY_RATE = 2.5;

// Ripple ring: one per marker, expanding + fading on a repeating cycle.
// End scale cut from 1.7 to 0.85 (was ~10.6x MARKER_BASE_SCALE; now ~3.5x)
// so the ring stays a local accent around the marker instead of a large,
// separate ring the marker merely sits inside.
export const RIPPLE_CYCLE_DURATION = 3.2; // seconds — "every few seconds"
export const RIPPLE_START_SCALE = 0.3;
export const RIPPLE_END_SCALE = 0.85;
// Caps peak ring brightness well under the marker's own so the ring can
// never visually outshine the thing it's supposed to be accenting.
export const RIPPLE_MAX_BRIGHTNESS = 0.5;
// Evenly spaced phase offsets so the 4 rings don't pulse in sync.
export const RIPPLE_PHASE_OFFSETS = [0, 0.25, 0.5, 0.75].map((f) => f * RIPPLE_CYCLE_DURATION);

// Horizon fade band (dot product of marker normal and camera direction):
// fully hidden at/behind fadeStart, fully visible at/past fadeEnd.
export const MARKER_FADE_START = -0.2;
export const MARKER_FADE_END = 0.05;
// Below this, skip rendering/raycasting entirely rather than draw a
// fully-transparent-but-still-hit-testable sprite.
export const MARKER_HIDE_THRESHOLD = 0.02;

/** Popup — see Popup.tsx/MarkerLayer.tsx for how each is used. */

// 1/s rate for the popup anchor easing toward whichever marker is
// selected — gives the "morph" between two markers a brief glide instead
// of an instant jump, on roughly the same timescale as the CSS open/close
// transition (see popup.module.css) for a consistent feel.
export const POPUP_ANCHOR_EASE_RATE = 12;
