# 🗺️ Hoja de Ruta Viva — ecoflow-reader-ui

> **Política Patrón A (Roadmap Vivo):** conserva únicamente hitos en curso o planificados. Al cerrar un hito al `100%`, resume los cambios orientados al usuario bajo `## [Unreleased]` en [`CHANGELOG.md`](CHANGELOG.md) y retíralo de este archivo (`verify_roadmap_consistency.py --graduate <N> --apply`).

| Hito | Alcance | Prioridad | Estado | Progreso |
| :--- | :--- | :--- | :--- | :--- |
| **Hito 2** | Gráficas históricas de potencia y notificaciones accesibles de umbral | Media | ⏳ Pendiente | `0%` |

## Hito 2: Gráficas históricas de potencia y notificaciones accesibles de umbral
- [ ] Incorporar vista de tendencias SVG accesibles (compatible con CSP `style-src 'self'`) cuando la API publique series temporales.
- [ ] Añadir alertas visuales y sonoras opcionales (respetando `prefers-reduced-motion`) ante batería crítica o corte de entrada AC.
