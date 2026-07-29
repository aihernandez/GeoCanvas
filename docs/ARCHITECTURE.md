# Arquitectura de GeoCanvas

## Objetivo

GeoCanvas es una aplicación de una sola página, sin framework y sin backend
propio. Google Maps proporciona el lienzo y los overlays; el navegador mantiene
el estado, calcula las relaciones espaciales y genera los formatos de
intercambio.

## Flujo principal

```mermaid
flowchart LR
    HTML[index.html] --> APP[app.js]
    APP --> UI[src/ui.js]
    APP --> LIST[src/keyed-list.js]
    APP --> GEO[src/geometry.js]
    APP --> FORMAT[src/formats.js]
    APP --> ENGINE[src/point-status-client.js]
    ENGINE -->|carga grande| WORKER[src/point-status.worker.js]
    WORKER --> GEO
    APP -->|importación JSON| CONFIG[src/configuration.js]
    CONFIG --> SCHEMA[JSON Schema]
    CONFIG --> FORMAT
    APP --> MAP[Google Maps JavaScript API]
```

`app.js` es el adaptador entre Google Maps, el DOM y los módulos puros. Los
módulos de geometría, formatos y configuración no conocen overlays de Google
Maps; trabajan con objetos literales serializables.

## Estado de la sesión

El estado se conserva en memoria mientras la pestaña permanece abierta:

- `shapes`: zonas con identificador, nombre, tipo, overlay y listeners;
- `points`: dispositivos con marcador, nombre, posición y estado espacial;
- selección y modo de dibujo;
- formato visible para zonas, puntos y listas;
- umbral de proximidad;
- overlays temporales para dibujos y redimensionamiento;
- actualización pendiente agrupada por frame.

La API key no forma parte de este estado exportable. Solo se escribe en
`localStorage` cuando el usuario activa **Recordar en este navegador**.

## Ciclo de actualización

1. Un evento de Google Maps modifica una zona o un punto.
2. Los eventos continuos se agrupan con `requestAnimationFrame`.
3. Las zonas se convierten una vez a descriptores literales:
   - círculo: centro y radio;
   - polígono: vértices y bounding box.
4. El motor clasifica los puntos como `inside`, `edge`, `outside` o
   `unassigned`.
5. Se actualizan marcadores, textos y clases existentes.
6. Las listas se reconcilian por identificador; no se reinstalan listeners por
   cada render.

La prioridad cuando existen varias zonas es:

```text
inside > edge > outside > unassigned
```

## Redimensionamiento de polígonos

Al abrir el recuadro de redimensionamiento, `app.js` captura una instantánea de
los vértices y del bounding box originales. Cada evento `bounds_changed`
transforma esa instantánea hacia los límites actuales mediante
`transformVerticesToBounds()`; no vuelve a transformar el resultado del evento
anterior. Los límites transitorios vacíos o degenerados se ignoran.

Esta estrategia evita acumular errores de punto flotante y depender de la
identidad o mutabilidad de los objetos `LatLngBounds` de Google Maps durante un
arrastre.

El path obtenido con `Polygon.getPath()` es un `MVCArray<LatLng>`. Por ello,
antes de llamar `setAt()` o `push()`, cada coordenada transformada se convierte
explícitamente con `new google.maps.LatLng(...)`. Los objetos literales
`{ lat, lng }` solo se entregan a métodos cuyo contrato declara esa conversión,
como el constructor de `Polygon` o `setPath()`.

## Cálculo en Web Worker

`src/point-status-client.js` calcula la complejidad como el número de puntos por
el número de zonas, usando al menos uno como multiplicador. Por debajo de 500
comparaciones utiliza la ruta síncrona para evitar el costo de mensajería.

Al alcanzar el umbral:

- crea el Worker de forma diferida;
- envía únicamente objetos serializables;
- ignora resultados de revisiones anteriores;
- si el Worker falla, ejecuta la misma función de manera síncrona;
- termina el Worker al desechar el motor.

La implementación compartida está en `src/geometry.js`, por lo que ambas rutas
aplican exactamente las mismas reglas.

## Inventario de archivos JavaScript

### Runtime

`app.js` ya existía y se conservó como punto de entrada. Los archivos bajo
`src/` fueron creados para extraer responsabilidades del antiguo archivo
monolítico.

| Archivo                      | Origen      | Responsabilidad                                            |
| ---------------------------- | ----------- | ---------------------------------------------------------- |
| `app.js`                     | Actualizado | Estado, overlays, eventos, popups y coordinación general   |
| `src/constants.js`           | Nuevo       | Nombre y versión actual del esquema                        |
| `src/geometry.js`            | Nuevo       | Distancias, polígonos, áreas, límites y clasificación pura |
| `src/formats.js`             | Nuevo       | Parseo y serialización WKT/GeoJSON                         |
| `src/configuration.js`       | Nuevo       | Migración, validación Ajv y normalización                  |
| `src/ui.js`                  | Nuevo       | Selectores, modales, iconos, portapapeles y toast          |
| `src/keyed-list.js`          | Nuevo       | Reconciliación incremental de nodos del DOM                |
| `src/point-status-client.js` | Nuevo       | Selección síncrona/Worker, revisiones y fallback           |
| `src/point-status.worker.js` | Nuevo       | Entrada del Worker y envío de resultados                   |
| `scripts/prepare-sites.mjs`  | Actualizado | Empaquetado del build para OpenAI Sites                    |

### Tooling y pruebas

Todos los siguientes archivos JavaScript fueron creados durante la
modernización:

| Archivo                             | Responsabilidad                                                   |
| ----------------------------------- | ----------------------------------------------------------------- |
| `eslint.config.js`                  | Reglas ESLint para código de navegador, Node.js, Worker y pruebas |
| `vitest.config.js`                  | Alcance de Vitest, cobertura y umbrales                           |
| `playwright.config.js`              | Servidor de prueba, Chromium, reintentos y evidencias             |
| `tests/geometry.test.js`            | Geometría y clasificación                                         |
| `tests/formats.test.js`             | WKT y GeoJSON                                                     |
| `tests/configuration.test.js`       | JSON Schema y migraciones                                         |
| `tests/point-status-client.test.js` | Ruta síncrona y Worker diferido                                   |
| `e2e/fake-google-maps.js`           | Contratos simulados de overlays, bounds, paths y marcadores       |
| `e2e/app.spec.js`                   | Arranque y flujos principales en navegador                        |

## Build y publicación

Vite divide el cliente en:

- bundle inicial;
- Worker de clasificación;
- chunk diferido de configuración, Ajv y JSON Schema.

`scripts/prepare-sites.mjs` incorpora los assets producidos en
`dist/server/index.js`, agrega encabezados de seguridad y define caché inmutable
para archivos con hash. OpenAI Sites publica únicamente una versión guardada que
apunta a un commit existente en el remoto.

## Límites arquitectónicos

- No existe persistencia automática ni sincronización entre pestañas.
- Los cálculos son apropiados para inspección y geocercas, no para catastro.
- No se admiten huecos, `MultiPolygon`, líneas ni rutas.
- Los círculos usan una extensión WKT propia y una aproximación GeoJSON.
- La disponibilidad y facturación del mapa dependen de Google Maps.
