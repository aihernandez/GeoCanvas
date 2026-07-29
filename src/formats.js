import {
  CIRCLE_SEGMENTS,
  circleCoordinates,
  closedCoordinates,
  formatCoordinate,
  roundCoordinate,
} from "./geometry.js";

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
  return coordinatesToWktPolygon(zone.coordinates);
}

export function zoneDescriptorToGeoJson(zone) {
  const points =
    zone.type === "polygon"
      ? zone.coordinates
      : circleCoordinates(zone.center, zone.radiusMeters);
  const properties = {
    name: zone.name,
    shape: zone.type === "polygon" ? "Polygon" : "Circle",
  };

  if (zone.type === "circle") {
    properties.center = [
      roundCoordinate(zone.center.lng),
      roundCoordinate(zone.center.lat),
    ];
    properties.radiusMeters = roundCoordinate(zone.radiusMeters);
    properties.note = `Círculo aproximado con ${CIRCLE_SEGMENTS} segmentos`;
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

function removeClosingCoordinate(coordinates) {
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

function normalizeGeoJsonFeatures(text, label) {
  if (!text.trim()) return [];
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${label}: el contenido GeoJSON no es JSON válido.`);
  }
  if (value.type === "FeatureCollection" && Array.isArray(value.features)) {
    return value.features;
  }
  if (value.type === "Feature") return [value];
  if (Array.isArray(value)) return value;
  throw new Error(`${label}: usa un Feature o FeatureCollection.`);
}

export function parseZonesGeoJson(text) {
  return normalizeGeoJsonFeatures(text, "Zonas").map((feature, index) => {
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
        throw new Error(`Círculo GeoJSON ${index + 1} sin centro o radio válido.`);
      }
      return {
        type: "circle",
        name: properties.name ?? null,
        center: { lat: Number(center[1]), lng: Number(center[0]) },
        radiusMeters,
      };
    }

    if (feature.geometry?.type !== "Polygon") {
      throw new Error(`La zona GeoJSON ${index + 1} no es Polygon ni Circle.`);
    }
    const ring = feature.geometry.coordinates?.[0];
    if (!Array.isArray(ring)) {
      throw new Error(`El polígono GeoJSON ${index + 1} no tiene coordenadas.`);
    }
    const coordinates = removeClosingCoordinate(
      ring.map((coordinate) => {
        if (
          !Array.isArray(coordinate) ||
          coordinate.length < 2 ||
          ![coordinate[0], coordinate[1]].every(Number.isFinite)
        ) {
          throw new Error(`Coordenada inválida en la zona GeoJSON ${index + 1}.`);
        }
        return {
          lng: Number(coordinate[0]),
          lat: Number(coordinate[1]),
        };
      }),
    );
    if (coordinates.length < 3) {
      throw new Error(`El polígono GeoJSON ${index + 1} necesita 3 vértices.`);
    }
    return {
      type: "polygon",
      name: properties.name ?? null,
      coordinates,
    };
  });
}

export function parsePointsGeoJson(text) {
  return normalizeGeoJsonFeatures(text, "Puntos").map((feature, index) => {
    if (feature.geometry?.type !== "Point") {
      throw new Error(`El punto GeoJSON ${index + 1} no es Point.`);
    }
    const coordinates = feature.geometry.coordinates;
    if (
      !Array.isArray(coordinates) ||
      coordinates.length < 2 ||
      ![coordinates[0], coordinates[1]].every(Number.isFinite)
    ) {
      throw new Error(`El punto GeoJSON ${index + 1} no tiene coordenadas válidas.`);
    }
    return {
      name: feature.properties?.name ?? null,
      position: {
        lat: Number(coordinates[1]),
        lng: Number(coordinates[0]),
      },
    };
  });
}
