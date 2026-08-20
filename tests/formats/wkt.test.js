import { describe, expect, it } from "vitest";
import { parsePointsWkt, parseZonesWkt } from "../../src/formats/wkt.js";

describe("WKT", () => {
  it("accepts a JSON object with a name and a zone", () => {
    const [zone] = parseZonesWkt(
      JSON.stringify({
        name: "North Zone",
        zona: "POLYGON ((-99.14 19.43, -99.13 19.43, -99.13 19.44, -99.14 19.43))",
      }),
    );
    expect(zone.name).toBe("North Zone");
    expect(zone.coordinates).toHaveLength(3);
  });

  it("accepts plain WKT and GeoCanvas circles", () => {
    const [zone] = parseZonesWkt("CIRCLE (-99.133209 19.432608, 250)");
    expect(zone).toMatchObject({
      type: "circle",
      radiusMeters: 250,
    });
  });

  it("accepts GeoCanvas rectangles", () => {
    const [zone] = parseZonesWkt("RECTANGLE (-99.2 19.4, -99.1 19.5)");
    expect(zone).toEqual({
      type: "rectangle",
      name: null,
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    });
  });

  it("rejects a rectangle with inverted corners", () => {
    expect(() => parseZonesWkt("RECTANGLE (-99.1 19.5, -99.2 19.4)")).toThrow(
      /Invalid rectangle/,
    );
  });

  it("accepts points with simple unquoted keys", () => {
    const [point] = parsePointsWkt(
      '{ name: "Unit 01", punto: "POINT (-99.133209 19.432608)" }',
    );
    expect(point).toMatchObject({
      name: "Unit 01",
      position: { lat: 19.432608, lng: -99.133209 },
    });
  });

  it("rejects polygons with fewer than three vertices", () => {
    expect(() => parseZonesWkt("POLYGON ((-99.14 19.43, -99.13 19.44))")).toThrow(
      /3 vertices/,
    );
  });
});
