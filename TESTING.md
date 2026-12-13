# Estrategia de Pruebas (Testing) — EcoFlow Reader UI (QA-11X)

Toda la validación de `ecoflow-reader-ui` se ejecuta bajo **Rule Zero** dentro de contenedores Docker efímeros no-root definidos en [docker-compose.qa.yml](docker-compose.qa.yml) y orquestados mediante [Makefile](Makefile).

## Capas de la Pirámide 11X

| Capa | Herramienta | Comando (`Makefile`) | Criterio de Aceptación |
| :--- | :--- | :--- | :--- |
| L01 Análisis Estático y Supply Chain | `vue-tsc --noEmit`, `prettier`, `eslint --max-warnings 0`, `pnpm audit --prod` | `make qa-lint` | 0 errores/warnings, `CC <= 5`, `0` escapes `any` |
| L02 Unitarias y Cobertura V8 | Vitest (`src/**/*.unit.ts`) + `verify_zero_orphan_vue_components.py` | `make qa-unit` / `make qa-orphans` | `>= 95%` sentencias/ramas/funciones/líneas, 0 huérfanos |
| L04 Pruebas de Mutación | Stryker (`stryker.conf.json`) | `make qa-mutation` | Umbral MSI configurado |
| L06 BDD HTTP / Nginx | Karate Labs (`test/ui_business_flow.feature`) | `make qa-bdd` | Cabeceras OWASP OSHP, CSP `style-src 'self'`, `server_tokens off`, `/healthz`, CORP |
| L07 / L08 / L09 Screenplay E2E Real, WCAG y Visual | Playwright (`e2e/panel.e2e.ts`, `e2e/accessibility.e2e.ts`) contra `ui-prod` + `ecoflow_api` viva (`MOCK_MODE=true`) | `make qa-e2e` | 0 `page.route()` en nominal, 0 violaciones WCAG 2.1 AA (`@axe-core/playwright`), 0 CSP/console errors, 3 viewports sin overflow, snapshots deterministas (`animations: 'disabled'`) |
| L10 Rendimiento | Lighthouse CI (`lighthouserc.cjs`) | `make qa-perf` | Umbrales CWV y accesibilidad |
| L11 Seguridad / Infra | Gitleaks + Trivy | `./scripts/verificar-secretos.sh` / `./scripts/auditar-infra.sh` | 0 secretos, 0 CRITICAL/HIGH |
| L13 SBOM y Arquitectura | CycloneDX + FINOS CALM + Graphify AST | `make qa-sbom` / `./scripts/actualizar-grafos-graphify.sh` | 0 ciclos, 0 violaciones de capas |

## Ejecución de Paridad CI y E2E Integrado

```bash
make qa-ci
make qa-e2e
make qa-bdd
```

Para regenerar snapshots visuales tras un cambio deliberado de diseño (siempre contra `ecoflow_api` en `MOCK_MODE=true` con `MOCK_SN_00000001`):

```bash
docker compose -f docker-compose.qa.yml --profile e2e-api up -d --wait ecoflow_api ui-prod
docker compose -f docker-compose.qa.yml run --rm -T -u "$(id -u):$(id -g)" -e HOME=/tmp ui-e2e ./node_modules/.bin/playwright test --update-snapshots
docker compose -f docker-compose.qa.yml --profile "*" down --remove-orphans
```
