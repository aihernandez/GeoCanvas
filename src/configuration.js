import Ajv2020 from "ajv/dist/2020.js";
import configurationSchema from "../schemas/geocanvas-map-config.schema.json";
import {
  coordinatesToWktPolygon,
  parsePointsWkt,
  parseZonesWkt,
  pointToWkt,
} from "./formats.js";
import {
  CONFIG_SCHEMA_NAME,
  CURRENT_CONFIG_VERSION,
  DEFAULT_EDGE_THRESHOLD_METERS,
  MAX_NAME_LENGTH,
  clampEdgeThreshold,
} from "./constants.js";
import { t } from "./i18n.js";

export { CONFIG_SCHEMA_NAME, CURRENT_CONFIG_VERSION } from "./constants.js";

const ajv = new Ajv2020({ allErrors: true, strict: false });
const validateConfigurationSchema = ajv.compile(configurationSchema);

function migrateVersion1To2(config) {
  const zones = (config.zones ?? []).map((zone, index) => {
    if (zone.type === "polygon") {
      const coordinates = (zone.coordinates ?? []).map(([lng, lat]) => ({
        lat: Number(lat),
        lng: Number(lng),
      }));
      if (
        coordinates.length < 3 ||
        coordinates.some(
          ({ lat, lng }) => !Number.isFinite(lat) || !Number.isFinite(lng),
        )
      ) {
        throw new Error(t("configuration.invalidPolygon", { index: index + 1 }));
      }
      return {
        ...(zone.name ? { name: String(zone.name).slice(0, MAX_NAME_LENGTH) } : {}),
        zona: coordinatesToWktPolygon(coordinates),
      };
    }
    if (zone.type === "circle") {
      const [lng, lat] = zone.center ?? [];
      const radiusMeters = Number(zone.radiusMeters);
      if (![lng, lat, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) {
        throw new Error(t("configuration.invalidCircle", { index: index + 1 }));
      }
      return {
        ...(zone.name ? { name: String(zone.name).slice(0, MAX_NAME_LENGTH) } : {}),
        zona: `CIRCLE (${Number(lng)} ${Number(lat)}, ${radiusMeters})`,
      };
    }
    throw new Error(t("configuration.invalidZoneType", { index: index + 1 }));
  });

  const points = (config.points ?? []).map((point, index) => {
    const [lng, lat] = point.coordinates ?? [];
    if (![lng, lat].every(Number.isFinite)) {
      throw new Error(t("configuration.invalidPoint", { index: index + 1 }));
    }
    return {
      ...(point.name ? { name: String(point.name).slice(0, MAX_NAME_LENGTH) } : {}),
      punto: pointToWkt({ lat: Number(lat), lng: Number(lng) }),
    };
  });

  return {
    schema: CONFIG_SCHEMA_NAME,
    version: 2,
    ...(config.exportedAt ? { exportedAt: config.exportedAt } : {}),
    settings: {
      edgeThresholdMeters: clampEdgeThreshold(
        Number(config.settings?.edgeThresholdMeters) || DEFAULT_EDGE_THRESHOLD_METERS,
      ),
    },
    view: config.view ?? null,
    zones,
    points,
  };
}

const migrations = new Map([[1, migrateVersion1To2]]);

export function migrateConfiguration(input) {
  if (!input || input.schema !== CONFIG_SCHEMA_NAME) {
    throw new Error(t("configuration.notCompatible"));
  }
  if (!Number.isInteger(input.version)) {
    throw new Error(t("configuration.noVersion"));
  }
  if (input.version > CURRENT_CONFIG_VERSION || input.version < 1) {
    throw new Error(
      t("configuration.versionNotCompatible", { version: input.version }),
    );
  }

  let configuration = structuredClone(input);
  while (configuration.version < CURRENT_CONFIG_VERSION) {
    const migrate = migrations.get(configuration.version);
    if (!migrate) {
      throw new Error(
        t("configuration.noMigration", { version: configuration.version }),
      );
    }
    configuration = migrate(configuration);
  }
  return configuration;
}

export function assertValidConfiguration(configuration) {
  if (validateConfigurationSchema(configuration)) return configuration;
  const details = validateConfigurationSchema.errors
    .slice(0, 3)
    .map((error) => `${error.instancePath || "/"} ${error.message}`)
    .join("; ");
  throw new Error(t("configuration.invalidConfig", { details }));
}

export function normalizeConfiguration(input) {
  const configuration = assertValidConfiguration(migrateConfiguration(input));
  return {
    configuration,
    zones: parseZonesWkt(JSON.stringify(configuration.zones)),
    points: parsePointsWkt(JSON.stringify(configuration.points)),
  };
}
