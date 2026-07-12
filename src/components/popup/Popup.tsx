"use client";

import { useEffect, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { usePopupState } from "./PopupState";
import PopupContent from "./PopupContent";
import type { MarkerDatum } from "@/lib/markerData";
import type { PopupPlacement } from "@/components/globe/coordinateUtils";
import styles from "./popup.module.css";

const EXIT_DURATION_MS = 200;

interface DisplayedPopup {
  marker: MarkerDatum;
  placement: PopupPlacement;
}

/**
 * DOM overlay for the currently-selected marker, rendered via drei's
 * Html so it can track a live 3D anchor (the <group> this is nested in —
 * see MarkerLayer, which eases that group's position toward whichever
 * marker is selected).
 *
 * Mount lifecycle is deliberately local to this component, not
 * PopupState: `displayed` keeps showing the last non-null marker for
 * EXIT_DURATION_MS after selection clears, so the close transition has
 * something to animate. Switching from marker A to marker B never hits
 * that path at all — `selectedMarker` goes straight from A to B without
 * passing through null, so `displayed` updates in place and the panel
 * never leaves data-phase="open". That's the whole mechanism behind
 * "morphs without disappearing first."
 */
export default function Popup() {
  const { selectedMarker, placement, close, justSelectedRef } = usePopupState();
  const [displayed, setDisplayed] = useState<DisplayedPopup | null>(null);
  const [phase, setPhase] = useState<"open" | "closing">("open");
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedMarker) {
      setDisplayed({ marker: selectedMarker, placement });
      setPhase("open");
      return;
    }
    if (displayed) {
      setPhase("closing");
      const timeout = setTimeout(() => setDisplayed(null), EXIT_DURATION_MS);
      return () => clearTimeout(timeout);
    }
    // `displayed` intentionally excluded: it's a lagging mirror of
    // selectedMarker, not an independent trigger for this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMarker, placement]);

  useEffect(() => {
    if (phase !== "open") return;

    function handleClick(event: MouseEvent) {
      if (justSelectedRef.current) {
        justSelectedRef.current = false;
        return;
      }
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        close();
      }
    }

    // "click", not "pointerdown": a drag that ends outside the popup
    // never fires a click, so rotating the globe can't accidentally
    // close it — only a genuine tap/click outside does.
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, [phase, close, justSelectedRef]);

  if (!displayed) return null;

  return (
    <Html>
      <div
        ref={panelRef}
        className={styles.panel}
        data-phase={phase}
        data-vertical={displayed.placement.vertical}
        data-horizontal={displayed.placement.horizontal}
      >
        <div className={styles.content}>
          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close"
            onClick={(e) => {
              e.stopPropagation();
              close();
            }}
          >
            ×
          </button>
          <PopupContent key={displayed.marker.id} marker={displayed.marker} />
        </div>
      </div>
    </Html>
  );
}
