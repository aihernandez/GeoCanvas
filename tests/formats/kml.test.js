import { describe, expect, it } from "vitest";
import {
  parsePointsKml,
  parseZonesKml,
  pointDescriptorToKml,
  pointsToKmlDocument,
  zoneDescriptorToKml,
  zonesToKmlDocument,
} from "../../src/formats/kml.js";

describe("KML", () => {
  it("reconstruye un polígono desde su Placemark", () => {
    const descriptor = {
      type: "polygon",
      name: "Zona Norte",
      coordinates: [
        { lat: 19.43, lng: -99.14 },
        { lat: 19.44, lng: -99.13 },
        { lat: 19.43, lng: -99.12 },
      ],
    };
    const document = zonesToKmlDocument([descriptor]);
    const [parsed] = parseZonesKml(document);
    expect(parsed).toEqual(descriptor);
  });

  it("reconstruye círculos desde ExtendedData", () => {
    const descriptor = {
      type: "circle",
      name: "Cobertura",
      center: { lat: 19.432608, lng: -99.133209 },
      radiusMeters: 250,
    };
    const placemark = zoneDescriptorToKml(descriptor);
    const [parsed] = parseZonesKml(placemark);
    expect(parsed).toEqual(descriptor);
  });

  it("reconstruye rectángulos desde ExtendedData", () => {
    const descriptor = {
      type: "rectangle",
      name: "Bodega",
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    };
    const placemark = zoneDescriptorToKml(descriptor);
    expect(placemark).toContain("<value>Rectangle</value>");
    const [parsed] = parseZonesKml(placemark);
    expect(parsed).toEqual(descriptor);
  });

  it("rechaza un rectángulo con esquinas invertidas", () => {
    const badPlacemark = zoneDescriptorToKml({
      type: "rectangle",
      name: "Bodega",
      bounds: { north: 19.4, south: 19.5, east: -99.1, west: -99.2 },
    });
    expect(() => parseZonesKml(badPlacemark)).toThrow(/Rectángulo KML inválido/);
  });

  it("lee puntos desde Placemark > Point", () => {
    const document = pointsToKmlDocument([
      { name: "Equipo 01", position: { lat: 19.432608, lng: -99.133209 } },
    ]);
    const [point] = parsePointsKml(document);
    expect(point).toEqual({
      name: "Equipo 01",
      position: { lat: 19.432608, lng: -99.133209 },
    });
  });

  it("acepta un Placemark suelto sin envoltorio <kml>", () => {
    const placemark = pointDescriptorToKml({
      name: null,
      position: { lat: 19.4, lng: -99.05 },
    });
    const [point] = parsePointsKml(placemark);
    expect(point.name).toBeNull();
    expect(point.position).toEqual({ lat: 19.4, lng: -99.05 });
  });

  it("rechaza un polígono con menos de tres vértices", () => {
    const badDocument = zonesToKmlDocument([
      {
        type: "polygon",
        name: null,
        coordinates: [
          { lat: 19.43, lng: -99.14 },
          { lat: 19.44, lng: -99.13 },
        ],
      },
    ]);
    expect(() => parseZonesKml(badDocument)).toThrow(/3 vértices/);
  });
});
