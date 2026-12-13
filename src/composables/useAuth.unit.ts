// SPDX-License-Identifier: MIT
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type EcoFlowApi } from '../services/api';
import { useAuth } from './useAuth';
import type { AuthUser } from '../types/ecoflow';

const adminUser: AuthUser = { username: 'admin', role: 'admin', csrf_token: 'tok-admin' };
const viewerUser: AuthUser = { username: 'viewer', role: 'viewer', csrf_token: 'tok-viewer' };

function makeMockApi(overrides: Partial<EcoFlowApi> = {}): EcoFlowApi {
  return {
    login: vi.fn().mockResolvedValue(adminUser),
    getMe: vi.fn().mockResolvedValue(viewerUser),
    logout: vi.fn().mockResolvedValue(undefined),
    getDevices: vi.fn(),
    getDevice: vi.fn(),
    getAdminStatus: vi.fn(),
    ...overrides,
  };
}

describe('REQ-002 & REQ-003: composable useAuth (sesión BFF y roles)', () => {
  it('verifica sesión activa, maneja 401 y soporta login/logout y clearSession', async () => {
    const mockApi = makeMockApi();
    const auth = useAuth(mockApi);

    await auth.checkSession();
    expect(auth.authReady.value).toBe(true);
    expect(auth.isAuthenticated.value).toBe(true);
    expect(auth.isAdmin.value).toBe(false);

    const logged = await auth.signIn(' admin ', 'pass');
    expect(logged).toBe(true);
    expect(auth.isAdmin.value).toBe(true);

    await auth.signOut();
    expect(mockApi.logout).toHaveBeenCalledWith('tok-admin');
    expect(auth.isAuthenticated.value).toBe(false);

    auth.clearSession();
    expect(auth.user.value).toBeNull();
  });

  it('maneja errores de autenticación y fallos de red en logout sin bloquear cierre local', async () => {
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    const mockApi = makeMockApi({
      getMe: vi
        .fn()
        .mockRejectedValueOnce(new ApiError('Sesión expirada', 401))
        .mockRejectedValueOnce(abortErr),
      login: vi
        .fn()
        .mockRejectedValueOnce(new ApiError('Credenciales inválidas', 401))
        .mockRejectedValueOnce(new Error('unexpected')),
      logout: vi.fn().mockRejectedValue(new Error('offline')),
    });

    const auth = useAuth(mockApi);
    await auth.checkSession();
    expect(auth.user.value).toBeNull();
    await auth.checkSession();

    expect(await auth.signIn('viewer', 'bad')).toBe(false);
    expect(auth.authError.value).toBe('Credenciales inválidas');
    expect(await auth.signIn('viewer', 'bad')).toBe(false);
    expect(auth.authError.value).toContain('No fue posible iniciar sesión');

    auth.user.value = viewerUser;
    await auth.signOut();
    expect(auth.user.value).toBeNull();
    await auth.signOut();
  });
});
