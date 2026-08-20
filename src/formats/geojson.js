import {
  CIRCLE_SEGMENTS,
  circleCoordinates,
  closedCoordinates,
  rectangleVertices,
  roundCoordinate,
} from "../geometry.js";
import { t } from "../i18n.js";
import { removeClosingCoordinate } from "./shared.js";

const ZONE_SHAPE_NAMES = {
  polygon: "Polygon",
  circle: "Circle",
  rectangle: "Rectangle",
};

export function zoneDescriptorToGeoJson(zone) {
  const points =
    zone.type === "polygon"
      ? zone.coordinates
      : zone.type === "circle"
        ? circleCoordinates(zone.center, zone.radiusMeters)
        : rectangleVertices(zone.bounds);
  const properties = {
    name: zone.name,
    shape: ZONE_SHAPE_NAMES[zone.type],
  };

  if (zone.type === "circle") {
    properties.center = [
      roundCoordinate(zone.center.lng),
      roundCoordinate(zone.center.lat),
    ];
    properties.radiusMeters = roundCoordinate(zone.radiusMeters);
    properties.note = t("geojson.circleNote", { segments: CIRCLE_SEGMENTS });
  }

  if (zone.type === "rectangle") {
    properties.bounds = [
      roundCoordinate(zone.bounds.west),
      roundCoordinate(zone.bounds.south),
      roundCoordinate(zone.bounds.east),
      roundCoordinate(zone.bounds.north),
    ];
  }

  return {
    type: "Feature",
    properties,
    geometry: {
      type: "Polygon",
      coordinates: [
        closedCoordinates(points).map(({ lat, lng }) => [
          roundCoordinate(lng),
          roundCoordinate(lat),
        ]),
      ],
    },
  };
}

function normalizeGeoJsonFeatures(text, label) {
  if (!text.trim()) return [];
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(t("geojson.invalidJsonContent", { label }));
  }
  if (value.type === "FeatureCollection" && Array.isArray(value.features)) {
    return value.features;
  }
  if (value.type === "Feature") return [value];
  if (Array.isArray(value)) return value;
  throw new Error(t("geojson.useFeatureOrCollection", { label }));
}

export function parseZonesGeoJson(text) {
  return normalizeGeoJsonFeatures(text, t("geojson.zonesLabel")).map(
    (feature, index) => {
      const properties = feature.properties ?? {};
      const shapeType = String(properties.shape ?? "").toLowerCase();
      if (shapeType === "circle") {
        const center = properties.center;
        const radiusMeters = Number(properties.radiusMeters);
        if (
          !Array.isArray(center) ||
          center.length < 2 ||
          ![center[0], center[1], radiusMeters].every(Number.isFinite) ||
          radiusMeters <= 0
        ) {
          throw new Error(t("geojson.invalidCircle", { index: index + 1 }));
        }
        return {
          type: "circle",
          name: properties.name ?? null,
          center: { lat: Number(center[1]), lng: Number(center[0]) },
          radiusMeters,
        };
      }

      if (shapeType === "rectangle") {
        const bounds = properties.bounds;
        if (
          !Array.isArray(bounds) ||
          bounds.length < 4 ||
          !bounds.every(Number.isFinite)
        ) {
          throw new Error(t("geojson.invalidRectangleBounds", { index: index + 1 }));
        }
        const [west, south, east, north] = bounds.map(Number);
        if (east <= west || north <= south) {
          throw new Error(t("geojson.invalidRectangleBounds", { index: index + 1 }));
        }
        return {
          type: "rectangle",
          name: properties.name ?? null,
          bounds: { north, south, east, west },
        };
      }

      if (feature.geometry?.type !== "Polygon") {
        throw new Error(t("geojson.invalidZoneGeometry", { index: index + 1 }));
      }
      const ring = feature.geometry.coordinates?.[0];
      if (!Array.isArray(ring)) {
        throw new Error(t("geojson.polygonNoCoordinates", { index: index + 1 }));
      }
      const coordinates = removeClosingCoordinate(
        ring.map((coordinate) => {
          if (
            !Array.isArray(coordinate) ||
            coordinate.length < 2 ||
            ![coordinate[0], coordinate[1]].every(Number.isFinite)
          ) {
            throw new Error(t("geojson.invalidCoordinate", { index: index + 1 }));
          }
          return {
            lng: Number(coordinate[0]),
            lat: Number(coordinate[1]),
          };
        }),
      );
      if (coordinates.length < 3) {
        throw new Error(t("geojson.polygonNeedsVertices", { index: index + 1 }));
      }
      return {
        type: "polygon",
        name: properties.name ?? null,
        coordinates,
      };
    },
  );
}

export function parsePointsGeoJson(text) {
  return normalizeGeoJsonFeatures(text, t("geojson.pointsLabel")).map(
    (feature, index) => {
      if (feature.geometry?.type !== "Point") {
        throw new Error(t("geojson.pointNotPoint", { index: index + 1 }));
      }
      const coordinates = feature.geometry.coordinates;
      if (
        !Array.isArray(coordinates) ||
        coordinates.length < 2 ||
        ![coordinates[0], coordinates[1]].every(Number.isFinite)
      ) {
        throw new Error(t("geojson.pointInvalidCoordinates", { index: index + 1 }));
      }
      return {
        name: feature.properties?.name ?? null,
        position: {
          lat: Number(coordinates[1]),
          lng: Number(coordinates[0]),
        },
      };
    },
  );
}

export const geojson = {
  id: "geojson",
  label: "GeoJSON",
  parseZonesText: parseZonesGeoJson,
  parsePointsText: parsePointsGeoJson,
};
