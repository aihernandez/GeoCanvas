import { describe, expect, it } from "vitest";
import { FORMATS, getFormat } from "../../src/formats/index.js";

describe("format registry", () => {
  it("registers wkt, geojson, and kml", () => {
    expect(FORMATS.map((format) => format.id)).toEqual(["wkt", "geojson", "kml"]);
  });

  it("resolves a format by id", () => {
    expect(getFormat("kml").label).toBe("KML");
  });

  it("rejects an unknown format", () => {
    expect(() => getFormat("shapefile")).toThrow(/Unknown format/);
  });
});
