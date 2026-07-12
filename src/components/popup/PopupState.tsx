"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { MutableRefObject, ReactNode } from "react";
import type { MarkerDatum } from "@/lib/markerData";
import type { PopupPlacement } from "@/components/globe/coordinateUtils";

interface PopupContextValue {
  selectedMarker: MarkerDatum | null;
  placement: PopupPlacement;
  select: (marker: MarkerDatum, placement: PopupPlacement) => void;
  close: () => void;
  /**
   * Flipped true for the remainder of the current click whenever
   * `select` runs. The document-level "click outside" listener in
   * Popup.tsx checks and clears this so the very click that opened or
   * switched the popup isn't also read as a click *outside* it — the two
   * listeners see the same native click event, one on the canvas (via
   * R3F) and one on `document`.
   */
  justSelectedRef: MutableRefObject<boolean>;
}

const PopupContext = createContext<PopupContextValue | null>(null);

const DEFAULT_PLACEMENT: PopupPlacement = { vertical: "above", horizontal: "center" };

/**
 * Shared popup selection state — the entire reason this exists is so
 * Marker.tsx (three levels deep inside the Canvas) and Popup.tsx (a
 * sibling branch under MarkerLayer) can both reach the same "what's
 * selected" state without GlobeGroup/MarkerLayer threading an onSelect
 * callback prop through every layer in between.
 */
export function PopupProvider({ children }: { children: ReactNode }) {
  const [selectedMarker, setSelectedMarker] = useState<MarkerDatum | null>(null);
  const [placement, setPlacement] = useState<PopupPlacement>(DEFAULT_PLACEMENT);
  const justSelectedRef = useRef(false);

  const select = useCallback((marker: MarkerDatum, nextPlacement: PopupPlacement) => {
    justSelectedRef.current = true;
    setSelectedMarker(marker);
    setPlacement(nextPlacement);
  }, []);

  const close = useCallback(() => {
    setSelectedMarker(null);
  }, []);

  return (
    <PopupContext.Provider value={{ selectedMarker, placement, select, close, justSelectedRef }}>
      {children}
    </PopupContext.Provider>
  );
}

export function usePopupState(): PopupContextValue {
  const ctx = useContext(PopupContext);
  if (!ctx) throw new Error("usePopupState must be used within a PopupProvider");
  return ctx;
}
