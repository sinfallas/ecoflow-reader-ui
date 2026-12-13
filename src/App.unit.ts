// SPDX-License-Identifier: MIT
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.vue';
import api, { ApiError } from './services/api';
import type { AdminStatus, AuthUser, DevicesResponse, DeviceTelemetry } from './types/ecoflow';

vi.mock('./services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./services/api')>();
  return {
    ...actual,
    default: {
      login: vi.fn(),
      getMe: vi.fn(),
      logout: vi.fn(),
      getDevices: vi.fn(),
      getDevice: vi.fn(),
      getAdminStatus: vi.fn(),
    },
  };
});

const mockedApi = vi.mocked(api);

const nominalTelemetry: DeviceTelemetry = {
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

const nominalResponse: DevicesResponse = {
  devices: { MOCK_SN_00000001: nominalTelemetry },
  cached: true,
  collected_at: '2026-12-13T16:00:00Z',
};

const adminUser: AuthUser = { username: 'admin', role: 'admin', csrf_token: 'csrf-a' };
const viewerUser: AuthUser = { username: 'viewer', role: 'viewer', csrf_token: 'csrf-v' };
const adminStatus: AdminStatus = {
  app_env: 'test',
  mock_mode: true,
  configured_devices_count: 1,
  cache_ttl_seconds: 8,
  cache_entries: 1,
  cache_hits: 4,
  cache_misses: 1,
  upstream_errors: 0,
  revoked_sessions: 0,
};

describe('REQ-002, REQ-003, REQ-006, REQ-007, REQ-008 & REQ-010: App.vue completo (trimodal + RBAC)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra LoginView si no hay sesión, inicia sesión como admin, refresca, abre detalle y cierra sesión', async () => {
    mockedApi.getMe.mockRejectedValueOnce(new ApiError('Sesión expirada', 401));
    mockedApi.login.mockResolvedValueOnce(adminUser);
    mockedApi.getDevices.mockResolvedValue(nominalResponse);
    mockedApi.getDevice.mockResolvedValue(nominalTelemetry);
    mockedApi.getAdminStatus.mockResolvedValue(adminStatus);
    mockedApi.logout.mockResolvedValue(undefined);

    const wrapper = mount(App);
    await flushPromises();
    expect(wrapper.text()).toContain('Iniciar sesión');

    await wrapper.get('#ecoflow-username').setValue('admin');
    await wrapper.get('#ecoflow-password').setValue('AdminPass123!');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).toContain('MOCK_SN_00000001');
    expect(wrapper.text()).toContain('85%');
    expect(wrapper.text()).toContain('Diagnóstico Admin');

    // Abrir panel Admin
    const adminBtn = wrapper.findAll('button').find((b) => b.text().includes('Diagnóstico Admin'))!;
    await adminBtn.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Diagnóstico del servicio (Admin)');

    // Refresco manual como admin usa forceRefresh=true
    const refreshBtn = wrapper.findAll('button').find((b) => b.text().includes('Refrescar'))!;
    await refreshBtn.trigger('click');
    await flushPromises();
    expect(mockedApi.getDevices).toHaveBeenLastCalledWith(true, expect.any(AbortSignal));

    // Abrir y cerrar modal de detalle (GET /api/v1/devices/{sn})
    const detailBtn = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Ver detalle completo'))!;
    await detailBtn.trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="dialog"]').text()).toContain('51200 mV');
    const closeBtn = wrapper.findAll('button').find((b) => b.text() === 'Cerrar')!;
    await closeBtn.trigger('click');
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false);

    // Logout
    const logoutBtn = wrapper.findAll('button').find((b) => b.text().includes('Cerrar sesión'))!;
    await logoutBtn.trigger('click');
    await flushPromises();
    expect(mockedApi.logout).toHaveBeenCalledWith('csrf-a');
    expect(wrapper.text()).toContain('Iniciar sesión');
    wrapper.unmount();
  });

  it('oculta controles admin para viewer, muestra estado vacío y redirige a login tras 401', async () => {
    mockedApi.getMe.mockResolvedValueOnce(viewerUser);
    mockedApi.getDevices
      .mockResolvedValueOnce({ devices: {}, cached: false, collected_at: '2026-12-13T16:00:00Z' })
      .mockRejectedValueOnce(new ApiError('Sesión expirada', 401));

    const wrapper = mount(App);
    await flushPromises();

    expect(wrapper.text()).toContain('Sin dispositivos configurados');
    expect(wrapper.text()).not.toContain('Diagnóstico Admin');

    const refreshBtn = wrapper.findAll('button').find((b) => b.text().includes('Refrescar'))!;
    await refreshBtn.trigger('click');
    await flushPromises();

    expect(mockedApi.getDevices).toHaveBeenLastCalledWith(false, expect.any(AbortSignal));
    expect(wrapper.text()).toContain('Iniciar sesión');
    wrapper.unmount();
  });
});
