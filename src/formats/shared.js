// Removes a polygon ring's closing vertex when it duplicates the first one.
// Both WKT, GeoJSON and KML rings may repeat the first coordinate at the end
// to close the ring; GeoCanvas stores rings without that duplicate.
export function removeClosingCoordinate(coordinates) {
  if (coordinates.length < 2) return coordinates;
  const first = coordinates[0];
  const last = coordinates.at(-1);
  if (
    Math.abs(first.lat - last.lat) < 1e-10 &&
    Math.abs(first.lng - last.lng) < 1e-10
  ) {
    return coordinates.slice(0, -1);
  }
  return coordinates;
}
