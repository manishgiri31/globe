import type { MarkerDatum } from "@/lib/markerData";
import styles from "./popup.module.css";

// Placeholder telemetry: identical for every marker for now. Swapping
// this for real per-marker data later doesn't touch Popup.tsx or
// PopupState at all — see the "future extensibility" write-up.
const DUMMY_STATS = {
  status: "LIVE",
  users: "1.2K",
  connection: "98%",
  latency: "21 ms",
} as const;

interface PopupContentProps {
  marker: MarkerDatum;
}

// Presentation-only formatting of the same lat/lon already carried by
// MarkerDatum (used elsewhere for 3D placement) — no new data plumbing.
function formatCoords(lat: number, lon: number): string {
  const latHemisphere = lat >= 0 ? "N" : "S";
  const lonHemisphere = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${latHemisphere}, ${Math.abs(lon).toFixed(2)}°${lonHemisphere}`;
}

/**
 * Pure presentation: given a marker, render its info card. No animation,
 * no positioning, no context — Popup.tsx owns all of that (unchanged).
 * Rendering and data are kept apart so this component could be reused (a
 * list view, a share card, tests) without dragging the popup's lifecycle
 * along.
 *
 * The thumbnail is a procedural CSS gradient + grid, not an image asset —
 * consistent with every other visual in this app (dots, glows, textures
 * are all canvas/CSS-generated, never photos), so "thumbnail image"
 * doesn't mean introducing the app's first external asset dependency.
 */
export default function PopupContent({ marker }: PopupContentProps) {
  return (
    <div className={styles.body}>
      <div className={styles.thumbnail}>
        <div className={styles.thumbnailGrid} />
        <div className={styles.thumbnailPin} />
      </div>
      <div className={styles.header}>
        <div className={styles.locationBlock}>
          <span className={styles.location}>{marker.name}</span>
          <span className={styles.coords}>{formatCoords(marker.lat, marker.lon)}</span>
        </div>
        <span className={styles.statusBadge}>
          <span className={styles.statusDot} />
          {DUMMY_STATS.status}
        </span>
      </div>
      <div className={styles.statsRow}>
        <div className={styles.stat}>
          <span className={styles.statLabel}>Users</span>
          <span className={styles.statValue}>{DUMMY_STATS.users}</span>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.stat}>
          <span className={styles.statLabel}>Connection</span>
          <span className={styles.statValue}>{DUMMY_STATS.connection}</span>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.stat}>
          <span className={styles.statLabel}>Latency</span>
          <span className={styles.statValue}>{DUMMY_STATS.latency}</span>
        </div>
      </div>
      <button type="button" className={styles.ctaButton}>
        View Live Feed
      </button>
    </div>
  );
}
