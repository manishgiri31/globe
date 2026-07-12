/** Scene-wide constants shared between the canvas and any future UI overlays. */

export const SCENE_BACKGROUND_COLOR = "#0A0A1A";

/** Globe geometry — declared before CAMERA_CONFIG/orbit tuning below since
 *  both are now derived from this radius rather than picked independently. */
export const GLOBE_RADIUS = 1.6;

// How far the atmosphere shell extends beyond the core surface, in world
// units (not a multiplier) — the single source of truth CAMERA_CONFIG's
// distance, ORBIT_MIN_DISTANCE, and Atmosphere.tsx's mesh scale all derive
// from, so "the shell's radius" only needs to change in one place.
export const ATMOSPHERE_THICKNESS = 0.07;

export const CAMERA_CONFIG = {
  fov: 45,
  near: 0.1,
  far: 100,
  // Distance is a multiple of GLOBE_RADIUS, not a fixed literal, so the
  // globe's on-screen scale stays correct if the radius ever changes.
  // 1.8x radius (down from the old fixed 4.4, ~2.75x) is what pushes the
  // globe from "distant object in a mostly-empty frame" to filling most
  // of the viewport — cinematic framing deliberately lets the sphere
  // bleed slightly past the top/bottom edge on typical desktop aspect
  // ratios rather than shrinking it to fit fully inside frame.
  position: [0, 0, GLOBE_RADIUS * 2.6] as [number, number, number],
};

/**
 * Scene lighting — see Scene.tsx for where these are consumed and the
 * top-level write-up for the full reasoning. Three lights total (one
 * ambient, two point) and deliberately no more: a fourth light would cost
 * real per-fragment shader work on Globe.tsx's MeshPhysicalMaterial (the
 * only lit surface in the scene) for a look this key+fill+ambient
 * hierarchy already covers. No light here ever sets `castShadow` and the
 * Canvas never sets `shadows` — with a single lit object and nothing else
 * for it to cast onto, a shadow-map pass would be pure GPU cost (an extra
 * render pass, PCF filtering) for zero visible benefit.
 */

// Cool, dim, and deliberately never neutral gray — even the "ambient
// fill" carries the same navy the background already uses, so the
// globe's shadow side reads as "dim, same-world" rather than a flat
// gray blocking-in tone. Lowered from the previous 0.35: less ambient
// fill means more contrast between the key and fill lights below, which
// is what actually reads as "dimensional" rather than flatly front-lit.
export const SCENE_AMBIENT_COLOR = "#1e2340";
export const SCENE_AMBIENT_INTENSITY = 0.28;

// The key light: brighter of the two, cyan to match the dot/wireframe
// palette so the globe's own specular highlight looks like it belongs
// to the same object as its neon overlays, not a separately-lit prop.
// Positioned up and to the right, slightly in front of center — the
// classic "3/4 studio key" angle — so the clearcoat highlight sits in
// the upper-right quadrant rather than dead-center (a centered highlight
// reads flat; an offset one reads like a lit, three-dimensional object).
export const SCENE_KEY_LIGHT_COLOR = "#22d3ee";
export const SCENE_KEY_LIGHT_POSITION: [number, number, number] = [2.6, 3.4, 3.6];
export const SCENE_KEY_LIGHT_INTENSITY = 1.6;

// The fill/rim light: purple (the wireframe's color, so the *other* half
// of the palette also touches the lit surface), positioned opposite and
// below the key. Intentionally dimmer than before (0.9 -> 0.65) — a fill
// light this close in brightness to the key flattens the contrast the
// key is there to create; a proper fill only needs to keep the shadow
// side from going fully black, not compete with the key.
export const SCENE_FILL_LIGHT_COLOR = "#a855f7";
export const SCENE_FILL_LIGHT_POSITION: [number, number, number] = [-3.6, -1.6, -4];
export const SCENE_FILL_LIGHT_INTENSITY = 0.65;

/** Globe geometry, palette, and motion tuning — shared by every layer so
 *  there is one place to retune the look. GLOBE_RADIUS itself now lives
 *  near the top of this file (see CAMERA_CONFIG) since camera distance is
 *  derived from it and needs it declared first. */

// Kept modest on purpose: triangle count is not the bottleneck for this
// design (see Atmosphere/DotLayer notes) but mobile GPUs still pay for
// every vertex across four stacked, alpha-blended layers.
export const GLOBE_SEGMENTS = { width: 48, height: 48 } as const;

// Icosahedron subdivision level for the wireframe overlay. Level 1 gives
// bold, clearly-legible geodesic facets (Buckminster-dome read) instead of
// a fine mesh whose individual single-pixel edges wash out at a distance.
export const WIREFRAME_DETAIL = 1;

