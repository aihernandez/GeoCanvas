import { describe, expect, it } from "vitest";
import { zoneDescriptorToEditableWkt } from "../../src/formats/wkt.js";
import {
  parsePointsGeoJson,
  parseZonesGeoJson,
  zoneDescriptorToGeoJson,
} from "../../src/formats/geojson.js";

describe("GeoJSON", () => {
  it("reconstruye círculos desde sus propiedades", () => {
    const descriptor = {
      type: "circle",
      name: "Cobertura",
      center: { lat: 19.432608, lng: -99.133209 },
      radiusMeters: 250,
    };
    const feature = zoneDescriptorToGeoJson(descriptor);
    const [parsed] = parseZonesGeoJson(JSON.stringify(feature));
    expect(parsed).toEqual(descriptor);
    expect(zoneDescriptorToEditableWkt(parsed)).toContain("CIRCLE");
  });

  it("reconstruye rectángulos desde sus propiedades", () => {
    const descriptor = {
      type: "rectangle",
      name: "Bodega",
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    };
    const feature = zoneDescriptorToGeoJson(descriptor);
    expect(feature.properties.shape).toBe("Rectangle");
    const [parsed] = parseZonesGeoJson(JSON.stringify(feature));
    expect(parsed).toEqual(descriptor);
    expect(zoneDescriptorToEditableWkt(parsed)).toContain("RECTANGLE");
  });

  it("rechaza un rectángulo sin bounds válidos", () => {
    const feature = {
      type: "Feature",
      properties: { shape: "Rectangle", name: "Bodega" },
      geometry: { type: "Polygon", coordinates: [] },
    };
    expect(() => parseZonesGeoJson(JSON.stringify(feature))).toThrow(/bounds válidos/);
  });

  it("lee colecciones de puntos", () => {
    const [point] = parsePointsGeoJson(
      JSON.stringify({
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { name: "Equipo 01" },
            geometry: {
              type: "Point",
              coordinates: [-99.133209, 19.432608],
            },
          },
        ],
      }),
    );
    expect(point.name).toBe("Equipo 01");
  });
});
