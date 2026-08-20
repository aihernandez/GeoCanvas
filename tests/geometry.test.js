import { describe, expect, it } from "vitest";
import {
  circleCoordinates,
  distanceMeters,
  evaluatePointsAgainstZones,
  pointInPolygon,
  polygonAreaSquareMeters,
  polygonBoundsLiteral,
  pointZoneState,
  rectangleVertices,
  transformVerticesToBounds,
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
  it("mueve un poligono usando siempre la instantanea original", () => {
    const sourceBounds = polygonBoundsLiteral(square);
    const targetBounds = {
      north: sourceBounds.north + 1,
      south: sourceBounds.south + 1,
      east: sourceBounds.east - 2,
      west: sourceBounds.west - 2,
    };

    const firstMove = transformVerticesToBounds(square, sourceBounds, targetBounds);
    const repeatedMove = transformVerticesToBounds(square, sourceBounds, targetBounds);

    expect(repeatedMove).toEqual(firstMove);
    expect(repeatedMove).toEqual(
      square.map((vertex) => ({
        lat: vertex.lat + 1,
        lng: vertex.lng - 2,
      })),
    );
    expect(square[0]).toEqual({ lat: 19.43, lng: -99.14 });
  });

  it("escala un poligono al nuevo bounding box", () => {
    const sourceBounds = polygonBoundsLiteral(square);
    const targetBounds = {
      north: sourceBounds.south + 0.02,
      south: sourceBounds.south,
      east: sourceBounds.west + 0.03,
      west: sourceBounds.west,
    };

    const transformed = transformVerticesToBounds(square, sourceBounds, targetBounds);

    expect(transformed).not.toBeNull();
    expect(transformed[0]).toEqual({ lat: 19.43, lng: -99.14 });
    expect(transformed[1].lat).toBeCloseTo(19.43);
    expect(transformed[1].lng).toBeCloseTo(-99.11);
    expect(transformed[2].lat).toBeCloseTo(19.45);
    expect(transformed[2].lng).toBeCloseTo(-99.11);
    expect(transformed[3].lat).toBeCloseTo(19.45);
    expect(transformed[3].lng).toBeCloseTo(-99.14);
  });

  it("ignora bounding boxes transitorios degenerados", () => {
    const sourceBounds = polygonBoundsLiteral(square);
    const collapsedBounds = { ...sourceBounds, east: sourceBounds.west };

    expect(transformVerticesToBounds(square, sourceBounds, collapsedBounds)).toBeNull();
  });

  it("convierte los límites de un rectángulo en sus 4 esquinas", () => {
    const bounds = { north: 19.44, south: 19.43, east: -99.13, west: -99.14 };
    expect(rectangleVertices(bounds)).toEqual([
      { lat: 19.44, lng: -99.14 },
      { lat: 19.44, lng: -99.13 },
      { lat: 19.43, lng: -99.13 },
      { lat: 19.43, lng: -99.14 },
    ]);
  });

  it("clasifica un rectángulo igual que el polígono equivalente", () => {
    const bounds = polygonBoundsLiteral(square);
    const rectangleZone = { type: "rectangle", bounds };
    const polygonZone = { type: "polygon", vertices: square, bounds };

    const inside = { lat: 19.435, lng: -99.135 };
    const outside = { lat: 20, lng: -100 };

    expect(pointZoneState(inside, rectangleZone, 20)).toEqual(
      pointZoneState(inside, polygonZone, 20),
    );
    expect(pointZoneState(outside, rectangleZone, 20)).toEqual(
      pointZoneState(outside, polygonZone, 20),
    );
  });
});
