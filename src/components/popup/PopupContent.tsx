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

/**
 * Pure presentation: given a marker, render its info card. No animation,
 * no positioning, no context — Popup.tsx owns all of that. Rendering and
 * data are kept apart so this component could be reused (a list view, a
 * share card, tests) without dragging the popup's lifecycle along.
 */
export default function PopupContent({ marker }: PopupContentProps) {
  return (
    <div className={styles.body}>
      <div className={styles.header}>
        <span className={styles.location}>{marker.name}</span>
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
    </div>
  );
}
