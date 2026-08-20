import { closedCoordinates, formatCoordinate } from "../geometry.js";
import { removeClosingCoordinate } from "./shared.js";

export function coordinatesToWktPolygon(points) {
  const coordinates = closedCoordinates(points)
    .map(({ lat, lng }) => `${formatCoordinate(lng)} ${formatCoordinate(lat)}`)
    .join(", ");
  return `POLYGON ((${coordinates}))`;
}

export function pointToWkt(position) {
  return `POINT (${formatCoordinate(position.lng)} ${formatCoordinate(position.lat)})`;
}

export function zoneDescriptorToEditableWkt(zone) {
  if (zone.type === "circle") {
    return `CIRCLE (${formatCoordinate(zone.center.lng)} ${formatCoordinate(
      zone.center.lat,
    )}, ${Number(zone.radiusMeters.toFixed(3))})`;
  }
  if (zone.type === "rectangle") {
    const { west, south, east, north } = zone.bounds;
    return `RECTANGLE (${formatCoordinate(west)} ${formatCoordinate(south)}, ${formatCoordinate(
      east,
    )} ${formatCoordinate(north)})`;
  }
  return coordinatesToWktPolygon(zone.coordinates);
}

function parseNamedWktRecord(line, lineNumber) {
  const trimmed = line.trim();
  const namedMatch = trimmed.match(/^@name\s*=\s*("(?:\\.|[^"\\])*")\s*;\s*(.+)$/i);
  if (!namedMatch) return { name: null, wkt: trimmed };
  try {
    return {
      name: JSON.parse(namedMatch[1]),
      wkt: namedMatch[2].trim(),
    };
  } catch {
    throw new Error(`Nombre inválido en la línea ${lineNumber}.`);
  }
}

function parseWktJsonRecords(text, property, label) {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;

  let value;
  try {
    value = JSON.parse(trimmed);
  } catch {
    try {
      const normalizedKeys = trimmed.replace(
        /([{,]\s*)(name|zona|punto)\s*:/gi,
        '$1"$2":',
      );
      value = JSON.parse(normalizedKeys);
    } catch {
      throw new Error(
        `${label}: usa JSON válido con comillas dobles o pega directamente la geometría WKT.`,
      );
    }
  }

  const records = Array.isArray(value) ? value : [value];
  return records.map((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error(`${label}: el elemento ${index + 1} debe ser un objeto JSON.`);
    }
    if (typeof record[property] !== "string" || !record[property].trim()) {
      throw new Error(
        `${label}: falta la propiedad "${property}" en el elemento ${index + 1}.`,
      );
    }
    if (record.name != null && typeof record.name !== "string") {
      throw new Error(`${label}: "name" debe ser texto en el elemento ${index + 1}.`);
    }
    return {
      name: record.name?.trim() || null,
      wkt: record[property].trim(),
      lineNumber: index + 1,
    };
  });
}

function rawWktRecords(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const { name, wkt } = parseNamedWktRecord(line, index + 1);
      return { name, wkt, lineNumber: index + 1 };
    });
}

function parseCoordinatePair(value, lineNumber) {
  const numbers = value.trim().split(/\s+/).map(Number);
  if (
    numbers.length < 2 ||
    !Number.isFinite(numbers[0]) ||
    !Number.isFinite(numbers[1])
  ) {
    throw new Error(`Coordenada inválida en la línea ${lineNumber}.`);
  }
  return { lng: numbers[0], lat: numbers[1] };
}

export function parseZonesWkt(text) {
  const records = parseWktJsonRecords(text, "zona", "Zonas WKT") ?? rawWktRecords(text);
  return records.map(({ name, wkt, lineNumber }) => {
    const polygonMatch = wkt.match(/^POLYGON\s*\(\((.+)\)\)\s*$/i);
    if (polygonMatch) {
      const coordinates = removeClosingCoordinate(
        polygonMatch[1].split(",").map((pair) => parseCoordinatePair(pair, lineNumber)),
      );
      if (coordinates.length < 3) {
        throw new Error(`El polígono de la línea ${lineNumber} necesita 3 vértices.`);
      }
      return { type: "polygon", name, coordinates };
    }

    const circleMatch = wkt.match(
      /^CIRCLE\s*\(\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*,\s*([-+\d.eE]+)\s*\)\s*$/i,
    );
    if (circleMatch) {
      const lng = Number(circleMatch[1]);
      const lat = Number(circleMatch[2]);
      const radiusMeters = Number(circleMatch[3]);
      if (![lng, lat, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) {
        throw new Error(`Círculo inválido en la línea ${lineNumber}.`);
      }
      return {
        type: "circle",
        name,
        center: { lat, lng },
        radiusMeters,
      };
    }

    const rectangleMatch = wkt.match(
      /^RECTANGLE\s*\(\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*,\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*\)\s*$/i,
    );
    if (rectangleMatch) {
      const west = Number(rectangleMatch[1]);
      const south = Number(rectangleMatch[2]);
      const east = Number(rectangleMatch[3]);
      const north = Number(rectangleMatch[4]);
      if (
        ![west, south, east, north].every(Number.isFinite) ||
        east <= west ||
        north <= south
      ) {
        throw new Error(`Rectángulo inválido en la línea ${lineNumber}.`);
      }
      return { type: "rectangle", name, bounds: { north, south, east, west } };
    }
    throw new Error(`Geometría de zona no reconocida en la línea ${lineNumber}.`);
  });
}

export function parsePointsWkt(text) {
  const records =
    parseWktJsonRecords(text, "punto", "Puntos WKT") ?? rawWktRecords(text);
  return records.map(({ name, wkt, lineNumber }) => {
    const pointMatch = wkt.match(/^POINT\s*\(\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*\)\s*$/i);
    if (!pointMatch) {
      throw new Error(`POINT inválido en la línea ${lineNumber}.`);
    }
    const lng = Number(pointMatch[1]);
    const lat = Number(pointMatch[2]);
    if (![lng, lat].every(Number.isFinite)) {
      throw new Error(`Coordenada inválida en la línea ${lineNumber}.`);
    }
    return { name, position: { lat, lng } };
  });
}

export const wkt = {
  id: "wkt",
  label: "WKT",
  parseZonesText: parseZonesWkt,
  parsePointsText: parsePointsWkt,
};