// Cut further (0.4 -> 0.22) and thinned again (1.15 -> 0.85): the
// wireframe is structural scaffolding, not the scene's focal point, and
// should now read as a secondary holographic layer sitting behind the
// dot field — never competing with it for attention.
export const WIREFRAME_OPACITY = 0.22;
export const WIREFRAME_LINE_WIDTH = 0.85;

// Upper cap on how many baked land points to render (see
// src/components/globe/data/landDots.ts + continentDots.ts) — deliberately
// set above the current baked pool size (7523) so the default is "use the
// whole pool"; lower it to thin the field uniformly for a perf budget on
// weaker devices. To raise the ceiling itself, bump CANDIDATE_COUNT in
// scripts/generate-continent-dots.mjs and rerun it.
export const DOT_COUNT = 8000;
// Tightened again from 0.04 — combined with the crisper sprite falloff in
// dotSprite.ts, this is what turns individually blurry, overlapping
// smears into distinct, well-defined points at typical viewing distance.
export const DOT_SIZE = 0.032;
// Dots sit just outside the core surface so they read as sitting "on" it
// rather than coincident with it (all four layers use depthWrite: false
// and explicit renderOrder, so this isn't guarding against z-fighting).
export const DOT_LAYER_RADIUS_SCALE = 1.012;

// Per-dot instance scale range (InstancedMesh, not PointsMaterial —
// see DotLayer.tsx): brighter dots are baked slightly larger, reinforcing
// the brightness-variance read as "some points more prominent" rather
// than a uniform field of identical dots.
export const DOT_MIN_SCALE = 0.75;
export const DOT_MAX_SCALE = 1.35;

/** Dot shimmer / brightness variation — see DotLayer.tsx for the
 *  onBeforeCompile shader that consumes these. All baked once per dot at
 *  geometry-build time (geometry.ts) or inlined as GLSL literals; nothing
 *  here is a per-frame uniform except the shimmer clock itself. */

// Per-dot brightness is baked into the `color` vertex attribute and read
// via PointsMaterial's built-in vertexColors — varied brightness (rather
// than one flat opacity for every dot) is what makes the field read as
// "populated with data" instead of a uniform, obviously-procedural grid.
export const DOT_MIN_BRIGHTNESS = 0.45;
export const DOT_MAX_BRIGHTNESS = 1.0;

// A small fraction of dots get a boosted red channel on top of their
// baked brightness — same principle as GLOBE_COLORS.marker's low red
// channel below: additive blending pushes high-red pixels toward white
// fastest, so these read as a handful of "hot" white-cyan sparkle points
// against the mostly-pure-cyan field, rather than a flat single-tone mass.
export const DOT_HOT_FRACTION = 0.08;
export const DOT_HOT_RED_BOOST = 1.8;

// Oscillates each dot's baked brightness by ±18% around its own baseline —
// "subtly" per the brief, not a strobe. Speed is deliberately irrational
// relative to other cyclic constants in this file (MARKER_PULSE_SPEED,
// RIPPLE_CYCLE_DURATION, etc.) purely so the dot field's shimmer never
// beats/syncs visibly against the marker or ripple animations.
export const DOT_SHIMMER_AMOUNT = 0.18;
export const DOT_SHIMMER_SPEED = 0.9; // rad/s

// Derived from ATMOSPHERE_THICKNESS (declared with GLOBE_RADIUS up top)
// instead of an independent literal — the mesh scale and the orbit
// minDistance margin now agree on exactly where the shell's outer surface
// sits by construction, rather than two numbers that have to be kept in
// sync by hand.
export const ATMOSPHERE_SCALE = (GLOBE_RADIUS + ATMOSPHERE_THICKNESS) / GLOBE_RADIUS;

/** Atmosphere shader tuning — see Atmosphere.tsx. A dual-Fresnel term
 *  (soft wide halo + a much tighter, brighter limb highlight) rather than
 *  one blended gradient, so the rim reads as "crisp bright ring plus a
 *  separate soft glow" instead of one uniform falloff.
 *
 *  Retuned for an "energy rim," not a "glass shell": both powers raised
 *  sharply so the glow concentrates in a thin band right at the true
 *  silhouette instead of washing across much of the visible disk (which
 *  is what a sphere's curvature does to any Fresnel term wide/low-power
 *  enough to stay bright well before the true edge). */
// Raised from 3.6: still the wider of the two terms (it's what carries
// the subtle purple transition band just inside the bright limb), but
// tightened enough that it no longer reads as a face-wide wash.
export const ATMOSPHERE_SOFT_FRESNEL_POWER = 6.5;
// Raised from 9.0: this is the whole "extremely thin rim" requirement —
// at this power the sharp term is only non-negligible within a few
// degrees of the true silhouette, which is what makes the bright cyan
// edge read as a hairline instead of a band.
export const ATMOSPHERE_SHARP_FRESNEL_POWER = 20.0;
// Lowered from 0.6: this is the purple transition layer now, not the
// shell's main fill — kept subtle on purpose so it never competes with
// the cyan edge for attention.
export const ATMOSPHERE_SOFT_WEIGHT = 0.22;
// Raised from 1.6: with the sharp term's power this high, its band is
// already extremely narrow — a higher weight makes that hairline punch
// through brighter (the "stronger silhouette glow" ask) without widening
// it, since it's still squeezed through the same clamp() as before.
export const ATMOSPHERE_SHARP_WEIGHT = 2.6;

