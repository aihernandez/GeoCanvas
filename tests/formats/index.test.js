import { describe, expect, it } from "vitest";
import { FORMATS, getFormat } from "../../src/formats/index.js";

describe("format registry", () => {
  it("registra wkt, geojson y kml", () => {
    expect(FORMATS.map((format) => format.id)).toEqual(["wkt", "geojson", "kml"]);
  });

  it("resuelve un formato por id", () => {
    expect(getFormat("kml").label).toBe("KML");
  });

  it("rechaza un formato desconocido", () => {
    expect(() => getFormat("shapefile")).toThrow(/Formato desconocido/);
  });
});
