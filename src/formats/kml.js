import {
  CIRCLE_SEGMENTS,
  circleCoordinates,
  closedCoordinates,
  formatCoordinate,
  rectangleVertices,
  roundCoordinate,
} from "../geometry.js";
import { t } from "../i18n.js";
import { removeClosingCoordinate } from "./shared.js";

const KML_NAMESPACE = "http://www.opengis.net/kml/2.2";

function escapeXmlText(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// KML Placemarks never nest, so a non-greedy match up to the next closing
// tag is enough to split a document into individual records without a full
// XML parser.
function extractTag(source, tagName) {
  const match = source.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, "i"),
  );
  return match ? match[1].trim() : null;
}

function extractPlacemarks(text) {
  return text.match(/<Placemark[^>]*>[\s\S]*?<\/Placemark>/gi) ?? [];
}

function parseCoordinatesList(text, lineLabel) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tuple) => {
      const [lng, lat] = tuple.split(",").map(Number);
      if (![lng, lat].every(Number.isFinite)) {
        throw new Error(t("kml.invalidCoordinate", { label: lineLabel, tuple }));
      }
      return { lat, lng };
    });
}

function extractExtendedData(placemark) {
  const block = extractTag(placemark, "ExtendedData");
  if (!block) return {};
  const entries = block.match(/<Data\s+name="([^"]*)"[^>]*>[\s\S]*?<\/Data>/gi) ?? [];
  return Object.fromEntries(
    entries.map((entry) => {
      const [, name] = entry.match(/name="([^"]*)"/i) ?? [];
      return [name, extractTag(entry, "value")];
    }),
  );
}

export function coordinatesToKmlRing(points) {
  return closedCoordinates(points)
    .map(({ lat, lng }) => `${formatCoordinate(lng)},${formatCoordinate(lat)},0`)
    .join(" ");
}

export function pointToKml(position) {
  return `${formatCoordinate(position.lng)},${formatCoordinate(position.lat)},0`;
}

function placemarkTag(name, innerXml) {
  const nameTag = name ? `<name>${escapeXmlText(name)}</name>` : "";
  return `    <Placemark>${nameTag}${innerXml}</Placemark>`;
}

function polygonTag(ring) {
  return `<Polygon><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
}

export function zoneDescriptorToKml(zone) {
  if (zone.type === "circle") {
    const ring = coordinatesToKmlRing(
      circleCoordinates(zone.center, zone.radiusMeters),
    );
    const extendedData =
      `<ExtendedData>` +
      `<Data name="shape"><value>Circle</value></Data>` +
      `<Data name="centerLng"><value>${formatCoordinate(zone.center.lng)}</value></Data>` +
      `<Data name="centerLat"><value>${formatCoordinate(zone.center.lat)}</value></Data>` +
      `<Data name="radiusMeters"><value>${roundCoordinate(zone.radiusMeters)}</value></Data>` +
      `</ExtendedData>`;
    const description = `<description>${t("kml.circleDescription", { segments: CIRCLE_SEGMENTS })}</description>`;
    return placemarkTag(zone.name, `${description}${extendedData}${polygonTag(ring)}`);
  }

  if (zone.type === "rectangle") {
    const { west, south, east, north } = zone.bounds;
    const ring = coordinatesToKmlRing(rectangleVertices(zone.bounds));
    const extendedData =
      `<ExtendedData>` +
      `<Data name="shape"><value>Rectangle</value></Data>` +
      `<Data name="west"><value>${formatCoordinate(west)}</value></Data>` +
      `<Data name="south"><value>${formatCoordinate(south)}</value></Data>` +
      `<Data name="east"><value>${formatCoordinate(east)}</value></Data>` +
      `<Data name="north"><value>${formatCoordinate(north)}</value></Data>` +
      `</ExtendedData>`;
    return placemarkTag(zone.name, `${extendedData}${polygonTag(ring)}`);
  }

  const ring = coordinatesToKmlRing(zone.coordinates);
  return placemarkTag(zone.name, polygonTag(ring));
}

export function pointDescriptorToKml(point) {
  const geometry = `<Point><coordinates>${pointToKml(point.position)}</coordinates></Point>`;
  return placemarkTag(point.name, geometry);
}

function wrapKmlDocument(placemarksXml) {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<kml xmlns="${KML_NAMESPACE}">\n  <Document>\n${placemarksXml}\n  </Document>\n</kml>`
  );
}

export function zonesToKmlDocument(zones) {
  return wrapKmlDocument(zones.map(zoneDescriptorToKml).join("\n"));
}

export function pointsToKmlDocument(points) {
  return wrapKmlDocument(points.map(pointDescriptorToKml).join("\n"));
}

export function parseZonesKml(text) {
  return extractPlacemarks(text).map((placemark, index) => {
    const label = `Placemark ${index + 1}`;
    const name = extractTag(placemark, "name");
    const extendedData = extractExtendedData(placemark);

    if (extendedData.shape === "Circle") {
      const lng = Number(extendedData.centerLng);
      const lat = Number(extendedData.centerLat);
      const radiusMeters = Number(extendedData.radiusMeters);
      if (![lng, lat, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) {
        throw new Error(t("kml.invalidCircle", { label }));
      }
      return { type: "circle", name, center: { lat, lng }, radiusMeters };
    }

    if (extendedData.shape === "Rectangle") {
      const west = Number(extendedData.west);
      const south = Number(extendedData.south);
      const east = Number(extendedData.east);
      const north = Number(extendedData.north);
      if (
        ![west, south, east, north].every(Number.isFinite) ||
        east <= west ||
        north <= south
      ) {
        throw new Error(t("kml.invalidRectangle", { label }));
      }
      return { type: "rectangle", name, bounds: { north, south, east, west } };
    }

    const polygon = extractTag(placemark, "Polygon");
    if (!polygon) {
      throw new Error(t("kml.noPolygonGeometry", { label }));
    }
    const ring = extractTag(polygon, "coordinates");
    if (!ring) {
      throw new Error(t("kml.polygonNoCoordinates", { label }));
    }
    const coordinates = removeClosingCoordinate(parseCoordinatesList(ring, label));
    if (coordinates.length < 3) {
      throw new Error(t("kml.polygonNeedsVertices", { label }));
    }
    return { type: "polygon", name, coordinates };
  });
}

export function parsePointsKml(text) {
  return extractPlacemarks(text).map((placemark, index) => {
    const label = `Placemark ${index + 1}`;
    const name = extractTag(placemark, "name");
    const point = extractTag(placemark, "Point");
    if (!point) {
      throw new Error(t("kml.noPointGeometry", { label }));
    }
    const raw = extractTag(point, "coordinates");
    if (!raw) {
      throw new Error(t("kml.pointNoCoordinates", { label }));
    }
    const [position] = parseCoordinatesList(raw, label);
    return { name, position };
  });
}

export const kml = {
  id: "kml",
  label: "KML",
  parseZonesText: parseZonesKml,
  parsePointsText: parsePointsKml,
};
