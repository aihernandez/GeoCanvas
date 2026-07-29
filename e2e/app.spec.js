import { expect, test } from "@playwright/test";

async function waitForApplication(page) {
  await page.goto("/");
  await page.locator('html[data-app-ready="true"]').waitFor();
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
