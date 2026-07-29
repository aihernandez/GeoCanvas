import { describe, expect, it } from "vitest";
import {
  parsePointsGeoJson,
  parsePointsWkt,
  parseZonesGeoJson,
  parseZonesWkt,
  zoneDescriptorToEditableWkt,
  zoneDescriptorToGeoJson,
} from "../src/formats.js";

describe("WKT", () => {
  it("acepta un objeto JSON con nombre y una zona", () => {
    const [zone] = parseZonesWkt(
      JSON.stringify({
        name: "Zona Norte",
        zona: "POLYGON ((-99.14 19.43, -99.13 19.43, -99.13 19.44, -99.14 19.43))",
      }),
    );
    expect(zone.name).toBe("Zona Norte");
    expect(zone.coordinates).toHaveLength(3);
  });

  it("acepta WKT puro y círculos GeoCanvas", () => {
    const [zone] = parseZonesWkt("CIRCLE (-99.133209 19.432608, 250)");
    expect(zone).toMatchObject({
      type: "circle",
      radiusMeters: 250,
    });
  });

  it("acepta puntos con claves simples sin comillas", () => {
    const [point] = parsePointsWkt(
      '{ name: "Equipo 01", punto: "POINT (-99.133209 19.432608)" }',
    );
    expect(point).toMatchObject({
      name: "Equipo 01",
      position: { lat: 19.432608, lng: -99.133209 },
    });
  });

  it("rechaza polígonos con menos de tres vértices", () => {
    expect(() => parseZonesWkt("POLYGON ((-99.14 19.43, -99.13 19.44))")).toThrow(
      /3 vértices/,
    );
  });
});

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
