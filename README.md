# GeoCanvas

GeoCanvas es una aplicación web para crear, editar, inspeccionar e intercambiar
zonas geográficas y puntos sobre Google Maps. Está pensada para preparar y
validar configuraciones de geocercas: permite dibujar polígonos o círculos,
ubicar dispositivos y comprobar visualmente si cada punto está dentro, cerca de
la orilla o fuera de una zona.

La aplicación se ejecuta completamente en el navegador. No requiere backend ni
base de datos para editar el mapa.

## Aplicación publicada

[Abrir GeoCanvas](https://mapa-geometrias-wkt.ivn1021.chatgpt.site)

El sitio publicado es privado y requiere acceso autorizado.

## Documentación técnica

- [Arquitectura y flujo de datos](docs/ARCHITECTURE.md)
- [Formato de configuración y migraciones](docs/CONFIGURATION.md)
- [Pruebas, cobertura y CI](docs/TESTING.md)
- [Soporte de navegadores y dependencias](docs/DEPENDENCY_POLICY.md)

## Funcionalidades

### Polígonos y círculos

- Dibujo manual de polígonos mediante clics sobre el mapa.
- Finalización del polígono con doble clic o `Enter`.
- Creación de círculos indicando visualmente su centro y radio.
- Selección, edición y arrastre de las zonas.
- Edición de vértices de los polígonos.
- **Redimensionar y mover un polígono con un recuadro** (bounding box): al
  dibujar o seleccionar un polígono aparece **automáticamente** un rectángulo con
  manijas a su alrededor. Arrastrar una manija **escala** toda la geometría
  proporcionalmente (agrandar/achicar); arrastrar el cuerpo del recuadro **mueve**
  la zona. Un **clic** sobre el recuadro lo quita y pasa a la **edición de
  vértices** del polígono; volver a clickear la zona re-habilita el recuadro. El
  recuadro se quita al perder el foco (clic en el mapa vacío u otra zona) y
  reaparece al seleccionarla. Para círculos se usa el radio.
- Modificación del centro y radio de los círculos.
- Nombres editables para polígonos y círculos.
- Centrado individual de una zona en el mapa.
- Eliminación individual o limpieza completa del mapa. La limpieza muestra una
  confirmación integrada con el total de zonas y puntos que se eliminarán.
- Visualización del número de vértices y área aproximada de un polígono.
- Visualización del radio de un círculo.
- Exportación y copia de la zona seleccionada como WKT o GeoJSON.
- **Edición por WKT**: con la zona seleccionada y el formato en WKT, se puede
  editar el texto de coordenadas del polígono (o círculo) y pulsar **Aplicar
  cambios** para actualizar la geometría en el mapa.

### Puntos o dispositivos

- Creación de uno o varios puntos, incluso dentro de un polígono o círculo.
- Creación de un punto a una **distancia exacta del borde** de la zona
  seleccionada, desde su panel: la distancia en metros, el rumbo en grados (0° =
  norte — la dirección alrededor de la zona) y una casilla **adentro / afuera** del
  borde. `0` m = justo en el borde. Funciona para círculos y polígonos (en el
  polígono se calcula el cruce del rumbo con el perímetro). Ideal para ubicar un
  dispositivo exactamente en el borde o dentro de la banda de una geocerca sin
  arrastrar.
- Marcadores arrastrables.
- Lista numerada de todos los puntos; el número por defecto (`Punto N`) sigue la
  posición en la lista y se **renumera al eliminar** (los nombres personalizados se
  conservan).
- Centrado, renombrado, copia de coordenadas y eliminación individual.
- Popup al hacer clic sobre un marcador con:
  - nombre del punto;
  - latitud y longitud;
  - botón para copiar las coordenadas;
  - botón para eliminar el punto;
  - edición del nombre con doble clic, `Enter` o `F2`;
  - **edición de las coordenadas** con doble clic sobre ellas (formato `lat, lng`);
  - distancia a la orilla más cercana cuando el punto está en estado amarillo;
  - indicación de si el punto está del lado interior o exterior de esa orilla.
- El botón de **editar** de cada punto (en la lista) permite cambiar el nombre y
  las coordenadas en el mismo diálogo.
- Exportación conjunta como lista de coordenadas, WKT `MULTIPOINT` o GeoJSON.

### Importación y exportación

- Textarea independiente para zonas y puntos.
- Formato seleccionable entre WKT y GeoJSON; WKT es el predeterminado.
- Nombres opcionales asociados a cada geometría.
- Posibilidad de reemplazar los elementos actuales o agregar los importados.
- Lectura de una configuración JSON completa mediante:
  - selector de archivo;
  - arrastrar y soltar el archivo sobre la aplicación.
- Descarga de toda la configuración desde la barra lateral.
- Botón **Visualizar** junto a _Descargar configuración_: genera una vista previa
  del JSON y permite copiarla sin descargar el archivo. Las fechas de exportación
  y trayectoria se recalculan al pulsar **Descargar configuración**.
- Restauración de zonas, puntos, nombres y distancia de proximidad.
- Encuadre automático de todos los polígonos y círculos después de cargar un
  archivo. Si el archivo no contiene zonas, se encuadran los puntos.
- La API key de Google Maps nunca se incluye en la exportación.

### Navegación

- Encuadre manual de todos los objetos del mapa.
- Centrado mediante la ubicación actual del navegador.
- Ajuste automático de la vista al importar datos.
- Diseño adaptable para escritorio y pantallas móviles.

## Estados de los puntos

La distancia de proximidad se configura en la barra lateral. El valor
predeterminado es **20 metros** y la interfaz acepta valores de **1 a 10 000
metros**.

- **Azul — Dentro:** el punto está dentro de al menos una zona y a una distancia
  del perímetro mayor que el umbral.
- **Amarillo — En orilla:** la distancia mínima al perímetro es menor o igual al
  umbral configurado. Se aplica tanto desde el interior como desde el exterior.
- **Rojo — Fuera:** el punto está fuera de todas las zonas y no está dentro del
  umbral de ninguna orilla.
- **Sin estado:** todavía no existen zonas contra las cuales evaluar el punto.

Si hubiera zonas superpuestas, la prioridad es:

```text
Dentro > En orilla > Fuera
```

Para círculos, la distancia se obtiene comparando la distancia al centro contra
el radio. Para polígonos, se calcula la distancia mínima a cualquiera de sus
segmentos.

## Formatos de datos

Las coordenadas WKT y GeoJSON siguen el orden:

```text
longitud latitud
```

Las coordenadas mostradas y exportadas se redondean a seis decimales.

### Zonas WKT con nombre

La lista de zonas se representa como un objeto JSON o como un arreglo de objetos.
El nombre es opcional y la geometría se conserva como texto WKT en `zona`:

```json
[
  {
    "name": "Zona Norte",
    "zona": "POLYGON ((-99.170379 19.519713, -99.244537 19.478288, -99.195442 19.464369, -99.154243 19.497383, -99.170379 19.519713))"
  },
  {
    "name": "Cobertura 01",
    "zona": "CIRCLE (-99.133209 19.432608, 250)"
  }
]
```

### Puntos WKT con nombre

Los puntos utilizan la propiedad `punto`:

```json
[
  {
    "name": "Equipo 01",
    "punto": "POINT (-99.133209 19.432608)"
  },
  {
    "name": "Equipo 02",
    "punto": "POINT (-99.152100 19.447800)"
  }
]
```

El importador WKT acepta:

- un arreglo JSON de objetos;
- un único objeto JSON;
- las claves simples `name`, `zona` y `punto` sin comillas;
- una geometría WKT pura sin nombre;
- varias geometrías WKT, una por línea;
- el formato anterior `@name="Nombre"; WKT`.

Ejemplo de WKT puro válido:

```text
POLYGON ((-99.170379 19.519713, -99.244537 19.478288, -99.195442 19.464369, -99.154243 19.497383, -99.170379 19.519713))
```

`CIRCLE (longitud latitud, radio_metros)` es una extensión propia de GeoCanvas,
ya que WKT no define una geometría circular mediante centro y radio.

### GeoJSON

Se aceptan:

- un `Feature`;
- un `FeatureCollection`;
- un arreglo de objetos `Feature`.

Los nombres se leen desde `properties.name`.

Los polígonos utilizan una geometría GeoJSON `Polygon`. Los círculos se
intercambian como un `Polygon` aproximado y agregan estas propiedades:

```json
{
  "name": "Cobertura 01",
  "shape": "Circle",
  "center": [-99.133209, 19.432608],
  "radiusMeters": 250
}
```

El perímetro exportado de un círculo contiene 72 segmentos. Las propiedades
`center` y `radiusMeters` permiten reconstruir el círculo original al volverlo
a cargar.

### Exportación de todos los puntos

La pestaña de puntos ofrece tres salidas:

- **Lista:** una coordenada `latitud, longitud` por línea.
- **WKT:** una geometría `MULTIPOINT`.
- **GeoJSON:** un `FeatureCollection` con un `Point` por dispositivo y el nombre
  en `properties.name`.

## Archivo de configuración completo

El botón **Descargar configuración** genera un archivo JSON con el esquema
`geocanvas-map-config`, actualmente en la versión 2:

```json
{
  "schema": "geocanvas-map-config",
  "version": 2,
  "exportedAt": "2026-07-29T00:00:00.000Z",
  "settings": {
    "edgeThresholdMeters": 20
  },
  "view": {
    "center": [-99.133209, 19.432608],
    "zoom": 12
  },
  "zones": [
    {
      "name": "Zona Norte",
      "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"
    }
  ],
  "points": [
    {
      "name": "Equipo 01",
      "punto": "POINT (-99.133209 19.432608)"
    }
  ]
}
```

La carga sigue siendo compatible con archivos `geocanvas-map-config` versión 1.
Antes de restaurar, la configuración pasa por una migración explícita a la
versión actual y después se valida con el JSON Schema de
`schemas/geocanvas-map-config.schema.json`. Los archivos con versiones futuras,
campos desconocidos o valores fuera de rango se rechazan con un mensaje
descriptivo. Al restaurar un archivo completo se reemplaza el contenido actual
del mapa.

La referencia completa del contrato, sus restricciones y el procedimiento para
crear una versión futura está en
[`docs/CONFIGURATION.md`](docs/CONFIGURATION.md).

### Trayectoria (opcional)

Por defecto la exportación es **plana**: los puntos van en `points` sin orden ni
tiempo. Si se marca **Incluir trayectoria** antes de descargar, se agrega además un
objeto `trajectory` con los puntos **en orden de la lista**, cada uno con un
timestamp (`t`, espaciados por el _intervalo_ configurable) y una precisión
(`accuracy_m`). Representa un dispositivo **moviéndose** — para simular su recorrido
frame a frame, no solo posiciones sueltas:

```json
{
  "schema": "geocanvas-map-config",
  "version": 2,
  "settings": { "edgeThresholdMeters": 20 },
  "zones": [{ "name": "Planta", "zona": "CIRCLE (-99.13 19.43, 500)" }],
  "points": [{ "name": "Equipo 01", "punto": "POINT (-99.13 19.4354)" }],
  "trajectory": {
    "path": [
      {
        "name": "Equipo 01",
        "punto": "POINT (-99.13 19.4354)",
        "t": "2026-07-29T10:00:00.000Z",
        "accuracy_m": 10
      }
    ]
  }
}
```

`points` sigue estando (para consumidores planos); `trajectory` es aditivo. Al
importar un archivo, `trajectory` se ignora (los puntos se recargan de `points`).

## Tecnologías

| Tecnología                 | Uso                                                                |
| -------------------------- | ------------------------------------------------------------------ |
| HTML5                      | Estructura semántica de la aplicación y modales                    |
| CSS3                       | Diseño responsive, estados visuales y componentes                  |
| JavaScript ES Modules      | Módulos separados de mapa, UI, geometría, formatos y configuración |
| Web Workers                | Clasificación de puntos fuera del hilo principal en cargas grandes |
| Ajv 8                      | Validación del archivo de configuración mediante JSON Schema       |
| Google Maps JavaScript API | Mapa, polígonos, círculos, límites e InfoWindow                    |
| Advanced Markers           | Marcadores arrastrables y clicables                                |
| Vite 7                     | Servidor de desarrollo y compilación                               |
| Vitest                     | Pruebas unitarias de geometría, formatos y migraciones             |
| Playwright                 | Pruebas de los flujos principales en Chromium                      |
| ESLint y Prettier          | Análisis estático y formato reproducible                           |
| GitHub Actions             | Lint, cobertura, build y pruebas E2E por commit/PR                 |
| Node.js                    | Script de preparación del artefacto de publicación                 |
| Lucide 0.468.0             | Iconografía cargada desde CDN                                      |
| Google Fonts               | Tipografías Manrope y DM Mono                                      |
| OpenAI Sites               | Alojamiento de la aplicación compilada                             |

No se utiliza un framework frontend, una base de datos, un backend ni una
librería geoespacial externa.

## Arquitectura

La aplicación mantiene en memoria dos colecciones principales:

- `shapes`: polígonos y círculos con su nombre y overlay de Google Maps;
- `points`: marcadores con nombre, posición y estado respecto a las zonas.

Cada edición de una zona, movimiento de un punto o cambio del umbral vuelve a
calcular los estados. La serialización WKT, GeoJSON y JSON se realiza directamente
en el navegador.

`app.js` funciona como orquestador del mapa y delega las responsabilidades
reutilizables a módulos independientes.

### Archivos JavaScript creados en la modernización

Estos son los archivos nuevos que ejecuta la aplicación:

| Archivo                      | Para qué sirve                                                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `src/constants.js`           | Centraliza el nombre y la versión actual del esquema de configuración.                                                              |
| `src/geometry.js`            | Contiene distancias, áreas, punto-en-polígono, proximidad al borde y clasificación de puntos. No depende del DOM ni de Google Maps. |
| `src/formats.js`             | Convierte zonas y puntos entre objetos, WKT y GeoJSON; también valida las geometrías importadas.                                    |
| `src/configuration.js`       | Migra configuraciones antiguas, valida JSON Schema con Ajv y produce descriptores listos para el mapa. Se carga de forma diferida.  |
| `src/ui.js`                  | Agrupa selectores DOM, modales, notificaciones, iconos y copia al portapapeles.                                                     |
| `src/keyed-list.js`          | Actualiza listas por identificador, reutilizando nodos existentes en vez de reconstruir todo el HTML.                               |
| `src/point-status-client.js` | Decide si la clasificación se ejecuta de forma síncrona o en Worker, controla revisiones y aplica el fallback.                      |
| `src/point-status.worker.js` | Recibe puntos y zonas en segundo plano, ejecuta la clasificación compartida y devuelve los resultados.                              |

También se crearon estos archivos JavaScript para calidad y automatización:

| Archivo                             | Para qué sirve                                                                                                   |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `eslint.config.js`                  | Configuración flat de ESLint para navegador, Node.js, Worker y pruebas.                                          |
| `vitest.config.js`                  | Configura las pruebas unitarias, archivos incluidos, cobertura y umbrales mínimos.                               |
| `playwright.config.js`              | Configura Chromium, el servidor Vite, reintentos, trazas y capturas E2E.                                         |
| `tests/geometry.test.js`            | Prueba cálculos geométricos y estados de proximidad.                                                             |
| `tests/formats.test.js`             | Prueba importación y exportación WKT/GeoJSON.                                                                    |
| `tests/configuration.test.js`       | Prueba JSON Schema, migraciones y rechazo de configuraciones inválidas.                                          |
| `tests/point-status-client.test.js` | Prueba el fallback síncrono y la activación diferida del Worker.                                                 |
| `e2e/fake-google-maps.js`           | Simula los contratos de Map, Polygon, Rectangle, MVCArray y AdvancedMarkerElement sin utilizar una API key real. |
| `e2e/app.spec.js`                   | Prueba en navegador el arranque, datos, ayuda, limpieza y movimiento/redimensionamiento de polígonos.            |

Archivos JavaScript que ya existían y fueron actualizados:

| Archivo                     | Cambio                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------ |
| `app.js`                    | Pasó de concentrar toda la lógica a coordinar el mapa y consumir los módulos nuevos. |
| `scripts/prepare-sites.mjs` | Se reformateó y continúa generando el artefacto compatible con OpenAI Sites.         |

El flujo entre módulos, el ciclo de actualización y los límites de cada
responsabilidad se documentan en
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

### Estrategia de rendimiento

- Los eventos continuos de edición y redimensionamiento se agrupan con
  `requestAnimationFrame`, de modo que solo se procesa un refresco por frame.
- Los vértices, límites, centros y radios se leen una vez por ciclo de
  clasificación, no una vez por cada punto.
- Antes de recorrer los segmentos de un polígono se calcula la distancia de cada
  punto a su bounding box. Los puntos claramente alejados se descartan sin hacer
  el cálculo geométrico completo.
- Las listas de zonas y puntos se reconcilian por identificador. Agregar,
  eliminar, mover o renombrar conserva los nodos existentes y usa listeners
  delegados.
- Cuando solo cambia el estado de proximidad se actualizan únicamente las clases
  y etiquetas afectadas.
- Al superar 500 comparaciones punto-zona, la clasificación se ejecuta en un Web
  Worker cargado de forma diferida. Si el Worker no está disponible, se usa la
  misma implementación de forma síncrona.
- Ajv y el JSON Schema se cargan dinámicamente solo al importar una
  configuración completa.
- Los listeners y overlays temporales se eliminan al borrar o reemplazar
  elementos.
- El build usa nombres de assets con hash, caché inmutable para assets versionados
  y compresión del proveedor de hosting.

El build de Vite genera los archivos estáticos. Posteriormente,
`scripts/prepare-sites.mjs` los incorpora a `dist/server/index.js`, que funciona
como el punto de entrada del hosting y agrega encabezados básicos de seguridad y
reglas de caché.

## Requisitos y soporte

- Node.js 20.19 o posterior.
- npm.
- Una API key de Google Cloud.
- **Maps JavaScript API** habilitada en el proyecto de Google Cloud.
- Una de las dos versiones estables más recientes de Chrome, Edge, Firefox o
  Safari.

La geolocalización es opcional y requiere permiso del navegador.
La política completa de soporte y actualización está en
[`docs/DEPENDENCY_POLICY.md`](docs/DEPENDENCY_POLICY.md).

## Ejecución local

```powershell
npm install
npm run dev
```

Abre la URL indicada por Vite y selecciona **Configurar API**.

### Scripts disponibles

```powershell
# Servidor de desarrollo
npm run dev

# Build de producción y artefacto para Sites
npm run build

# Vista previa del build de Vite
npm run preview

# Lint y formato
npm run lint
npm run format:check

# Pruebas unitarias y cobertura
npm run test
npm run test:coverage

# Pruebas E2E en Chromium
npm run test:e2e

# Validación rápida: lint, formato, unitarias y build
npm run check

# Validación completa, incluida cobertura y navegador
npm run check
npm run test:coverage
npm run test:e2e
```

La salida de producción se genera en `dist/`.

## Calidad e integración continua

Vitest cubre las reglas geométricas, WKT/GeoJSON, JSON Schema, migraciones y la
selección síncrona/Worker. Playwright comprueba que la aplicación complete su
arranque, que se puedan abrir los flujos de API, datos y ayuda, y que la vista
previa produzca una configuración válida.

El workflow `.github/workflows/ci.yml` ejecuta estas verificaciones en cada pull
request y push a `main` cuando el repositorio está alojado o sincronizado con
GitHub. En el remoto interno de OpenAI Sites esos archivos quedan versionados,
pero no se ejecutan por sí solos. La misma condición aplica a Dependabot.

Los comandos, umbrales, alcance y comprobaciones manuales de Google Maps están
detallados en [`docs/TESTING.md`](docs/TESTING.md).

## Configuración de Google Maps

1. Crea o selecciona un proyecto en Google Cloud.
2. Habilita **Maps JavaScript API**.
3. Crea una API key.
4. Restringe la clave por referente HTTP a los dominios permitidos.
5. Abre **Configurar API** en GeoCanvas e ingresa la clave.
6. Activa **Recordar en este navegador** únicamente en un equipo confiable si
   deseas conservarla entre sesiones.

La API se carga con el canal `weekly` y las librerías necesarias se solicitan
mediante `google.maps.importLibrary()`.

## Privacidad y seguridad

- La aplicación no envía las geometrías a un backend propio.
- Los datos del mapa permanecen en la memoria de la pestaña hasta descargarlos.
- La API key solo se guarda si el usuario activa la opción para recordarla.
- Cuando se recuerda, la clave se almacena en `localStorage`.
- La API key no se agrega a WKT, GeoJSON ni al archivo de configuración.
- La clave se usa desde el navegador, por lo que debe protegerse con
  restricciones de referente HTTP y restricciones de API en Google Cloud.
- La ubicación del usuario solo se solicita al utilizar la acción
  **Mi ubicación** y no se incluye automáticamente en las exportaciones.

## Estructura del proyecto

```text
maps/
├── .github/                  # CI y actualizaciones automatizadas
├── .openai/hosting.json      # Identificador del proyecto de Sites
├── docs/                     # Arquitectura, configuración, pruebas y soporte
├── e2e/                      # Pruebas Playwright
├── schemas/                  # JSON Schema de configuración
├── scripts/                  # Empaquetado para Sites
├── src/                      # Geometría, formatos, UI, configuración y Worker
├── tests/                    # Pruebas unitarias Vitest
├── app.js                    # Orquestación del mapa y estado de la sesión
├── index.html                # Interfaz y modales
├── styles.css                # Diseño visual y responsive
├── package.json              # Scripts, soporte y dependencias
└── README.md                 # Documentación del proyecto
```

## Consideraciones y límites

- Solo se importan polígonos simples, círculos y puntos.
- No se admiten `MultiPolygon`, huecos interiores, líneas ni rutas.
- El área de los polígonos y la distancia a sus segmentos son aproximaciones
  locales adecuadas para la inspección visual, no cálculos catastrales.
- WKT y GeoJSON no poseen un círculo estándar con centro y radio; por eso
  GeoCanvas utiliza la extensión `CIRCLE` y propiedades GeoJSON adicionales.
- El WKT individual de un círculo se exporta como `CIRCLE (longitud latitud,
radio_metros)`, la misma extensión que usa la lista de zonas. El GeoJSON de un
  círculo sí se aproxima con un polígono de 72 segmentos (con `center` y
  `radiusMeters` para reconstruirlo).
- El trabajo no se guarda automáticamente: descarga la configuración para
  conservarla y restaurarla después.

## Modernización aplazada

Estas mejoras quedaron fuera de la fase actual de forma deliberada:

- incorporar TypeScript o JSDoc con verificación estática;
- cargar Lucide como dependencia ESM en lugar de UMD;
- agregar un índice espacial R-tree/RBush para volúmenes mayores.
