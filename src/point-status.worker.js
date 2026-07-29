import { evaluatePointsAgainstZones } from "./geometry.js";

self.addEventListener("message", (event) => {
  const { revision, points, zones, edgeThresholdMeters } = event.data;
  const statuses = evaluatePointsAgainstZones(points, zones, edgeThresholdMeters);
  self.postMessage({ revision, statuses });
});
