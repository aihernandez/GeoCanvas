import { getNumberLocale } from "./i18n.js";

export const ROUND_DIGITS = 6;
export const CIRCLE_SEGMENTS = 72;

// Mean Earth radius (meters), used for great-circle distance and bearing math.
export const EARTH_RADIUS_METERS = 6371008.8;
// Equatorial Earth radius (meters), used only for circle perimeter approximation.
const EARTH_EQUATORIAL_RADIUS_METERS = 6378137;

export function roundCoordinate(value) {
  return Number(Number(value).toFixed(ROUND_DIGITS));
}

export function formatCoordinate(value) {
  return Number(value).toFixed(ROUND_DIGITS);
}

export function latLngLiteral(position) {
  if (!position) return { lat: 0, lng: 0 };
  const lat = typeof position.lat === "function" ? position.lat() : position.lat;
  const lng = typeof position.lng === "function" ? position.lng() : position.lng;
  return { lat: Number(lat), lng: Number(lng) };
}

export function circleCoordinates(center, radius, segments = CIRCLE_SEGMENTS) {
  const angularDistance = radius / EARTH_EQUATORIAL_RADIUS_METERS;
  const lat1 = (center.lat * Math.PI) / 180;
  const lng1 = (center.lng * Math.PI) / 180;
  const points = [];

  for (let index = 0; index < segments; index += 1) {
    const bearing = (index / segments) * Math.PI * 2;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angularDistance) +
        Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
        Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
      );
    points.push({
      lat: (lat2 * 180) / Math.PI,
      lng: (lng2 * 180) / Math.PI,
    });
  }
  return points;
}

export function closedCoordinates(points) {
  if (!points.length) return [];
  return [...points, points[0]];
}

