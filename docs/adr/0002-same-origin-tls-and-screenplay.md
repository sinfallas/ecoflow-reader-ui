# ADR-0002: Proxy Same-Origin Nginx Unprivileged TLS, Detalle 24 Campos y Screenplay Multi-Actor

- **Estado:** Aceptado
- **Fecha:** 2026-12-13

## Contexto

La auditoría QA-11X detectó acoplamiento build-time de `VITE_API_URL`, fallo silencioso `200 OK HTML -> "En vivo"`, deriva de contrato API↔UI (`14` discrepancias y `NaN W`), contraste WCAG insuficiente (`3.03:1`), componente huérfano `HelloWorld.vue` y E2E sobre-mockeado con `page.route()`.

## Decisión

1. Adoptar proxy same-origin `/api/` en `nginx/default.conf` (TLS `:8443` + redirect `:8080`, `nginxinc/nginx-unprivileged`, OSHP + CSP estricta `style-src 'self'`) con `baseURL = import.meta.env.VITE_API_URL || '/api/v1'` y validación runtime con Zod.
2. Mantener Dark mode WCAG 2.1 AA (`>= 5.64:1`), elementos `<progress>` nativos CSP-safe, `tabular-nums`, navegación modular sin `vue-router` (`LoginView`, `DeviceCard`, `DeviceDetailModal` consumiendo `GET /api/v1/devices/{sn}`, `AdminStatusPanel`) y Dual Refresh (`[ 🔄 Refrescar ]`).
3. Ejecutar pruebas E2E Screenplay multi-actor contra `ui-prod` + `ecoflow_api` viva (`MOCK_MODE=true`) orquestados en `docker-compose.qa.yml` sin `page.route()` en el flujo nominal.

## Consecuencias

- Cero endpoints ni componentes huérfanos cross-repo.
- Cero falsos verdes de integración, CSP o accesibilidad WCAG 2.1 AA.
