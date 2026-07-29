# Política de soporte y dependencias

## Navegadores soportados

GeoCanvas soporta las dos versiones estables más recientes de Chrome, Edge,
Firefox y Safari. No se mantiene compatibilidad con navegadores sin soporte del
fabricante.

La lista ejecutable se encuentra en `package.json` mediante `browserslist`. Las
funciones críticas que requieren compatibilidad especial —Web Worker, Clipboard
API y geolocalización— conservan una ruta de respaldo o muestran un error
controlado.

## Runtime de desarrollo

- Node.js 20.19 o posterior.
- La integración continua usa Node.js 22.
- Las instalaciones reproducibles deben usar `npm ci`.

## Cadencia

- Dependencias npm de desarrollo: revisión semanal automatizada con Dependabot.
- GitHub Actions: revisión mensual automatizada.
- Actualizaciones patch y minor: se integran después de pasar lint, formato,
  pruebas unitarias, cobertura, build y pruebas de navegador.
- Actualizaciones major: se revisan de forma individual y deben documentar
  cambios incompatibles.
- Canal `weekly` de Google Maps: se valida con los flujos de navegador antes de
  publicar.

## Comandos de mantenimiento

```powershell
npm outdated
npm audit
npm run check
npm run test:e2e
```

Lucide continúa fijado en `0.468.0` y cargado mediante UMD, porque su migración a
ESM quedó aplazada. La incorporación de TypeScript/JSDoc y de un índice espacial
también permanecen fuera de esta fase.
