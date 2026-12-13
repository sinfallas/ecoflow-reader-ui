# 🔒 Política de Seguridad — ecoflow-reader-ui

## Versiones Soportadas

| Versión | Soportada |
| :--- | :--- |
| `0.2.0` (`main`) | ✅ Sí |

## Frontera de Seguridad (Perfil B — LAN / Enterprise)

- **Cero secretos en el bundle cliente (`VIBE-SEC-001`):** jamás se incrustan claves ni tokens en variables `VITE_*`. La SPA consume `/api/v1` same-origin con `withCredentials: true` (cookies `HttpOnly`) y envía `X-CSRF-Token` en mutaciones.
- **TLS nativo y cabeceras OWASP OSHP:** `nginxinc/nginx-unprivileged` termina TLS en `:8443` (con redirección `:8080 -> :8443`), proxea `/api/` hacia `http://ecoflow_api:8000` sobre la red interna `ecoflow_internal`, oculta banners (`server_tokens off`), aplica `limit_req` y emite `Strict-Transport-Security`, `Content-Security-Policy` estricta (`style-src 'self'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`.
- **Validación en tiempo de ejecución:** `src/services/api.ts` exige `Content-Type: application/json` y valida todas las respuestas con Zod (evitando falsos `"En vivo"` ante respuestas HTML `200 OK` o `NaN W` en el DOM).
- **Supply Chain y Rule Zero:** `.npmrc` con `ignore-scripts=true`, lockfile estricto (`pnpm-lock.yaml`), imágenes Docker fijadas por `@sha256:`, `.dockerignore` excluyendo `.env*`, contenedor `read_only: true` + `cap_drop: [ALL]`, y E2E con `shm_size: '1gb'` (sin `ipc: host`).

## Reporte de Vulnerabilidades

Reporta vulnerabilidades de forma privada al equipo responsable (`@sinfallas`) antes de abrir incidencias públicas.
