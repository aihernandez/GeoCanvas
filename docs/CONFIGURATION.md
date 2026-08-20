# Configuración, esquema y migraciones

## Contrato actual

Los archivos completos usan:

```json
{
  "schema": "geocanvas-map-config",
  "version": 2,
  "exportedAt": "2026-07-29T00:00:00.000Z",
  "settings": {
    "edgeThresholdMeters": 20,
    "clusterPoints": false
  },
  "view": {
    "center": [-99.133209, 19.432608],
    "zoom": 12
  },
  "zones": [
    {
      "name": "Zona Norte",
      "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"
    },
    {
      "name": "Cobertura",
      "zona": "CIRCLE (-99.133209 19.432608, 250)"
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

El contrato formal está en
[`schemas/geocanvas-map-config.schema.json`](../schemas/geocanvas-map-config.schema.json)
y utiliza JSON Schema Draft 2020-12.

## Restricciones

- `schema` debe ser exactamente `geocanvas-map-config`.
- `version` debe ser `2` después de migrar.
- `edgeThresholdMeters` admite valores de 1 a 10 000.
- `clusterPoints` es opcional y booleano; ausente equivale a `false`. Es
  aditivo (igual que `trajectory`): los archivos de versiones anteriores a
  esta funcionalidad, sin el campo, siguen siendo válidos.
- `view.center` sigue el orden `[longitud, latitud]`.
- `view.zoom` admite valores de 0 a 30.
- `name` es opcional y admite hasta 60 caracteres.
- `zones` y `points` siempre son arreglos, aunque estén vacíos.
- Los campos desconocidos se rechazan.
- `trajectory.path` exige `punto`, `t` y `accuracy_m`.

El JSON Schema valida la estructura. Después, los parsers WKT validan cada
geometría y sus coordenadas.

## Formatos geométricos

El orden utilizado por WKT y GeoJSON es:

```text
longitud latitud
```

Formatos admitidos:

```text
POINT (longitud latitud)
POLYGON ((longitud latitud, longitud latitud, ...))
CIRCLE (longitud latitud, radio_metros)
```

`CIRCLE` es una extensión propia de GeoCanvas. En GeoJSON se exporta como un
`Polygon` de 72 segmentos y conserva `shape`, `center` y `radiusMeters` en
`properties` para poder restaurar el círculo.

## Proceso de importación

1. El navegador lee y convierte el archivo a JSON.
2. Se comprueban el nombre y la versión del esquema.
3. Se crea una copia con `structuredClone`; el objeto recibido no se modifica.
4. Se aplican migraciones sucesivas hasta la versión actual.
5. Ajv valida el JSON Schema.
6. Los registros WKT se convierten a descriptores del mapa.
7. Se reemplazan las zonas y puntos actuales.
8. Se restaura el umbral y se ajusta el mapa a los objetos importados.

Ajv y el esquema se descargan en un chunk diferido únicamente al ejecutar este
flujo.

## Compatibilidad con versión 1

La migración `1 -> 2` transforma:

- polígonos con `coordinates: [[lng, lat], ...]` a `zona: "POLYGON (...)"`;
- círculos con `center` y `radiusMeters` a `zona: "CIRCLE (...)"`;
- puntos con `coordinates: [lng, lat]` a `punto: "POINT (...)"`;
- un umbral faltante al valor predeterminado de 20 metros.

Los nombres, la fecha, la vista y los ajustes compatibles se conservan. La
migración no modifica el archivo original.

## Trayectoria

`trajectory` es opcional y aditivo. `points` continúa siendo la colección plana
principal. Cada elemento de `trajectory.path` contiene:

- `name`, opcional;
- `punto`, en WKT;
- `t`, timestamp ISO;
- `accuracy_m`, precisión no negativa.

Actualmente la importación restaura `points` e ignora `trajectory`; la
trayectoria está orientada a consumidores externos o simulaciones.

## Crear una versión futura

Para introducir una versión 3:

1. Actualizar `CURRENT_CONFIG_VERSION` en `src/constants.js`.
2. Crear el nuevo JSON Schema o actualizar el existente.
3. Agregar `migrateVersion2To3` al mapa de migraciones.
4. Mantener las migraciones anteriores para permitir saltos sucesivos.
5. Agregar casos válidos, inválidos y de migración en
   `tests/configuration.test.js`.
6. Actualizar los ejemplos y esta referencia.

Una versión desconocida o futura debe rechazarse; nunca debe interpretarse
silenciosamente como la versión actual.

## Seguridad

- La API key de Google Maps no se exporta.
- La configuración se procesa localmente en el navegador.
- No se ejecuta contenido procedente del JSON.
- La descarga utiliza un `Blob` temporal y revoca su URL después de usarla.
