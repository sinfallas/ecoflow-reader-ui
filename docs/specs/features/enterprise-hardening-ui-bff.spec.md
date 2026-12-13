# Feature Spec: Endurecimiento Enterprise UI BFF, Detalle 24 Campos, WCAG 2.1 AA y Nginx TLS

- **Spec-ID:** SPEC-UI-ENTERPRISE-BFF
- **Status:** APPROVED
- **Origin:** FORWARD
- **Scope:** `src/`, `nginx/`, `Dockerfile`, `docker-compose.yml`, `e2e/`, `tests/`
- **Updated:** 2026-12-13

## 1. Requirements (EARS)

- **REQ-001** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE consumir la API exclusivamente mediante proxy same-origin (`baseURL = import.meta.env.VITE_API_URL || '/api/v1'`) con `withCredentials: true`, `timeout: 8000`, soporte `AbortSignal` y validación runtime de `Content-Type: application/json` + esquema Zod, sin incrustar jamás credenciales ni API Keys en variables `VITE_*`.
- **REQ-002** `[MUST]` (`Event-driven`): CUANDO un usuario no autenticado abra la aplicación o reciba HTTP `401`, EL SISTEMA DEBE mostrar `LoginView` accesible y autenticar mediante `POST /api/v1/auth/login`, cargando el perfil `{username, role, csrf_token}` desde `GET /api/v1/auth/me` y adjuntando `X-CSRF-Token` en `POST /api/v1/auth/logout`.
- **REQ-003** `[MUST]` (`State-driven`): MIENTRAS el usuario autenticado posea rol `admin`, EL SISTEMA DEBE habilitar el panel `AdminStatusPanel` (`GET /api/v1/admin/status`) y el botón `[ 🔄 Refrescar ]` con bypass `?refresh=true`; SI el rol es `viewer`, EL SISTEMA DEBE ocultar controles exclusivos de administrador y consultar telemetría estándar sin `?refresh=true`.
- **REQ-004** `[MUST]` (`Event-driven`): CUANDO el usuario pulse el botón de detalle de una tarjeta de dispositivo, EL SISTEMA DEBE consultar `GET /api/v1/devices/{sn}` y desplegar `DeviceDetailModal` (`role="dialog"`, `aria-modal="true"`, cierre por `Escape` y botón) mostrando los `24` campos normalizados (`BatteryData`, `PowerInData`, `PowerOutData`).
- **REQ-005** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE garantizar en `DeviceCard` cálculos seguros (`Math.max(0, total - ac)` sin `NaN W` ni valores negativos), clamping de batería `[0..100]` mediante `<progress :value="clampedLevel" max="100">` estilizado en CSS externo (compatible con CSP `style-src 'self'`), `tabular-nums` en todas las cifras vivas y estado AC/DC con indicador geométrico + texto `sr-only`.
- **REQ-006** `[MUST]` (`State-driven`): MIENTRAS el dashboard realice polling automático cada `10000ms`, EL SISTEMA DEBE impedir peticiones concurrentes solapadas (`inFlight` / `setTimeout` recursivo), cancelar peticiones en vuelo al desmontar (`AbortController.abort()`), ofrecer botón manual `[ 🔄 Refrescar ]`, mostrar marca de tiempo de última lectura y presentar estado vacío explícito cuando `devices` sea `{}`.
- **REQ-007** `[MUST]` (`Unwanted`): SI falla un refresco posterior a una carga exitosa (o Nginx devuelve HTML `200 OK` no JSON), ENTONCES EL SISTEMA DEBE conservar las lecturas previas visibles junto a un banner `role="alert"` no destructivo indicando datos obsoletos sin exponer `err.message` técnico crudo (`catch (err: unknown)`).
- **REQ-008** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE cumplir WCAG 2.1 AA con `0` violaciones `@axe-core/playwright`, contraste `>= 4.5:1` en todas las etiquetas (`text-gray-300`/`text-gray-400` sobre `bg-gray-800` `>= 5.64:1`), `<html lang="es">`, estructura `min-h-screen flex flex-col` con `<main class="flex-1">` y `<footer>` en flujo, `aria-live="polite"` en estados, `motion-reduce:animate-none` y `scrollWidth <= innerWidth` en `375x667`, `768x1024` y `1440x900`.
- **REQ-009** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE servir la SPA mediante `nginxinc/nginx-unprivileged` con TLS nativo en `:8443` y redirección `:8080`, proxy `/api/` → `http://ecoflow_api:8000` en red `ecoflow_internal`, `server_tokens off`, cabeceras OWASP OSHP completas, CSP estricta `style-src 'self'`, `limit_req` y `Cache-Control: no-store` en `index.html`.
- **REQ-010** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE mantener `0` escapes `any` (`eslint --max-warnings 0`, `tsconfig.node.json` con `"strict": true`, typecheck de `e2e/`), `0` archivos/componentes/dependencias huérfanas, `.npmrc` con `ignore-scripts=true`, lockfile estricto (`pnpm-lock.yaml`), imágenes fijadas por `@sha256:` y cobertura unitaria Vitest `>= 95%` (incluyendo `src/services/api.ts`).
- **REQ-011** `[MUST]` (`Ubiquitous`): EL SISTEMA DEBE validar flujos E2E mediante patrón Screenplay multi-actor (`AnonymousActor`, `ViewerActor`, `AdminActor`) contra `ui-prod` + `ecoflow_api` viva (`MOCK_MODE=true`, `MOCK_SN_00000001`, cero `page.route()` en camino nominal), afirmando `0` `console.error`/`pageerror`/`securitypolicyviolation`, `boundingBox().width > 0` en `<progress>` y snapshot visual con `animations: 'disabled'`.

