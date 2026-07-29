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
