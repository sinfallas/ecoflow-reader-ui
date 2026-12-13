// SPDX-License-Identifier: MIT
import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  buildEcoFlowApi,
  createApiClient,
  isAbortError,
  normalizeApiError,
  resolveApiBaseUrl,
} from './api';
import type { AdminStatus, AuthUser, DevicesResponse, DeviceTelemetry } from '../types/ecoflow';

const MOCK_SN = 'MOCK_SN_00000001';

const sampleTelemetry: DeviceTelemetry = {
  status: 'ok',
  battery: {
    level: 85,
    target_level: 90,
    cycles: 184,
    health: 98,
    temp_c: 36,
    remain_cap_mah: 18500,
    full_cap_mah: 21760,
    voltage_mv: 51200,
  },
  power_in: {
    total_watts: 76,
    solar_watts: 0,
    ac_watts: 76,
    time_remaining_mins: 5939,
    ac_in_voltage: 229500,
    ac_in_freq: 60,
  },
  power_out: {
    total_watts: 94,
    time_remaining_mins: 420,
    ac_enabled: true,
    dc_enabled: true,
    ac_watts: 76,
    dc_car_watts: 0,
    usb_c_1_watts: 12,
    usb_c_2_watts: 0,
    usb_a_1_watts: 6,
    usb_a_2_watts: 0,
  },
};

const sampleDevices: DevicesResponse = {
  devices: { [MOCK_SN]: sampleTelemetry },
  cached: false,
  collected_at: '2026-12-13T16:00:00+00:00',
};

const sampleUser: AuthUser = {
  username: 'admin',
  role: 'admin',
  csrf_token: 'csrf-dummy-token-123',
};

const sampleAdmin: AdminStatus = {
  app_env: 'test',
  mock_mode: true,
  configured_devices_count: 1,
  cache_ttl_seconds: 8,
  cache_entries: 2,
  cache_hits: 3,
  cache_misses: 1,
  upstream_errors: 0,
  revoked_sessions: 0,
};

function makeAxiosResp<T>(
  data: T,
  contentType = 'application/json; charset=utf-8',
): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': contentType },
    config: {} as AxiosResponse['config'],
  };
}

describe('REQ-001 & REQ-007: Cliente HTTP api.ts con validación runtime Zod y anti-HTML-200', () => {
  it('resuelve baseURL same-origin por defecto y crea instancia Axios con timeout y cookies', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('/api/v1');
    expect(resolveApiBaseUrl('   ')).toBe('/api/v1');
    expect(resolveApiBaseUrl('/custom/api')).toBe('/custom/api');

    const inst = createApiClient('/api/v1');
    expect(inst.defaults.baseURL).toBe('/api/v1');
    expect(inst.defaults.withCredentials).toBe(true);
    expect(inst.defaults.timeout).toBe(8000);
  });

  it('valida respuestas JSON de login, getMe, logout, getDevices, getDevice y getAdminStatus', async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(makeAxiosResp(sampleUser))
      .mockResolvedValueOnce(makeAxiosResp(sampleDevices))
      .mockResolvedValueOnce(makeAxiosResp(sampleTelemetry))
      .mockResolvedValueOnce(makeAxiosResp(sampleAdmin));
    const post = vi
      .fn()
      .mockResolvedValueOnce(makeAxiosResp(sampleUser))
      .mockResolvedValueOnce(makeAxiosResp({ status: 'logged_out' }));

    const fakeClient = { get, post } as unknown as AxiosInstance;
    const api = buildEcoFlowApi(fakeClient);

    expect(await api.login('admin', 'secret')).toEqual(sampleUser);
    expect(await api.getMe()).toEqual(sampleUser);
    await api.logout('csrf-dummy-token-123');
    expect(post).toHaveBeenLastCalledWith(
      '/auth/logout',
      {},
      expect.objectContaining({ headers: { 'X-CSRF-Token': 'csrf-dummy-token-123' } }),
    );
    expect(await api.getDevices(true)).toEqual(sampleDevices);
    expect(await api.getDevice(MOCK_SN, true)).toEqual(sampleTelemetry);
    expect(await api.getAdminStatus()).toEqual(sampleAdmin);
  });

  it('REQ-007: rechaza HTTP 200 OK con HTML de Nginx y esquemas Zod corruptos', async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(makeAxiosResp('<html><body>SPA</body></html>', 'text/html'))
      .mockResolvedValueOnce(makeAxiosResp({ devices: { [MOCK_SN]: { bad: true } } }));

    const api = buildEcoFlowApi({ get, post: vi.fn() } as unknown as AxiosInstance);
    await expect(api.getDevices()).rejects.toThrow('Respuesta inválida');
    await expect(api.getDevices()).rejects.toThrow('Respuesta inválida');
  });

  it('normaliza códigos HTTP 401/403/429/500 y detecta AbortError/Cancel', async () => {
    const mkAxiosErr = (status: number): AxiosError =>
      new AxiosError('fail', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        statusText: 'ERR',
        headers: {},
        config: {} as AxiosResponse['config'],
        data: {},
      });

    const err401 = normalizeApiError(mkAxiosErr(401));
    expect(err401.isAuthError).toBe(true);
    expect(normalizeApiError(mkAxiosErr(403)).statusCode).toBe(403);
    expect(normalizeApiError(mkAxiosErr(429)).statusCode).toBe(429);
    expect(normalizeApiError(mkAxiosErr(500)).statusCode).toBe(500);
    expect(normalizeApiError(new Error('raw internal stack')).message).not.toContain('internal');
    expect(normalizeApiError(new ApiError('ya normalizado', 400)).message).toBe('ya normalizado');

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    expect(isAbortError(abortErr)).toBe(true);
    expect(isAbortError(new axios.CanceledError('canceled'))).toBe(true);
    expect(isAbortError(new Error('other'))).toBe(false);

    const failingPost = vi.fn().mockRejectedValue(mkAxiosErr(401));
    const failingGet = vi.fn().mockRejectedValue(mkAxiosErr(403));
    const api = buildEcoFlowApi({ get: failingGet, post: failingPost } as unknown as AxiosInstance);
    await expect(api.login('u', 'p')).rejects.toThrow('Sesión expirada');
    await expect(api.logout('c')).rejects.toThrow('Sesión expirada');
    await expect(api.getMe()).rejects.toThrow('Permisos insuficientes');
    await expect(api.getDevice(MOCK_SN)).rejects.toThrow('Permisos insuficientes');
    await expect(api.getAdminStatus()).rejects.toThrow('Permisos insuficientes');
  });
});
