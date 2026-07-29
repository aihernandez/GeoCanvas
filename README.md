# GeoCanvas

Editor web para dibujar polígonos, círculos y puntos sobre Google Maps. Permite:

- crear, mover y editar polígonos y círculos;
- agregar, arrastrar, centrar y eliminar múltiples puntos;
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

## Nota sobre círculos

WKT y GeoJSON no definen una geometría circular estándar. GeoCanvas exporta
cada círculo como un polígono de 72 segmentos y agrega en las propiedades
GeoJSON el centro y el radio original en metros.
