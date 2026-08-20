import { expect, test } from "@playwright/test";
import { installFakeGoogleMaps } from "./fake-google-maps.js";

async function waitForApplication(page) {
  await page.goto("/");
  await page.locator('html[data-app-ready="true"]').waitFor();
}

async function connectFakeMap(page) {
  await installFakeGoogleMaps(page);
  await waitForApplication(page);
  await expect(page.getByText("Google Maps conectado")).toBeVisible();
}

test("carga la aplicación sin errores y muestra sus controles principales", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await waitForApplication(page);

  await expect(page).toHaveTitle(/GeoCanvas/);
  await expect(page.getByRole("button", { name: "Configurar API" })).toBeVisible();
  await expect(page.getByText("Google Maps no conectado")).toBeVisible();
  await expect(page.locator("#mapPlaceholder")).toBeVisible();
  expect(errors).toEqual([]);
});

test("abre los flujos de configuración, datos y ayuda", async ({ page }) => {
  await waitForApplication(page);

  await page.getByRole("button", { name: "Configurar API" }).click();
  await expect(
    page.getByRole("heading", { name: "Conecta Google Maps" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("button", { name: "Datos" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Datos del mapa" })
      .getByRole("heading", { name: "Datos del mapa" }),
  ).toBeVisible();
  await expect(page.locator('[data-data-format="wkt"]')).toHaveClass(/active/);
  await page.getByRole("button", { name: "Cerrar" }).click();

  await page.getByRole("button", { name: "Ayuda" }).click();
  await expect(
    page.getByRole("heading", { name: "Dibuja, inspecciona y copia" }),
  ).toBeVisible();
});

test("genera una configuración válida desde la interfaz", async ({ page }) => {
  await waitForApplication(page);

  await page.getByRole("button", { name: "Visualizar" }).click();
  const preview = page.getByRole("dialog", {
    name: "Vista previa del JSON",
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

test("mantiene visible el polígono al mover su recuadro", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Datos" }).click();
  await page
    .locator("#zonesDataInput")
    .fill(
      "POLYGON ((-99.14 19.43, -99.13 19.43, -99.13 19.44, -99.14 19.44, -99.14 19.43))",
    );
  await page.getByRole("button", { name: "Cargar listas" }).click();

  await expect(page.locator("#shapeCount")).toHaveText("1");
  await page.locator("#shapesList").getByText("Polígono 1", { exact: true }).click();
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

test("dibuja un rectángulo con dos clics y lo clasifica como zona", async ({
  page,
}) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Dibujar rectángulo" }).click();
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
    page.locator("#shapesList").getByText("Rectángulo 1", { exact: true }),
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

test("importa una zona KML con rectángulo y círculo", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Datos" }).click();
  await page.locator('[data-data-format="kml"]').click();
  await page.locator("#zonesDataInput").fill(
    `<?xml version="1.0"?><kml><Document>
        <Placemark><name>Bodega</name><ExtendedData>
          <Data name="shape"><value>Rectangle</value></Data>
          <Data name="west"><value>-99.14</value></Data>
          <Data name="south"><value>19.43</value></Data>
          <Data name="east"><value>-99.13</value></Data>
          <Data name="north"><value>19.44</value></Data>
        </ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>-99.14,19.44,0 -99.13,19.44,0 -99.13,19.43,0 -99.14,19.43,0 -99.14,19.44,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
        <Placemark><name>Cobertura</name><ExtendedData>
          <Data name="shape"><value>Circle</value></Data>
          <Data name="centerLng"><value>-99.133209</value></Data>
          <Data name="centerLat"><value>19.432608</value></Data>
          <Data name="radiusMeters"><value>250</value></Data>
        </ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>-99.133209,19.434854,0 -99.133209,19.430362,0 -99.135590,19.432608,0 -99.133209,19.434854,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
      </Document></kml>`,
  );
  await page.getByRole("button", { name: "Cargar listas" }).click();

  await expect(page.locator("#shapeCount")).toHaveText("2");
  await expect(
    page.locator("#shapesList").getByText("Bodega", { exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("#shapesList").getByText("Cobertura", { exact: true }),
  ).toBeVisible();
});

test("limpia puntos usando la confirmación integrada", async ({ page }) => {
  await connectFakeMap(page);

  await page.getByRole("button", { name: "Agregar puntos" }).click();
  await page.evaluate(() => {
    globalThis.__fakeMap.emit("click", {
      latLng: {
        lat: () => 19.432608,
        lng: () => -99.133209,
      },
    });
  });
  await expect(page.locator("#pointCount")).toHaveText("1");

  await page.getByRole("button", { name: "Eliminar todo" }).click();
  const confirmation = page.getByRole("dialog", {
    name: "¿Limpiar todo el mapa?",
  });
  await expect(confirmation).toBeVisible();
  await expect(page.locator("#clearMapSummary")).toHaveText("1 punto");

  await confirmation.getByRole("button", { name: "Cancelar" }).click();
  await expect(confirmation).toBeHidden();
  await expect(page.locator("#pointCount")).toHaveText("1");

  await page.getByRole("button", { name: "Eliminar todo" }).click();
  await confirmation.getByRole("button", { name: "Limpiar mapa" }).click();

  await expect(confirmation).toBeHidden();
  await expect(page.locator("#pointCount")).toHaveText("0");
  await page.getByRole("tab", { name: "Puntos 0" }).click();
  await expect(page.locator("#pointsEmpty")).toBeVisible();
  await expect(page.locator("#toastText")).toHaveText("Mapa limpio");
  await expect
    .poll(() => page.evaluate(() => globalThis.__lastFakeMarker.map))
    .toBeNull();
});
