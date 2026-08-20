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
        name: "Plant",
        zona: "CIRCLE (-99.13 19.43, 500)",
      },
    ],
    points: [
      {
        name: "Unit 01",
        punto: "POINT (-99.13 19.4354)",
      },
    ],
  };
}

describe("configuration schema and migrations", () => {
  it("validates a current configuration", () => {
    expect(assertValidConfiguration(version2Configuration())).toBeTruthy();
  });

  it("migrates version 1 to the current version without mutating the original", () => {
    const legacy = {
      schema: "geocanvas-map-config",
      version: 1,
      zones: [
        {
          type: "circle",
          name: "Plant",
          center: [-99.13, 19.43],
          radiusMeters: 500,
        },
      ],
      points: [
        {
          name: "Unit 01",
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

  it("normalizes the configuration into map descriptors", () => {
    const normalized = normalizeConfiguration(version2Configuration());
    expect(normalized.zones[0].type).toBe("circle");
    expect(normalized.points[0].position.lat).toBe(19.4354);
  });

  it("accepts rectangle zones in the current schema", () => {
    const withRectangle = {
      ...version2Configuration(),
      zones: [{ name: "Warehouse", zona: "RECTANGLE (-99.2 19.4, -99.1 19.5)" }],
    };
    expect(assertValidConfiguration(withRectangle)).toBeTruthy();
    const normalized = normalizeConfiguration(withRectangle);
    expect(normalized.zones[0]).toEqual({
      type: "rectangle",
      name: "Warehouse",
      bounds: { north: 19.5, south: 19.4, east: -99.1, west: -99.2 },
    });
  });

  it("accepts clusterPoints as additive and optional", () => {
    expect(
      assertValidConfiguration({
        ...version2Configuration(),
        settings: { edgeThresholdMeters: 20, clusterPoints: true },
      }),
    ).toBeTruthy();
    // Files without the field (versions predating this feature) remain
    // valid: it's optional and doesn't require a new version.
    expect(assertValidConfiguration(version2Configuration())).toBeTruthy();
  });

  it("rejects unknown properties and invalid thresholds", () => {
    const invalid = {
      ...version2Configuration(),
      settings: { edgeThresholdMeters: 0 },
      unexpected: true,
    };
    expect(() => assertValidConfiguration(invalid)).toThrow(/Invalid configuration/);
  });

  it("rejects future versions", () => {
    expect(() =>
      migrateConfiguration({
        ...version2Configuration(),
        version: CURRENT_CONFIG_VERSION + 1,
      }),
    ).toThrow(/is not compatible/);
  });
});
