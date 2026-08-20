import { describe, expect, it } from "vitest";
import {
  assertValidConfiguration,
  CURRENT_CONFIG_VERSION,
  migrateConfiguration,
  normalizeConfiguration,
} from "../src/configuration.js";

function version2Configuration() {
  return {
    schema: "geocanvas-map-config",
    version: 2,
    exportedAt: "2026-07-29T00:00:00.000Z",
    settings: { edgeThresholdMeters: 20 },
    view: null,
    zones: [
      {
        name: "Planta",
        zona: "CIRCLE (-99.13 19.43, 500)",
      },
    ],
    points: [
      {
        name: "Equipo 01",
        punto: "POINT (-99.13 19.4354)",
      },
    ],
  };
}

describe("configuration schema and migrations", () => {
  it("valida una configuración actual", () => {
    expect(assertValidConfiguration(version2Configuration())).toBeTruthy();
  });

  it("migra la versión 1 a la versión actual sin mutar el original", () => {
    const legacy = {
      schema: "geocanvas-map-config",
      version: 1,
      zones: [
        {
          type: "circle",
          name: "Planta",
          center: [-99.13, 19.43],
          radiusMeters: 500,
        },
      ],
      points: [
        {
          name: "Equipo 01",
          coordinates: [-99.13, 19.4354],
        },
      ],
    };
    const migrated = migrateConfiguration(legacy);
    expect(migrated.version).toBe(CURRENT_CONFIG_VERSION);
    expect(migrated.zones[0].zona).toContain("CIRCLE");
    expect(migrated.points[0].punto).toContain("POINT");
    expect(legacy.version).toBe(1);
  });

  it("normaliza la configuración a descriptores del mapa", () => {
    const normalized = normalizeConfiguration(version2Configuration());
    expect(normalized.zones[0].type).toBe("circle");
    expect(normalized.points[0].position.lat).toBe(19.4354);
  });

  it("acepta zonas rectángulo en el esquema actual", () => {
    const withRectangle = {
      ...version2Configuration(),
      zones: [{ name: "Bodega", zona: "RECTANGLE (-99.2 19.4, -99.1 19.5)" }],
    };
    expect(assertValidConfiguration(withRectangle)).toBeTruthy();
    const normalized = normalizeConfiguration(withRectangle);
    expect(normalized.zones[0]).toEqual({
      type: "rectangle",
      name: "Bodega",
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    });
  });

  it("acepta clusterPoints como aditivo y opcional", () => {
    expect(
      assertValidConfiguration({
        ...version2Configuration(),
        settings: { edgeThresholdMeters: 20, clusterPoints: true },
      }),
    ).toBeTruthy();
    // Los archivos sin el campo (versiones anteriores a esta funcionalidad)
    // siguen siendo válidos: es opcional, no requiere una versión nueva.
    expect(assertValidConfiguration(version2Configuration())).toBeTruthy();
  });

  it("rechaza propiedades desconocidas y umbrales inválidos", () => {
    const invalid = {
      ...version2Configuration(),
      settings: { edgeThresholdMeters: 0 },
      unexpected: true,
    };
    expect(() => assertValidConfiguration(invalid)).toThrow(/Configuración inválida/);
  });

  it("rechaza versiones futuras", () => {
    expect(() =>
      migrateConfiguration({
        ...version2Configuration(),
        version: CURRENT_CONFIG_VERSION + 1,
      }),
    ).toThrow(/no es compatible/);
  });
});
