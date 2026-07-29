import { describe, expect, it } from "vitest";
import {
  circleCoordinates,
  distanceMeters,
  evaluatePointsAgainstZones,
  pointInPolygon,
  polygonAreaSquareMeters,
  polygonBoundsLiteral,
} from "../src/geometry.js";

const square = [
  { lat: 19.43, lng: -99.14 },
  { lat: 19.43, lng: -99.13 },
  { lat: 19.44, lng: -99.13 },
  { lat: 19.44, lng: -99.14 },
];

describe("geometry", () => {
  it("calcula distancias geodésicas en metros", () => {
    const meters = distanceMeters(
      { lat: 19.432608, lng: -99.133209 },
      { lat: 19.433608, lng: -99.133209 },
    );
    expect(meters).toBeGreaterThan(110);
    expect(meters).toBeLessThan(112);
  });

  it("clasifica puntos interiores y exteriores de un polígono", () => {
    expect(pointInPolygon({ lat: 19.435, lng: -99.135 }, square)).toBe(true);
    expect(pointInPolygon({ lat: 19.45, lng: -99.135 }, square)).toBe(false);
  });

  it("mantiene la prioridad dentro sobre orilla y fuera", () => {
    const zones = [
      {
        type: "polygon",
        vertices: square,
        bounds: polygonBoundsLiteral(square),
      },
      {
        type: "circle",
        center: { lat: 19.435, lng: -99.135 },
        radiusMeters: 25,
      },
    ];
    const [result] = evaluatePointsAgainstZones(
      [{ id: "device-1", position: { lat: 19.435, lng: -99.135 } }],
      zones,
      20,
    );
    expect(result.status).toBe("inside");
  });

  it("detecta la banda configurable de proximidad", () => {
    const zone = {
      type: "circle",
      center: { lat: 19.432608, lng: -99.133209 },
      radiusMeters: 100,
    };
    const edgePoint = circleCoordinates(zone.center, 110, 4)[0];
    const [result] = evaluatePointsAgainstZones(
      [{ id: "device-1", position: edgePoint }],
      [zone],
      20,
    );
    expect(result.status).toBe("edge");
    expect(result.distance).toBeCloseTo(10, 0);
    expect(result.edgeSide).toBe("outside");
  });

  it("descarta con rapidez puntos alejados del bounding box", () => {
    const [result] = evaluatePointsAgainstZones(
      [{ id: "far", position: { lat: 20, lng: -100 } }],
      [
        {
          type: "polygon",
          vertices: square,
          bounds: polygonBoundsLiteral(square),
        },
      ],
      20,
    );
    expect(result).toMatchObject({ status: "outside", distance: Infinity });
  });

  it("calcula un área positiva para polígonos", () => {
    expect(polygonAreaSquareMeters(square)).toBeGreaterThan(1_000_000);
  });
});
