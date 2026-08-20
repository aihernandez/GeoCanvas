import { expect, test } from "@playwright/test";
import { installFakeGoogleMaps } from "./fake-google-maps.js";

async function waitForApplication(page) {
  await page.goto("/");
  await page.locator('html[data-app-ready="true"]').waitFor();
}

async function connectFakeMap(page) {
  await installFakeGoogleMaps(page);
  await waitForApplication(page);
  await expect(page.getByText("Google Maps connected")).toBeVisible();
}

test("loads the application with no errors and shows its main controls", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await waitForApplication(page);

  await expect(page).toHaveTitle(/GeoCanvas/);
  await expect(page.getByRole("button", { name: "Configure API" })).toBeVisible();
  await expect(page.getByText("Google Maps not connected")).toBeVisible();
  await expect(page.locator("#mapPlaceholder")).toBeVisible();
  expect(errors).toEqual([]);
});

test("opens the API, data, and help flows", async ({ page }) => {
  await waitForApplication(page);

  await page.getByRole("button", { name: "Configure API" }).click();
  await expect(
    page.getByRole("heading", { name: "Connect Google Maps" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Data" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Map data" })
      .getByRole("heading", { name: "Map data" }),
  ).toBeVisible();
  await expect(page.locator('[data-data-format="wkt"]')).toHaveClass(/active/);
  await page.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Help" }).click();
  await expect(
    page.getByRole("heading", { name: "Draw, inspect and copy" }),
  ).toBeVisible();
});

test("generates a valid configuration from the UI", async ({ page }) => {
  await waitForApplication(page);

  await page.getByRole("button", { name: "Preview" }).click();
  const preview = page.getByRole("dialog", {
    name: "JSON preview",
  });
  await expect(preview).toBeVisible();
  const configuration = JSON.parse(await preview.getByRole("textbox").inputValue());
  expect(configuration).toMatchObject({
    schema: "geocanvas-map-config",
    version: 2,
    settings: { edgeThresholdMeters: 20 },
    zones: [],
    points: [],
  });
});

test("keeps the polygon visible while dragging its bounding box", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Data" }).click();
  await page
    .locator("#zonesDataInput")
    .fill(
      "POLYGON ((-99.14 19.43, -99.13 19.43, -99.13 19.44, -99.14 19.44, -99.14 19.43))",
    );
  await page.getByRole("button", { name: "Load lists" }).click();

  await expect(page.locator("#shapeCount")).toHaveText("1");
  await page.locator("#shapesList").getByText("Polygon 1", { exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => globalThis.__lastFakePolygon.isRenderable()))
    .toBe(true);

  await page.evaluate(() => {
    globalThis.__lastFakeRectangle.simulateBoundsChange({
      north: 19.46,
      south: 19.45,
      east: -99.11,
      west: -99.12,
    });
  });

  await expect
    .poll(() => page.evaluate(() => globalThis.__lastFakePolygon.isRenderable()))
    .toBe(true);

  const movedCoordinates = await page.evaluate(() =>
    globalThis.__lastFakePolygon
      .getPath()
      .getArray()
      .map((point) => [point.lat(), point.lng()]),
  );
  expect(movedCoordinates[0][0]).toBeCloseTo(19.45);
  expect(movedCoordinates[0][1]).toBeCloseTo(-99.12);
  expect(movedCoordinates[2][0]).toBeCloseTo(19.46);
  expect(movedCoordinates[2][1]).toBeCloseTo(-99.11);

  await page.evaluate(() => {
    globalThis.__lastFakeRectangle.simulateBoundsChange({
      north: 19.47,
      south: 19.45,
      east: -99.09,
      west: -99.12,
    });
  });

  await expect
    .poll(() => page.evaluate(() => globalThis.__lastFakePolygon.isRenderable()))
    .toBe(true);
});