## 2. Out of Scope (Anti-YAGNI)

- Enrutador SPA `vue-router` o modo claro (solo Dark mode WCAG 2.1 AA optimizado).
- Reescritura del historial Git del commit `163c56a:.env` (verificado exclusivamente `VITE_API_URL` en `localhost`).
- Mutaciones sobre hardware EcoFlow desde el frontend.

## 3. Contracts & Behavioral Invariants

- **Inputs / Outputs:** Consume `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`, `GET /api/v1/devices`, `GET /api/v1/devices/{sn}`, `GET /api/v1/admin/status` a través de `/api/v1/*` same-origin.
- **Security & Isolation:** Cero `v-html`/`innerHTML`, cero inline `style="..."` en plantilla, cero secretos en `VITE_*`, `.dockerignore` excluyendo `.env*`, contenedor `nginx-unprivileged` con `cap_drop: [ALL]`, `read_only: true` + `tmpfs` y `shm_size: '1gb'` en E2E (sin `ipc: host`).

## 4. Conformance Matrix

| REQ-ID | Priority | Status | Implementation | Verification Test | Notes |
| :--- | :---: | :---: | :--- | :--- | :--- |
| REQ-001 | MUST | PASS | `src/services/api.ts:L85` | `src/services/api.unit.ts:L88` | Proxy same-origin `/api/v1`, `withCredentials`, `timeout: 8000`, Zod + NFKC |
| REQ-002 | MUST | PASS | `src/composables/useAuth.ts:L19` | `src/composables/useAuth.unit.ts:L23` | `LoginView`, `/auth/login`, `/auth/me`, CSRF en `/auth/logout` |
| REQ-003 | MUST | PASS | `src/components/AdminStatusPanel.vue:L1` | `src/App.unit.ts:L89` | RBAC UI `admin` (`AdminStatusPanel` + `?refresh=true`) vs `viewer` |
| REQ-004 | MUST | PASS | `src/components/DeviceDetailModal.vue:L1` | `src/components/DeviceDetailModal.unit.ts:L54` | Modal accesible `role="dialog"` con 24 campos desde `/devices/{sn}` |
| REQ-005 | MUST | PASS | `src/components/DeviceCard.vue:L17` | `src/components/DeviceCard.unit.ts:L42` | `<progress>` nativo sin inline `:style`, `tabular-nums`, `Math.max(0, ...)` |
| REQ-006 | MUST | PASS | `src/composables/useTelemetry.ts:L32` | `src/composables/useTelemetry.unit.ts:L67` | Polling 10s sin solapamiento, `AbortController`, botón `[ 🔄 Refrescar ]`, estado vacío |
| REQ-007 | MUST | PASS | `src/services/api.ts:L40` | `src/services/api.unit.ts:L127` | Stale-while-error y rechazo de HTML 200 OK de Nginx |
| REQ-008 | MUST | PASS | `src/App.vue:L58` | `e2e/accessibility.e2e.ts:L72` | WCAG 2.1 AA (`0` axe violations), `lang="es"`, 3-Viewports 0 overflow, footer in-flow |
| REQ-009 | MUST | PASS | `nginx/tls.conf:L21` | `test/ui_business_flow.feature:L29` | `nginx-unprivileged` TLS `:8443` + `:8080`, OSHP, CSP `style-src 'self'`, `limit_req` |
| REQ-010 | MUST | PASS | `Dockerfile:L4` | `src/App.unit.ts:L142` | `pnpm-lock.yaml`, `ignore-scripts=true`, 0 huérfanos, `>= 95%` Vitest, `eslint --max-warnings 0` |
| REQ-011 | MUST | PASS | `e2e/support/playwrightScreenplay.ts:L61` | `e2e/panel.e2e.ts:L33` | Screenplay multi-actor vivo contra `ui-prod` + `ecoflow_api` (`MOCK_SN_00000001`) |
