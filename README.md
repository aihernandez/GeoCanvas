# GeoCanvas

Editor web para dibujar polígonos, círculos y puntos sobre Google Maps. Permite:

- crear, mover y editar polígonos y círculos;
- agregar, arrastrar, centrar, renombrar y eliminar múltiples puntos;
- abrir cada punto para consultar y copiar su latitud y longitud;
- actualizar el nombre de polígonos, círculos y puntos;
- cargar listas de zonas y puntos en WKT extendido o GeoJSON;
- guardar y restaurar toda la configuración mediante un archivo JSON;
- clasificar puntos como dentro, cerca de la orilla o fuera de las zonas;
- exportar geometrías como WKT o GeoJSON;
- copiar una lista simple, WKT o GeoJSON de todos los puntos;
- ajustar el mapa a todos los objetos o centrarlo en la ubicación del usuario.

## Uso local

```powershell
npm install
npm run dev
```

Abre la URL indicada por Vite y selecciona **Configurar API**. Necesitas una
clave de Google Cloud con **Maps JavaScript API** habilitada. Restringe la clave
por referente HTTP a los dominios donde utilizarás la herramienta.

`npm run build` genera además el artefacto de servidor requerido por el hosting
en `dist/server/index.js`; los archivos estáticos quedan incluidos en ese
artefacto para que la página pueda servirse como una aplicación autocontenida.

## Listas WKT con nombres

Las listas WKT se descargan como arreglos JSON. La geometría conserva su formato
WKT y el nombre es opcional:

```json
[
  {
    "name": "Zona Norte",
    "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"
  },
  {
    "name": "Cobertura 01",
    "zona": "CIRCLE (-99.133209 19.432608, 250)"
  }
]
```

```json
[
  {
    "name": "Equipo 01",
    "punto": "POINT (-99.133209 19.432608)"
  }
]
```

También se acepta un solo objeto JSON, WKT puro sin nombre y el formato anterior
`@name="..."; WKT`.

`CIRCLE (longitud latitud, radio_metros)` es una extensión propia porque WKT no
define círculos con centro y radio. En GeoJSON, los nombres se guardan en
`properties.name`; los círculos incluyen además `properties.center` y
`properties.radiusMeters`.

El archivo completo usa el esquema `geocanvas-map-config` versión 2 y reutiliza
los campos `zona` y `punto`. Contiene además la vista del mapa y la distancia de
proximidad. La carga sigue siendo compatible con archivos de versión 1 y la API
key nunca se incluye. Al restaurarlo, el mapa encuadra automáticamente todos los
polígonos y círculos; si no hay zonas, encuadra los puntos.

## Nota sobre círculos

WKT y GeoJSON no definen una geometría circular estándar. GeoCanvas exporta
cada círculo como un polígono de 72 segmentos y agrega en las propiedades
GeoJSON el centro y el radio original en metros.
