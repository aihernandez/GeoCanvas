import { expect, test } from "@playwright/test";

async function waitForApplication(page) {
  await page.goto("/");
  await page.locator('html[data-app-ready="true"]').waitFor();
}

async function connectFakeMap(page) {
  await page.addInitScript(() => {
    localStorage.setItem("geocanvas-google-maps-key", "test-key");
  });
  await page.route("https://maps.googleapis.com/maps/api/js?**", async (route) => {
    const requestUrl = new URL(route.request().url());
    const callbackName = requestUrl.searchParams.get("callback");
    await route.fulfill({
      contentType: "application/javascript",
      body: `
        class FakeEventSource {
          constructor() {
            this.listeners = new Map();
          }

          addListener(eventName, callback) {
            const listeners = this.listeners.get(eventName) ?? [];
            listeners.push(callback);
            this.listeners.set(eventName, listeners);
            return {
              remove: () => {
                this.listeners.set(
                  eventName,
                  (this.listeners.get(eventName) ?? []).filter(
                    (listener) => listener !== callback,
                  ),
                );
              },
            };
          }

          emit(eventName, event) {
            (this.listeners.get(eventName) ?? []).forEach((listener) =>
              listener(event),
            );
          }
        }

        class FakeMap extends FakeEventSource {
          constructor(element, options) {
            super();
            this.element = element;
            this.center = options.center;
            this.zoom = options.zoom;
            this.options = options;
            window.__fakeMap = this;
          }

          setOptions(options) {
            Object.assign(this.options, options);
          }

          getCenter() {
            return this.center;
          }

          getZoom() {
            return this.zoom;
          }

          setCenter(center) {
            this.center = center;
          }

          setZoom(zoom) {
            this.zoom = zoom;
          }

          panTo(center) {
            this.center = center;
          }

          fitBounds() {}
        }

        class FakeInfoWindow {
          close() {}
          open() {}
          setContent() {}
        }

        class FakeAdvancedMarkerElement extends HTMLElement {
          constructor(options = {}) {
            super();
            this.map = options.map;
            this.position = options.position;
            this.title = options.title;
            this.zIndex = options.zIndex;
            this.mapListeners = new FakeEventSource();
            window.__lastFakeMarker = this;
          }

          addListener(eventName, callback) {
            return this.mapListeners.addListener(eventName, callback);
          }
        }

        customElements.define(
          "fake-advanced-marker",
          FakeAdvancedMarkerElement,
        );

        window.google = {
          maps: {
            CollisionBehavior: { REQUIRED: "required" },
            importLibrary: async (library) =>
              library === "maps"
                ? { Map: FakeMap, InfoWindow: FakeInfoWindow }
                : { AdvancedMarkerElement: FakeAdvancedMarkerElement },
          },
        };
        window[${JSON.stringify(callbackName)}]();
      `,
    });
  });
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