// Slow, small drift in the cyan/purple mix point over time — enough to
// read as "alive," not an obviously animated color cycle.
export const ATMOSPHERE_COLOR_SHIFT_AMOUNT = 0.08;
export const ATMOSPHERE_COLOR_SHIFT_SPEED = 0.35; // rad/s

// Overall brightness shimmer — its own frequency (deliberately not a
// clean multiple of the color-shift speed above) so the two drifts never
// visibly lock into a single combined pulse.
export const ATMOSPHERE_SHIMMER_AMOUNT = 0.08;
export const ATMOSPHERE_SHIMMER_SPEED = 1.1; // rad/s

/** Camera/OrbitControls tuning — see GlobeControls.tsx for how each is used. */

// Lower than OrbitControls' default of 1 for both: a full-width drag/pinch
// should feel deliberate, not twitchy, on a small high-density touchscreen.
export const ORBIT_ROTATE_SPEED = 0.6;
export const ORBIT_ZOOM_SPEED = 0.6;

// Higher than the default 0.05 so a flick's coast-to-stop reads as a
// quick, confident settle rather than a long drifting float.
export const ORBIT_DAMPING_FACTOR = 0.08;

// Both derived from GLOBE_RADIUS rather than picked as independent fixed
// literals, so the zoom clamp always tracks the actual shell geometry
// instead of two numbers that can silently drift out of sync with it:
//
//   minDistance = GLOBE_RADIUS + ATMOSPHERE_THICKNESS + CAMERA_MARGIN
//
// GLOBE_RADIUS + ATMOSPHERE_THICKNESS is exactly the atmosphere shell's
// outer radius (see ATMOSPHERE_SCALE above); CAMERA_MARGIN is the only
// free parameter — a small buffer so the near plane (0.1) never clips the
// shell and pinch-zoom has a hair of room to decelerate into rather than
// hitting a hard wall exactly at the surface. This is what lets zoom-in
// stop "just outside the atmosphere" (close enough to inspect the globe)
// without ever crossing into the mesh.
const CAMERA_MARGIN = 0.15;
export const ORBIT_MIN_DISTANCE = GLOBE_RADIUS + ATMOSPHERE_THICKNESS + CAMERA_MARGIN;
// A multiple of GLOBE_RADIUS, not a fixed literal, for the same reason as
// minDistance — kept at roughly the same zoomed-out feel as before
// (was a fixed 7 against radius 1.6, a ~4.4x ratio).
export const ORBIT_MAX_DISTANCE = GLOBE_RADIUS * 4.4;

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
  // Darkened from #c084fc and no longer the sharp/bright layer in the
  // scene (see WIREFRAME_OPACITY/LINE_WIDTH below) — the wireframe reads
  // as supporting structure now, with the dot field as the primary
  // visual element.
  wireframe: "#7c3aed",
  dots: "#22d3ee",
  // The atmosphere's near-invisible base tone at the center of the disk
  // (alpha is ~0 there regardless — see Atmosphere.tsx's fragment shader
  // — so this mostly just avoids a hue mismatch on the rare pixel that
  // isn't fully zero).
  atmosphereInner: "#0e2a3d",
  // The subtle purple transition band just inside the bright edge —
  // distinct from (and now used far more sparingly than) atmosphereEdge.
  atmosphereOuter: "#a855f7",
  // The rim itself: a bright, saturated cyan distinct from the softer
  // atmosphereInner tone previously used here — this is what the sharp
  // Fresnel term (ATMOSPHERE_SHARP_*) actually renders at the silhouette.
  atmosphereEdge: "#67f5ff",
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

// Outer halo sprite (createMarkerHaloTexture) — layered behind the core
// at a larger scale with its own, slower breathing cycle so the two read
// as independently "alive" rather than one shape scaling uniformly.
export const MARKER_HALO_SCALE = 2.4;
export const MARKER_HALO_OPACITY = 0.55;
export const MARKER_HALO_BREATH_AMPLITUDE = 0.12;
export const MARKER_HALO_BREATH_SPEED = 0.7; // rad/s — slower than the core's breathing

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

