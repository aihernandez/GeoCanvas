export const CONFIG_SCHEMA_NAME = "geocanvas-map-config";
export const CURRENT_CONFIG_VERSION = 2;

export const MAX_NAME_LENGTH = 60;

export const MIN_EDGE_THRESHOLD_METERS = 1;
export const MAX_EDGE_THRESHOLD_METERS = 10000;
export const DEFAULT_EDGE_THRESHOLD_METERS = 20;

// Off by default: clustering only pays off with large point counts, and
// changes marker click/zoom behavior, so it should be an explicit opt-in.
export const DEFAULT_CLUSTER_POINTS = false;

export function clampEdgeThreshold(value) {
  return Math.min(
    MAX_EDGE_THRESHOLD_METERS,
    Math.max(MIN_EDGE_THRESHOLD_METERS, value),
  );
}
