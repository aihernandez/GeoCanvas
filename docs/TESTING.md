# Pruebas y calidad

## Preparación

```powershell
npm ci
npx playwright install chromium
```

Node.js debe ser 20.19 o posterior. La integración continua usa Node.js 22.

## Comandos

| Comando                 | Alcance                                             |
| ----------------------- | --------------------------------------------------- |
| `npm run lint`          | ESLint sobre aplicación, módulos, scripts y pruebas |
| `npm run format:check`  | Comprueba el formato de Prettier                    |
| `npm run test`          | Ejecuta las pruebas unitarias una vez               |
| `npm run test:watch`    | Vitest interactivo durante desarrollo               |
| `npm run test:coverage` | Unitarias con reporte y umbrales                    |
| `npm run test:e2e`      | Flujos Playwright en Chromium                       |
| `npm run build`         | Build de Vite y artefacto de Sites                  |
| `npm run check`         | Lint, formato, unitarias y build; no incluye E2E    |

Validación local completa:

```powershell
npm run check
npm run test:coverage
npm run test:e2e
```

## Pruebas unitarias

Las 22 pruebas actuales se distribuyen así:

- `tests/geometry.test.js`: distancias, punto en polígono, prioridades,
  proximidad, bounding box, área y transformación estable al mover o
  redimensionar polígonos;
- `tests/formats.test.js`: WKT con nombre, WKT puro, extensión `CIRCLE`, claves
  simples y GeoJSON;
- `tests/configuration.test.js`: JSON Schema, migración 1 a 2, normalización,
  campos inválidos y versiones futuras;
- `tests/point-status-client.test.js`: fallback síncrono y creación diferida del
  Worker.

Los umbrales definidos en `vitest.config.js` son:

| Métrica    | Mínimo |
| ---------- | -----: |
| Líneas     |    75% |
| Funciones  |    80% |
| Sentencias |    70% |
| Ramas      |    55% |

La cobertura se limita a geometría, formatos y configuración. Los flujos de DOM
se validan con Playwright.

## Pruebas E2E

`e2e/app.spec.js` comprueba cinco flujos:

1. arranque completo, contenido principal y ausencia de errores de página;
2. apertura de los diálogos de API, datos y ayuda, con WKT predeterminado;
3. generación desde la interfaz de una configuración JSON versión 2 válida;
4. movimiento y redimensionamiento de un polígono conservando un
   `MVCArray<LatLng>` renderizable y coordenadas correctas;
5. creación de un punto con un mapa simulado, cancelación de la limpieza y
   eliminación confirmada del marcador y de su estado en la interfaz.

`app.js` agrega `data-app-ready="true"` al elemento `html` después de terminar el
bootstrap. Playwright espera esa señal antes de interactuar para evitar carreras
entre la llegada del HTML y la activación de JavaScript.

Las pruebas automáticas no almacenan ni utilizan una API key real.
`e2e/fake-google-maps.js` sustituye la carga externa por contratos estrictos de
Map, Polygon, Rectangle, LatLng, LatLngBounds, MVCArray y
AdvancedMarkerElement. Así valida tanto el tipo de cada vértice como los
marcadores sin llamar servicios de Google.
Antes de publicar un cambio en dibujo o marcadores se debe comprobar manualmente:

- conexión con una key restringida al dominio de prueba;
- creación y edición de polígono y círculo;
- arrastre, renombre, copia y eliminación de puntos;
- estados azul, amarillo y rojo con varios umbrales;
- importación WKT, GeoJSON y configuración JSON;
- encuadre automático y descarga de configuración.

## Integración continua

`.github/workflows/ci.yml` define dos trabajos:

- `quality`: instalación reproducible, lint, formato, cobertura y build;
- `browser`: instalación de Chromium y pruebas E2E.

Se ejecuta en pull requests y pushes a `main` únicamente cuando el repositorio
está alojado o sincronizado con GitHub. El remoto interno de OpenAI Sites no
ejecuta GitHub Actions.

En caso de fallo E2E, CI conserva `playwright-report` durante siete días.

## Actualizaciones automáticas

`.github/dependabot.yml` agrupa dependencias de desarrollo semanalmente y revisa
GitHub Actions cada mes. También requiere un repositorio GitHub para ejecutarse.

Toda actualización debe pasar:

```powershell
npm audit
npm run check
npm run test:coverage
npm run test:e2e
```
