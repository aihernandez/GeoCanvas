import { t } from "../i18n.js";
import { wkt } from "./wkt.js";
import { geojson } from "./geojson.js";
import { kml } from "./kml.js";

export const FORMATS = [wkt, geojson, kml];

export function getFormat(id) {
  const format = FORMATS.find((entry) => entry.id === id);
  if (!format) throw new Error(t("formats.unknownFormat", { id }));
  return format;
}

export * from "./wkt.js";
export * from "./geojson.js";
export * from "./kml.js";
