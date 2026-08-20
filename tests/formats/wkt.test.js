import { describe, expect, it } from "vitest";
import { parsePointsWkt, parseZonesWkt } from "../../src/formats/wkt.js";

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

  it("acepta rectángulos GeoCanvas", () => {
    const [zone] = parseZonesWkt("RECTANGLE (-99.2 19.4, -99.1 19.5)");
    expect(zone).toEqual({
      type: "rectangle",
      name: null,
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    });
  });

  it("rechaza un rectángulo con esquinas invertidas", () => {
    expect(() => parseZonesWkt("RECTANGLE (-99.1 19.5, -99.2 19.4)")).toThrow(
      /Rectángulo inválido/,
    );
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
