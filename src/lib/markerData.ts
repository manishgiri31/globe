/** Static marker data — real city coordinates. Kept separate from any
 *  rendering/math concern so this file has zero three.js/React imports. */

export interface MarkerDatum {
  id: string;
  name: string;
  /** Degrees, -90..90 */
  lat: number;
  /** Degrees, -180..180 */
  lon: number;
}

export const MARKER_DATA: readonly MarkerDatum[] = [
  { id: "mumbai", name: "Mumbai", lat: 19.076, lon: 72.8777 },
  { id: "tokyo", name: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { id: "new-york", name: "New York", lat: 40.7128, lon: -74.006 },
  { id: "sydney", name: "Sydney", lat: -33.8688, lon: 151.2093 },
] as const;
