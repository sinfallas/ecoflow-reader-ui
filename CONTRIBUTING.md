# Guía de Contribución — EcoFlow Reader UI

¡Gracias por contribuir a `ecoflow-reader-ui`! Este proyecto sigue licencia [MIT](LICENSE) y gobernanza **QA-11X Enterprise**.

## Directrices Técnicas

1. **Rule Zero (Docker Efímero No-Root):** Todas las instalaciones (`pnpm`), compilaciones (`vite`), linters y pruebas se ejecutan dentro de `docker-compose.qa.yml`, nunca instalando Node/pnpm en el host.
2. **TypeScript Estricto y Complejidad Acotada:** Cero `any`, cero `@ts-ignore`, complejidad ciclomática `<= 5` (`eslint --max-warnings 0`), `vue-tsc --noEmit` sobre `src/`, `tests/` y `e2e/`.
3. **Arquitectura por Capas:** Respeta `.agents/boundaries.json` (`components -> composables -> services -> schemas -> types`).
4. **CSP Estricta y WCAG 2.1 AA:** Prohibido usar `v-html`, `innerHTML` o estilos en línea `:style="..."` (la CSP impone `style-src 'self'`). Toda vista y componente nuevo debe incluir prueba unitaria (`*.unit.ts`, `>= 95%` cobertura) y validación E2E Screenplay/WCAG contra la API real en `MOCK_MODE=true`.

## Flujo de Validación Pre-Commit

Instala los hooks con `./instalar-hooks.sh` y ejecuta:

```bash
make qa-ci
make qa-e2e
make qa-bdd
./scripts/verificar-secretos.sh
./scripts/auditar-infra.sh
```

## Política de Secretos

- Jamás incluyas contraseñas, tokens ni claves API en variables `VITE_*` (el navegador solo usa cookie BFF `HttpOnly` a través del proxy `/api/v1`).
- Nunca incluyas números de serie reales en pruebas o capturas de pantalla (usa `MOCK_SN_00000001`).