test("draws a rectangle with two clicks and classifies it as a zone", async ({
  page,
}) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Draw rectangle" }).click();
  await page.evaluate(() => {
    globalThis.__fakeMap.emit("click", {
      latLng: { lat: () => 19.43, lng: () => -99.14 },
    });
  });
  await page.evaluate(() => {
    globalThis.__fakeMap.emit("click", {
      latLng: { lat: () => 19.44, lng: () => -99.13 },
    });
  });

  await expect(page.locator("#shapeCount")).toHaveText("1");
  await expect(
    page.locator("#shapesList").getByText("Rectangle 1", { exact: true }),
  ).toBeVisible();

  const bounds = await page.evaluate(() => {
    const rectangleBounds = globalThis.__lastFakeRectangle.getBounds();
    return {
      north: rectangleBounds.getNorthEast().lat(),
      east: rectangleBounds.getNorthEast().lng(),
      south: rectangleBounds.getSouthWest().lat(),
      west: rectangleBounds.getSouthWest().lng(),
    };
  });
  expect(bounds.north).toBeCloseTo(19.44);
  expect(bounds.south).toBeCloseTo(19.43);
  expect(bounds.east).toBeCloseTo(-99.13);
  expect(bounds.west).toBeCloseTo(-99.14);
});

test("imports a KML zone with a rectangle and a circle", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Data" }).click();
  await page.locator('[data-data-format="kml"]').click();
  await page.locator("#zonesDataInput").fill(
    `<?xml version="1.0"?><kml><Document>
        <Placemark><name>Warehouse</name><ExtendedData>
          <Data name="shape"><value>Rectangle</value></Data>
          <Data name="west"><value>-99.14</value></Data>
          <Data name="south"><value>19.43</value></Data>
          <Data name="east"><value>-99.13</value></Data>
          <Data name="north"><value>19.44</value></Data>
        </ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>-99.14,19.44,0 -99.13,19.44,0 -99.13,19.43,0 -99.14,19.43,0 -99.14,19.44,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
        <Placemark><name>Coverage</name><ExtendedData>
          <Data name="shape"><value>Circle</value></Data>
          <Data name="centerLng"><value>-99.133209</value></Data>
          <Data name="centerLat"><value>19.432608</value></Data>
          <Data name="radiusMeters"><value>250</value></Data>
        </ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>-99.133209,19.434854,0 -99.133209,19.430362,0 -99.135590,19.432608,0 -99.133209,19.434854,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
      </Document></kml>`,
  );
  await page.getByRole("button", { name: "Load lists" }).click();

  await expect(page.locator("#shapeCount")).toHaveText("2");
  await expect(
    page.locator("#shapesList").getByText("Warehouse", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("#shapesList").getByText("Coverage", { exact: true }),
  ).toBeVisible();
});

test("clears points using the built-in confirmation", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Add points" }).click();
  await page.evaluate(() => {
    globalThis.__fakeMap.emit("click", {
      latLng: {
        lat: () => 19.432608,
        lng: () => -99.133209,
      },
    });
  });
  await expect(page.locator("#pointCount")).toHaveText("1");

  await page.getByRole("button", { name: "Delete all" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Clear the whole map?",
  });
  await expect(confirmation).toBeVisible();
  await expect(page.locator("#clearMapSummary")).toHaveText("1 point");

  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation).toBeHidden();
  await expect(page.locator("#pointCount")).toHaveText("1");

  await page.getByRole("button", { name: "Delete all" }).click();
  await confirmation.getByRole("button", { name: "Clear map" }).click();

  await expect(confirmation).toBeHidden();
  await expect(page.locator("#pointCount")).toHaveText("0");
  await page.getByRole("tab", { name: "Points 0" }).click();
  await expect(page.locator("#pointsEmpty")).toBeVisible();
  await expect(page.locator("#toastText")).toHaveText("Map cleared");
  await expect
    .poll(() => page.evaluate(() => globalThis.__lastFakeMarker.map))
    .toBeNull();
});

test("switches the UI language between English and Spanish", async ({ page }) => {
  await waitForApplication(page);

  await expect(page.getByRole("button", { name: "Configure API" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.locator('.locale-option[data-locale="es"]').click();

  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("button", { name: "Configurar API" })).toBeVisible();
  await expect(page.getByText("Google Maps no conectado")).toBeVisible();
  await expect(page.getByRole("button", { name: "Datos", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ayuda" })).toBeVisible();

  await page.reload();
  await page.locator('html[data-app-ready="true"]').waitFor();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByRole("button", { name: "Configurar API" })).toBeVisible();

  await page.locator('.locale-option[data-locale="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Configure API" })).toBeVisible();
});