export function distanceMeters(a, b) {
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const deltaLat = ((b.lat - a.lat) * Math.PI) / 180;
  const deltaLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(deltaLat / 2);
  const sinLng = Math.sin(deltaLng / 2);
  const haversine = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return (
    EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

export function pointInPolygon(point, vertices) {
  let inside = false;
  for (
    let index = 0, previous = vertices.length - 1;
    index < vertices.length;
    previous = index++
  ) {
    const currentVertex = vertices[index];
    const previousVertex = vertices[previous];
    const intersects =
      currentVertex.lat > point.lat !== previousVertex.lat > point.lat &&
      point.lng <
        ((previousVertex.lng - currentVertex.lng) * (point.lat - currentVertex.lat)) /
          (previousVertex.lat - currentVertex.lat) +
          currentVertex.lng;
    if (intersects) inside = !inside;
  }
  return inside;
}

// Projects a coordinate to local, flat meters around `origin` (equirectangular
// approximation). Accurate enough for short distances such as a polygon edge
// or a bearing offset, not for long-range navigation.
export function projectToLocalMeters(coordinate, origin) {
  const referenceLat = (origin.lat * Math.PI) / 180;
  return {
    x:
      ((coordinate.lng - origin.lng) *
        Math.PI *
        EARTH_RADIUS_METERS *
        Math.cos(referenceLat)) /
      180,
    y: ((coordinate.lat - origin.lat) * Math.PI * EARTH_RADIUS_METERS) / 180,
  };
}

export function pointToSegmentDistanceMeters(point, start, end) {
  const project = (coordinate) => projectToLocalMeters(coordinate, point);
  const a = project(start);
  const b = project(end);
  const deltaX = b.x - a.x;
  const deltaY = b.y - a.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (lengthSquared === 0) return Math.hypot(a.x, a.y);
  const projection = Math.max(
    0,
    Math.min(1, -(a.x * deltaX + a.y * deltaY) / lengthSquared),
  );
  return Math.hypot(a.x + projection * deltaX, a.y + projection * deltaY);
}

export function distanceToPolygonBoundaryMeters(point, vertices) {
  let minimumDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < vertices.length; index += 1) {
    minimumDistance = Math.min(
      minimumDistance,
      pointToSegmentDistanceMeters(
        point,
        vertices[index],
        vertices[(index + 1) % vertices.length],
      ),
    );
  }
  return minimumDistance;
}

// Axis-aligned corners of a {north, south, east, west} box, in winding order,
// so a rectangle can reuse every polygon algorithm (area, point-in-polygon,
// edge distance) without a separate implementation.
export function rectangleVertices(bounds) {
  return [
    { lat: bounds.north, lng: bounds.west },
    { lat: bounds.north, lng: bounds.east },
    { lat: bounds.south, lng: bounds.east },
    { lat: bounds.south, lng: bounds.west },
  ];
}

export function polygonBoundsLiteral(vertices) {
  return vertices.reduce(
    (bounds, vertex) => ({
      north: Math.max(bounds.north, vertex.lat),
      south: Math.min(bounds.south, vertex.lat),
      east: Math.max(bounds.east, vertex.lng),
      west: Math.min(bounds.west, vertex.lng),
    }),
    {
      north: Number.NEGATIVE_INFINITY,
      south: Number.POSITIVE_INFINITY,
      east: Number.NEGATIVE_INFINITY,
      west: Number.POSITIVE_INFINITY,
    },
  );
}

export function transformVerticesToBounds(vertices, sourceBounds, targetBounds) {
  const boundsValues = [
    sourceBounds.north,
    sourceBounds.south,
    sourceBounds.east,
    sourceBounds.west,
    targetBounds.north,
    targetBounds.south,
    targetBounds.east,
    targetBounds.west,
  ];
  const sourceLatSpan = sourceBounds.north - sourceBounds.south;
  const sourceLngSpan = sourceBounds.east - sourceBounds.west;
  const targetLatSpan = targetBounds.north - targetBounds.south;
  const targetLngSpan = targetBounds.east - targetBounds.west;

  if (
    !boundsValues.every(Number.isFinite) ||
    sourceLatSpan <= 0 ||
    sourceLngSpan <= 0 ||
    targetLatSpan <= 0 ||
    targetLngSpan <= 0
  ) {
    return null;
  }

  return vertices.map((vertex) => ({
    lat:
      targetBounds.south +
      ((vertex.lat - sourceBounds.south) / sourceLatSpan) * targetLatSpan,
    lng:
      targetBounds.west +
      ((vertex.lng - sourceBounds.west) / sourceLngSpan) * targetLngSpan,
  }));
}

export function distanceToBoundsMeters(point, bounds) {
  const nearest = {
    lat: Math.max(bounds.south, Math.min(bounds.north, point.lat)),
    lng: Math.max(bounds.west, Math.min(bounds.east, point.lng)),
  };
  return distanceMeters(point, nearest);
}

export function pointZoneState(point, zone, edgeThresholdMeters) {
  if (zone.type === "circle") {
    const signedDistance = distanceMeters(zone.center, point) - zone.radiusMeters;
    const edgeDistance = Math.abs(signedDistance);
    if (edgeDistance <= edgeThresholdMeters) {
      return {
        status: "edge",
        distance: edgeDistance,
        edgeSide: signedDistance <= 0 ? "inside" : "outside",
      };
    }
    return {
      status: signedDistance < 0 ? "inside" : "outside",
      distance: edgeDistance,
      edgeSide: null,
    };
  }

  if (zone.type === "rectangle") {
    return pointZoneState(
      point,
      {
        type: "polygon",
        vertices: rectangleVertices(zone.bounds),
        bounds: zone.bounds,
      },
      edgeThresholdMeters,
    );
  }

  const boundsDistance = distanceToBoundsMeters(point, zone.bounds);
  if (boundsDistance > edgeThresholdMeters) {
    return {
      status: "outside",
      distance: Number.POSITIVE_INFINITY,
      edgeSide: null,
    };
  }

  const edgeDistance = distanceToPolygonBoundaryMeters(point, zone.vertices);
  const inside = pointInPolygon(point, zone.vertices);
  if (edgeDistance <= edgeThresholdMeters) {
    return {
      status: "edge",
      distance: edgeDistance,
      edgeSide: inside ? "inside" : "outside",
    };
  }
  return {
    status: inside ? "inside" : "outside",
    distance: edgeDistance,
    edgeSide: null,
  };
}

export function evaluatePointsAgainstZones(points, zones, edgeThresholdMeters) {
  const statusPriority = {
    unassigned: 0,
    outside: 1,
    edge: 2,
    inside: 3,
  };

  return points.map((point) => {
    let best = {
      status: "unassigned",
      distance: null,
      edgeSide: null,
    };
    zones.forEach((zone) => {
      const candidate = pointZoneState(point.position, zone, edgeThresholdMeters);
      if (
        statusPriority[candidate.status] > statusPriority[best.status] ||
        (candidate.status === best.status &&
          (best.distance === null || candidate.distance < best.distance))
      ) {
        best = candidate;
      }
    });
    return { id: point.id, ...best };
  });
}

export function destinationPoint(origin, meters, bearingDegrees) {
  const angularDistance = meters / EARTH_RADIUS_METERS;
  const bearing = (bearingDegrees * Math.PI) / 180;
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDistance) +
      Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
      Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
    );
  return {
    lat: (lat2 * 180) / Math.PI,
    lng: (lng2 * 180) / Math.PI,
  };
}

export function polygonAreaSquareMeters(points) {
  if (points.length < 3) return 0;
  const meanLat =
    (points.reduce((total, point) => total + point.lat, 0) / points.length) *
    (Math.PI / 180);
  const metersPerDegreeLat = 111132.92;
  const metersPerDegreeLng = 111412.84 * Math.cos(meanLat);
  let sum = 0;

  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const x1 = current.lng * metersPerDegreeLng;
    const y1 = current.lat * metersPerDegreeLat;
    const x2 = next.lng * metersPerDegreeLng;
    const y2 = next.lat * metersPerDegreeLat;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function formatKilometers(meters) {
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatDistance(meters) {
  if (meters >= 1000) return formatKilometers(meters);
  return `${Math.round(meters).toLocaleString(getNumberLocale())} m`;
}

export function formatEdgeDistance(meters) {
  if (meters >= 1000) return formatKilometers(meters);
  const rounded = Number(meters.toFixed(meters < 100 ? 1 : 0));
  return `${rounded.toLocaleString(getNumberLocale())} m`;
}

export function formatArea(squareMeters) {
  if (squareMeters >= 1_000_000) {
    return `${(squareMeters / 1_000_000).toFixed(2)} km²`;
  }
  return `${Math.round(squareMeters).toLocaleString(getNumberLocale())} m²`;
}
