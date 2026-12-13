# Changelog

Todos los cambios notables de **ecoflow-reader-ui** se documentan en este archivo (formato Keep a Changelog / SemVer).

## [Unreleased]

## [0.2.0] - 2026-12-13

### Añadido
- Flujo completo de autenticación BFF same-origin (`LoginView`, `useAuth`, proxy `/api/v1`, `withCredentials: true`, CSRF `X-CSRF-Token` en logout) sin secretos en variables `VITE_*`.
- Vista administrativa `AdminStatusPanel` restringida al rol `admin` y refresco manual `[ 🔄 Refrescar ]` con soporte `?refresh=true` para administradores.
- Modal accesible `DeviceDetailModal` (`role="dialog"`, `aria-modal="true"`, cierre por `Escape`) consumiendo `GET /api/v1/devices/{sn}` con los 24 campos normalizados.
- Validación runtime con Zod + normalización Unicode NFKC y verificación estricta de `Content-Type: application/json` en `src/services/api.ts`.
- Suite unitaria Vitest (`16` pruebas, cobertura `>= 95%`), suite Screenplay multi-actor real en Playwright (`Anonymous`, `Viewer`, `Admin`, `Degraded`) contra `ui-prod` + `ecoflow_api` viva (`MOCK_SN_00000001`), auditoría WCAG 2.1 AA (`@axe-core/playwright`), snapshots deterministas y BDD Karate HTTP/Nginx.
- Gobernanza QA-11X Enterprise completa: especificación SDD (`REQ-001`..`REQ-011`), modelo FINOS CALM, ADR `0002`, `SECURITY.md`, workflow CI PR, `Makefile`, `docker-compose.qa.yml` y `pnpm-lock.yaml` con `.npmrc` (`ignore-scripts=true`).

### Cambiado
- `DeviceCard` migrado a `<progress>` nativo en CSS externo (compatible con CSP estricta `style-src 'self'`), `tabular-nums`, contraste WCAG 2.1 AA y cálculos protegidos contra `NaN`/negativos.
- `useTelemetry` refactorizado con `setTimeout` recursivo, bloqueo `inFlight`, `AbortController`, estado vacío explícito y conservación *stale-while-error*.
- `Dockerfile` multi-stage endurecido (`pnpm-lock.yaml`, `nginxinc/nginx-unprivileged:1.27-alpine`, `UID 101`) y `nginx/tls.conf` con terminación TLS `:8443`, redirección `:8080`, OSHP completo, CSP `style-src 'self'` y `limit_req`.
- Migración de `env.example` → `.env.example`, `lang="es"` en `index.html`, favicon SVG corporativo y `tsconfig.node.json` con `"strict": true`.

### Eliminado
- Archivos y dependencias huérfanas (`HelloWorld.vue`, `hero.png`, `vite.svg`, `vue.svg`, `public/icons.svg`, `nginx.conf` raíz, `limpieza.sh` raíz, `package-lock.json`, `postcss`/`autoprefixer`, snapshots antiguos con serial real).

## [0.0.0] - 2026-12-13

### Añadido
- Línea base inicial de `ecoflow-reader-ui`.
