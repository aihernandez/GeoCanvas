import { evaluatePointsAgainstZones } from "./geometry.js";

export const DEFAULT_WORKER_COMPLEXITY_THRESHOLD = 500;

export function createPointStatusEngine({
  onResult,
  workerComplexityThreshold = DEFAULT_WORKER_COMPLEXITY_THRESHOLD,
} = {}) {
  let revision = 0;
  let latestRequest = null;
  let worker = null;
  let workerUnavailable = typeof Worker === "undefined";

  function ensureWorker() {
    if (worker || workerUnavailable) return worker;
    try {
      worker = new Worker(new URL("./point-status.worker.js", import.meta.url), {
        type: "module",
      });
      worker.addEventListener("message", (event) => {
        if (event.data.revision !== revision) return;
        latestRequest = null;
        onResult?.(event.data.statuses);
      });
      worker.addEventListener("error", () => {
        worker?.terminate();
        worker = null;
        workerUnavailable = true;
        if (!latestRequest || latestRequest.revision !== revision) return;
        const { points, zones, edgeThresholdMeters } = latestRequest;
        latestRequest = null;
        onResult?.(evaluatePointsAgainstZones(points, zones, edgeThresholdMeters));
      });
    } catch {
      worker = null;
      workerUnavailable = true;
    }
    return worker;
  }

  return {
    evaluate(points, zones, edgeThresholdMeters) {
      revision += 1;
      const complexity = points.length * Math.max(zones.length, 1);
      if (complexity < workerComplexityThreshold || !ensureWorker()) {
        latestRequest = null;
        return evaluatePointsAgainstZones(points, zones, edgeThresholdMeters);
      }
      latestRequest = {
        revision,
        points,
        zones,
        edgeThresholdMeters,
      };
      worker.postMessage(latestRequest);
      return null;
    },
    dispose() {
      revision += 1;
      latestRequest = null;
      worker?.terminate();
      worker = null;
      workerUnavailable = true;
    },
    usesWorker() {
      return Boolean(worker);
    },
  };
}
