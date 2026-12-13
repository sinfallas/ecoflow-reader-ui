// SPDX-License-Identifier: MIT
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type EcoFlowApi } from '../services/api';
import AdminStatusPanel from './AdminStatusPanel.vue';
import type { AdminStatus } from '../types/ecoflow';

const sampleStatus: AdminStatus = {
  app_env: 'test',
  mock_mode: true,
  configured_devices_count: 1,
  cache_ttl_seconds: 8,
  cache_entries: 2,
  cache_hits: 7,
  cache_misses: 2,
  upstream_errors: 0,
  revoked_sessions: 1,
};

function makeApi(getAdminStatus: EcoFlowApi['getAdminStatus']): EcoFlowApi {
  return {
    login: vi.fn(),
    getMe: vi.fn(),
    logout: vi.fn(),
    getDevices: vi.fn(),
    getDevice: vi.fn(),
    getAdminStatus,
  };
}

describe('REQ-003: AdminStatusPanel (diagnóstico interno exclusivo admin)', () => {
  it('renderiza métricas de estado, permite refresco y gestiona errores', async () => {
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    const getAdminStatus = vi
      .fn<EcoFlowApi['getAdminStatus']>()
      .mockResolvedValueOnce(sampleStatus)
      .mockRejectedValueOnce(new ApiError('Permisos insuficientes', 403))
      .mockRejectedValueOnce(new Error('raw'))
      .mockRejectedValueOnce(abortErr);

    const wrapper = mount(AdminStatusPanel, {
      props: { apiClient: makeApi(getAdminStatus) },
    });
    await flushPromises();
    expect(wrapper.text()).toContain('Activo');
    expect(wrapper.text()).toContain('8s');

    const btn = wrapper.get('button');
    await btn.trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Permisos insuficientes');

    await btn.trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('No fue posible consultar');

    await btn.trigger('click');
    await flushPromises();
    wrapper.unmount();
  });
});
