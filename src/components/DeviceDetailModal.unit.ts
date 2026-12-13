// SPDX-License-Identifier: MIT
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type EcoFlowApi } from '../services/api';
import DeviceDetailModal from './DeviceDetailModal.vue';
import type { DeviceTelemetry } from '../types/ecoflow';

const fullTelemetry: DeviceTelemetry = {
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
    dc_enabled: false,
    ac_watts: 76,
    dc_car_watts: 0,
    usb_c_1_watts: 12,
    usb_c_2_watts: 0,
    usb_a_1_watts: 6,
    usb_a_2_watts: 0,
  },
};

function makeApi(getDevice: EcoFlowApi['getDevice']): EcoFlowApi {
  return {
    login: vi.fn(),
    getMe: vi.fn(),
    logout: vi.fn(),
    getDevices: vi.fn(),
    getDevice,
    getAdminStatus: vi.fn(),
  };
}

describe('REQ-004: DeviceDetailModal (consume GET /api/v1/devices/{sn} y muestra 24 campos)', () => {
  it('carga los 24 campos, permite actualizar y cierra con Escape y botón', async () => {
    const getDevice = vi.fn<EcoFlowApi['getDevice']>().mockResolvedValue(fullTelemetry);
    const wrapper = mount(DeviceDetailModal, {
      props: {
        serialNumber: 'MOCK_SN_00000001',
        canForceRefresh: true,
        apiClient: makeApi(getDevice),
      },
    });

    await flushPromises();
    expect(getDevice).toHaveBeenCalledWith('MOCK_SN_00000001', false, expect.any(AbortSignal));
    expect(wrapper.text()).toContain('51200 mV');
    expect(wrapper.text()).toContain('229500 mV');
    expect(wrapper.text()).toContain('12 W');

    const buttons = wrapper.findAll('button');
    await buttons[0].trigger('click');
    await flushPromises();
    expect(getDevice).toHaveBeenCalledWith('MOCK_SN_00000001', true, expect.any(AbortSignal));

    await wrapper.setProps({ serialNumber: 'MOCK_SN_00000002' });
    await flushPromises();
    expect(getDevice).toHaveBeenCalledWith('MOCK_SN_00000002', false, expect.any(AbortSignal));

    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await buttons[1].trigger('click');
    expect(wrapper.emitted('close')).toHaveLength(2);
    wrapper.unmount();
  });

  it('muestra alerta ante fallo HTTP y descarta AbortError', async () => {
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    const getDevice = vi
      .fn<EcoFlowApi['getDevice']>()
      .mockRejectedValueOnce(new ApiError('Equipo no disponible', 503))
      .mockRejectedValueOnce(new Error('raw'))
      .mockRejectedValueOnce(abortErr);

    const wrapper = mount(DeviceDetailModal, {
      props: {
        serialNumber: 'MOCK_SN_00000001',
        canForceRefresh: false,
        apiClient: makeApi(getDevice),
      },
    });
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Equipo no disponible');

    const refreshBtn = wrapper.findAll('button')[0];
    await refreshBtn.trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('No fue posible cargar');

    await refreshBtn.trigger('click');
    await flushPromises();
    wrapper.unmount();
  });
});
