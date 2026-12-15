# Artefactos y versiones

Este documento conserva la trazabilidad de los paquetes generados.

## 1.4.0 · Autómata

- Rebranding completo: nombre **Autómata**, descripción orientada al estudiante y textos sin referencias institucionales.
- Misma lógica de monitoreo y matrícula que la versión verificada 1.3.0.
- Build generado desde `dist/` con manifiesto 1.4.0.
- ZIP del release: `releases/Automata-v1.4.0.zip`, rutas `/` y `manifest.json` en la raíz.
- SHA-256: `2193d1a666e2cd123f65972e6a796b1d305cc6bdac5bde4efef33023a60689f0`.

## 1.3.0 · Base verificada

- El ZIP de la versión 1.3.0 se instaló y funcionó en otra computadora.
- Sus 11 archivos coincidieron byte por byte con la carpeta `dist/` de este repo.
- La compilación desde el código fuente reprodujo exactamente esos 11 archivos.
- Las pruebas unitarias (3) y la suite e2e (28 escenarios) pasaron.
- Hash histórico del ZIP original: `7E2D5DDE9693454B483B92FBD8D551EC6DC76F57CCBE913A0346C155CA9A5778`.

## Criterio de verificación

Cualquier release futuro debe:

1. Compilar desde la fuente con `npm ci && npm run build`.
2. Pasar `npm test` y `npm run e2e`.
3. Generarse desde `dist/` con rutas `/` y `manifest.json` en la raíz.
4. Publicar el SHA-256 del ZIP junto al release.