// Sustained "this marker is the open popup's marker" state — distinct
// from the momentary click pulse above (which decays away in ~400ms) and
// from hover (which tracks the pointer, not the selection). Eases in/out
// the same way hover does, just keyed off PopupState's selectedMarker
// instead of pointer events, and stays at full strength for as long as
// the popup is open.
export const MARKER_SELECT_SCALE_BOOST = 0.3;
export const MARKER_SELECT_OPACITY_BOOST = 0.18;
export const MARKER_SELECT_EASE_RATE = 6;
// The selected marker's ripple ring reads brighter too (MarkerLayer.tsx),
// so the active connection is legible even when the marker sprite itself
// is momentarily faded by the horizon test.
export const MARKER_SELECT_RING_BOOST = 1.6;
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

/** Connection arcs — see arcData.ts (shape/color, computed once at module
 *  load) and ArcLayer.tsx (rendering + the traveling-packet animation). */

// Coarse control points fed into a CatmullRomCurve3 (arcData.ts) for a
// smooth shape; the curve is then resampled at ARC_LINE_RESOLUTION for
// the actual rendered line — decoupling "how many points define the
// shape" from "how many points get drawn" keeps both cheap independently.
export const ARC_SHAPE_SAMPLES = 16;
export const ARC_LINE_RESOLUTION = 48;

// Peak arc height (fraction of GLOBE_RADIUS) scales with how far apart
// the two cities are (see arcData.ts) so nearby pairs arch gently and
// antipodal-ish pairs arch more — like a real flight path, not a fixed
// dome. The random range on top is what makes "varying heights" true
// even for two arcs of similar distance.
export const ARC_MIN_HEIGHT_FACTOR = 0.15;
export const ARC_MAX_HEIGHT_FACTOR = 0.35;

// Both raised slightly (1.1 -> 1.3, 0.5 -> 0.62): with the wireframe
// dimmed above, arcs need a touch more presence to read as genuine scene
// content (the "network traffic" layer) rather than receding along with
// the structural scaffolding they were previously competing against.
export const ARC_LINE_WIDTH = 1.3;
export const ARC_OPACITY = 0.62;
// Gradient endpoints reuse the existing palette (dots=cyan, wireframe=
// purple) rather than introducing new arc-specific colors.
export const ARC_COLOR_START = GLOBE_COLORS.dots;
export const ARC_COLOR_END = GLOBE_COLORS.wireframe;

/** Traveling packets — small instanced glows that ride each arc. */

// 2 per arc (not 1): reads as a steady stream of traffic rather than a
// single blip per connection.
export const PACKET_COUNT_PER_ARC = 2;

// Random per-packet full-traverse duration — this, plus each packet's own
// random start phase (arcData.ts), is what keeps every arc's packets from
// ever visibly lining up with another arc's.
export const PACKET_MIN_DURATION = 3.5;
export const PACKET_MAX_DURATION = 7.5;

export const PACKET_RADIUS = 0.022;
// Subtle "alive" breathing on top of the travel motion — deliberately a
// faster/smaller cycle than the marker breathing constants above so the
// two never fall into visible unison.
export const PACKET_PULSE_AMPLITUDE = 0.25;
export const PACKET_PULSE_SPEED = 2.4; // rad/s

/** Popup — see Popup.tsx/MarkerLayer.tsx for how each is used. */

// 1/s rate for the popup anchor easing toward whichever marker is
// selected — gives the "morph" between two markers a brief glide instead
// of an instant jump, on roughly the same timescale as the CSS open/close
// transition (see popup.module.css) for a consistent feel.
export const POPUP_ANCHOR_EASE_RATE = 12;

/** Background starfield — see Starfield.tsx. A single static Points
 *  layer, mounted directly in the Canvas (not inside GlobeGroup, so it
 *  doesn't spin with the globe) purely to give the background a sense of
 *  depth instead of a flat solid color behind the globe. */

export const STARFIELD_COUNT = 2200;
// A wide radius band, well outside the orbit camera's max distance (7),
// so stars are never clipped by the far plane or crossed during zoom.
export const STARFIELD_MIN_RADIUS = 12;
export const STARFIELD_MAX_RADIUS = 45;
// A single base size — PointsMaterial's sizeAttenuation (perspective-
// correct, built in) already makes farther stars render smaller for
// free, so this doesn't need its own per-star size attribute the way
// DotLayer's InstancedMesh does.
export const STARFIELD_SIZE = 0.16;
// Per-star brightness IS baked per-vertex (same vertexColors technique
// as DotLayer originally used): a random variation multiplied by a
// distance falloff, so nearer stars read brighter/more prominent and
// farther ones recede — the actual depth cue, on top of what
// sizeAttenuation already contributes.
export const STARFIELD_MIN_BRIGHTNESS = 0.25;
export const STARFIELD_MAX_BRIGHTNESS = 1.0;
// Very slow, independent of the globe's own idle rotation — enough to
// read as parallax over a long time, never as an obvious spin.
export const STARFIELD_ROTATE_SPEED = 0.004; // rad/s
