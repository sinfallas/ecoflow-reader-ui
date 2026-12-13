// SPDX-License-Identifier: MIT
import { expect, test, type Page } from '@playwright/test';
import {
  attachRuntimeGuards,
  createWebActor,
  SignInAs,
  SignOutSession,
  type RuntimeDiagnostics,
} from './support/playwrightScreenplay';

const MOCK_SN = 'MOCK_SN_00000001';
const VIEWER_USER = 'viewer';
const VIEWER_PASS = 'ViewerPass123!';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'AdminPass123!';

async function expectCleanRuntime(guards: RuntimeDiagnostics): Promise<void> {
  expect(guards.unexpectedConsoleErrors()).toEqual([]);
  expect(guards.pageErrors).toEqual([]);
  expect(await guards.readCspViolations()).toEqual([]);
}

async function expectStrictProgressBar(page: Page): Promise<void> {
  const progress = page.getByRole('progressbar', { name: `Nivel de batería de ${MOCK_SN}` });
  await expect(progress).toBeVisible();
  const box = await progress.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.width ?? 0).toBeGreaterThan(20);
  expect(await progress.getAttribute('style')).toBeNull();
}

test.describe('Screenplay E2E Real — EcoFlow Reader UI + FastAPI BFF', () => {
  test('REQ-001/REQ-002: Actor anónimo es redirigido a LoginView y /api/v1/devices responde 401', async ({
    page,
    request,
  }) => {
    const guards = await attachRuntimeGuards(page);
    const anonymous = createWebActor('Visitante', 'viewer', page);

    const apiResp = await request.get('/api/v1/devices');
    expect(apiResp.status()).toBe(401);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();

    await anonymous.attemptsTo(SignInAs(VIEWER_USER, 'ClaveIncorrecta999!'));
    await expect(page.getByRole('alert')).toBeVisible();
    expect(guards.pageErrors).toEqual([]);
    expect(await guards.readCspViolations()).toEqual([]);
  });

  test('REQ-002..REQ-011: Viewer autenticado consulta telemetría real, abre detalle 24 campos, refresca y cierra sesión', async ({
    page,
  }) => {
    const guards = await attachRuntimeGuards(page);
    const viewer = createWebActor('OperadorViewer', 'viewer', page);

    await viewer.attemptsTo(SignInAs(VIEWER_USER, VIEWER_PASS));

    await expect(page.getByText(MOCK_SN)).toBeVisible();
    await expect(page.getByText('85%').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Diagnóstico Admin' })).toHaveCount(0);

    await expectStrictProgressBar(page);

    await page.getByRole('button', { name: 'Ver detalle completo' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('51200 mV')).toBeVisible();
    await expect(dialog.getByText('60 Hz')).toBeVisible();
    await expect(dialog.getByText('18500 mAh')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    const refreshResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/devices') && res.status() === 200,
    );
    await page.getByRole('button', { name: /Refrescar/ }).click();
    const refreshResp = await refreshResponsePromise;
    expect(refreshResp.url()).not.toContain('refresh=true');

    await viewer.attemptsTo(SignOutSession());
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();

    await expectCleanRuntime(guards);
  });

  test('REQ-002/REQ-003/REQ-004: Admin consulta diagnóstico del servicio y ejecuta refresco sin caché (?refresh=true)', async ({
    page,
  }) => {
    const guards = await attachRuntimeGuards(page);
    const admin = createWebActor('Administrador', 'admin', page);

    await admin.attemptsTo(SignInAs(ADMIN_USER, ADMIN_PASS));

    await expect(page.getByText(MOCK_SN)).toBeVisible();
    await page.getByRole('button', { name: 'Diagnóstico Admin' }).click();
    await expect(
      page.getByRole('heading', { name: 'Diagnóstico del servicio (Admin)' }),
    ).toBeVisible();
    await expect(page.getByText('Activo')).toBeVisible();

    const forceRefreshPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/devices?refresh=true') && res.status() === 200,
    );
    await page.getByRole('button', { name: /Refrescar/ }).click();
    const forceResp = await forceRefreshPromise;
    const payload = (await forceResp.json()) as { cached?: boolean };
    expect(payload.cached).toBe(false);

    await admin.attemptsTo(SignOutSession());
    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();

    await expectCleanRuntime(guards);
  });

  test('REQ-007: Modo degradado preserva la última lectura válida (stale-while-error) ante fallo 503', async ({
    page,
  }) => {
    const guards = await attachRuntimeGuards(page);
    const viewer = createWebActor('ViewerDegradado', 'viewer', page);

    await viewer.attemptsTo(SignInAs(VIEWER_USER, VIEWER_PASS));
    await expect(page.getByText('85%').first()).toBeVisible();

    // Única intercepción permitida: inyección controlada de fallo 503 tras carga real exitosa
    await page.route('**/api/v1/devices*', async (route) => {
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Servicio upstream temporalmente no disponible.' }),
      });
    });

    await page.getByRole('button', { name: /Refrescar/ }).click();
    await expect(page.getByText('Degradado')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Mostrando última lectura válida');
    await expect(page.getByText('85%').first()).toBeVisible();

    await page.unroute('**/api/v1/devices*');
    await viewer.attemptsTo(SignOutSession());
    expect(guards.pageErrors).toEqual([]);
    expect(await guards.readCspViolations()).toEqual([]);
  });
});
