# EcoFlow Reader UI

Panel de telemetría web Enterprise construido con **Vue 3 (Composition API)**, **TypeScript estricto**, **Tailwind CSS v4**, **Zod** y **Nginx Unprivileged TLS** bajo el estándar **QA-11X (Tier `enterprise`)**.

## Características Principales

- **Autenticación BFF Same-Origin sin Secretos en Cliente:**
  - Consume `/api/v1/*` mediante proxy inverso en Nginx (`withCredentials: true`, cero credenciales ni tokens en `VITE_*`).
  - Flujo de sesión completo con `LoginView` (`POST /api/v1/auth/login`), verificación de sesión (`GET /api/v1/auth/me`) y cierre protegido con `X-CSRF-Token` (`POST /api/v1/auth/logout`).
  - RBAC en interfaz: oculta `AdminStatusPanel` y `?refresh=true` para el rol `viewer`, y los habilita para `admin`.
- **Telemetría Resiliente de 24 Campos:**
  - `DeviceCard` con resumen de 12 métricas clave, `<progress>` nativo compatible con CSP estricta (`style-src 'self'`, cero estilos en línea), `tabular-nums`, cálculos acotados (`Math.max(0, total - ac)`) y alertas de estado.
  - `DeviceDetailModal` accesible (`role="dialog"`, `aria-modal="true"`, cierre por `Escape`) que consume `GET /api/v1/devices/{sn}` y presenta los 24 campos normalizados (`BatteryData`, `PowerInData`, `PowerOutData`).
  - Polling seguro cada `10s` con protección `inFlight`, `AbortController`, botón manual `[ 🔄 Refrescar ]`, estado vacío explícito y modo degradado *stale-while-error* validado con Zod + NFKC y verificación estricta de `Content-Type: application/json`.
- **Accesibilidad WCAG 2.1 AA y Seguridad Nginx TLS:**
  - Tema oscuro con contraste `>= 4.5:1`, `<html lang="es">`, layout `min-h-screen flex flex-col` con `<main class="flex-1">` y `<footer>` in-flow (0 solapamientos y 0 overflow en `375x667`, `768x1024`, `1440x900`).
  - `nginxinc/nginx-unprivileged` (`UID 101`, `read_only: true`, `cap_drop: [ALL]`) con terminación TLS `:8443` + redirección `:8080`, `server_tokens off`, cabeceras OWASP OSHP completas, CSP `style-src 'self'`, `limit_req` y `Cache-Control: no-store` en `index.html`.

## Despliegue en Producción (Perfil B TLS)

1. **Crea la red interna compartida con `ecoflow-reader-api`:**
   ```bash
   docker network create ecoflow_internal
   ```
2. **Prepara el entorno y los certificados TLS en `./certs/` (`tls.crt` y `tls.key`):**
   ```bash
   cp .env.example .env
   chmod 0600 .env
   ```
3. **Levanta el servicio endurecido de producción:**
   ```bash
   docker compose up -d --build ui-prod
   ```
   Accede mediante `https://localhost:8443` (puerto `:8080` redirige automáticamente a HTTPS).

## Calidad, Pruebas y Mantenimiento

- Consulta [TESTING.md](TESTING.md), [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) y la especificación SDD en [docs/specs/features/enterprise-hardening-ui-bff.spec.md](docs/specs/features/enterprise-hardening-ui-bff.spec.md).
- Limpieza de cachés locales sin `sudo`: `./scripts/limpieza.sh`.

## Licencia

Distribuido bajo licencia [MIT](LICENSE).
