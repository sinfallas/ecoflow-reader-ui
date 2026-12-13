// SPDX-License-Identifier: MIT
import type { Locator, Page } from '@playwright/test';
import {
  Actor,
  BrowseTheWeb,
  ByLabel,
  ByRole,
  defineTask,
  type RbacRole,
  type SemanticElementPort,
  type SemanticLocator,
  type Task,
  type WebDriverPort,
} from '../../tests/screenplay/Actor';

export interface RuntimeDiagnostics {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  unexpectedConsoleErrors(): string[];
  readCspViolations(): Promise<string[]>;
}

function resolvePlaywrightLocator(page: Page, locator: SemanticLocator): Locator {
  if (locator.strategy === 'role') {
    const role = locator.role as Parameters<Page['getByRole']>[0];
    return locator.name === undefined
      ? page.getByRole(role)
      : page.getByRole(role, { name: locator.name });
  }
  if (locator.strategy === 'label') {
    return page.getByLabel(locator.label);
  }
  if (locator.strategy === 'text') {
    return page.getByText(locator.text);
  }
  return page.getByTestId(locator.testId);
}

function wrapLocator(locator: Locator): SemanticElementPort {
  return {
    async click(): Promise<void> {
      await locator.click();
    },
    async fill(value: string): Promise<void> {
      await locator.fill(value);
    },
    async textContent(): Promise<string | null> {
      return locator.textContent();
    },
    async isVisible(): Promise<boolean> {
      return locator.isVisible();
    },
  };
}

export function createPlaywrightDriver(page: Page): WebDriverPort {
  return {
    async goto(url: string): Promise<void> {
      await page.goto(url);
    },
    currentUrl(): string {
      return page.url();
    },
    locate(locator: SemanticLocator): SemanticElementPort {
      return wrapLocator(resolvePlaywrightLocator(page, locator));
    },
  };
}

export function createWebActor(name: string, role: RbacRole, page: Page): Actor {
  return Actor.named(name, { role, tenantId: 'ecoflow-lan' }).whoCan(
    BrowseTheWeb.using(createPlaywrightDriver(page)),
  );
}

export function SignInAs(username: string, password: string): Task {
  return defineTask(`Iniciar sesión BFF como ${username}`, async (actor: Actor): Promise<void> => {
    const browser = actor.abilityTo(BrowseTheWeb);
    await browser.navigateTo('/');
    await browser.element(ByLabel('Usuario')).fill(username);
    await browser.element(ByLabel('Contraseña')).fill(password);
    await browser.element(ByRole('button', 'Entrar al panel')).click();
  });
}

export function SignOutSession(): Task {
  return defineTask('Cerrar sesión BFF autenticada', async (actor: Actor): Promise<void> => {
    const browser = actor.abilityTo(BrowseTheWeb);
    await browser.element(ByRole('button', 'Cerrar sesión')).click();
  });
}

export async function attachRuntimeGuards(page: Page): Promise<RuntimeDiagnostics> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  await page.addInitScript(() => {
    const violations: string[] = [];
    (globalThis as unknown as { __cspViolations?: string[] }).__cspViolations = violations;
    globalThis.addEventListener('securitypolicyviolation', (event) => {
      violations.push(`${event.violatedDirective}:${event.blockedURI}`);
    });
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return {
    consoleErrors,
    pageErrors,
    unexpectedConsoleErrors(): string[] {
      return consoleErrors.filter(
        (msg) =>
          !msg.includes('status of 401') &&
          !msg.includes('Cross-Origin-Opener-Policy header has been ignored'),
      );
    },
    async readCspViolations(): Promise<string[]> {
      return page.evaluate(() => {
        const list = (globalThis as unknown as { __cspViolations?: string[] }).__cspViolations;
        return Array.isArray(list) ? [...list] : [];
      });
    },
  };
}
