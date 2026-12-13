// SPDX-License-Identifier: MIT
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import DeviceCard from './DeviceCard.vue';
import type { DeviceEntry } from '../types/ecoflow';

const nominalEntry: DeviceEntry = {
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
    time_remaining_mins: 125,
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

describe('REQ-005: DeviceCard (CSP-safe progress, cero NaN W, clamping y estado degradado)', () => {
  it('renderiza métricas nominales con <progress> nativo, sin inline style y emite inspect', async () => {
    const wrapper = mount(DeviceCard, {
      props: { serialNumber: 'MOCK_SN_00000001', entry: nominalEntry },
    });

    const progress = wrapper.get('progress.battery-progress');
    expect(progress.attributes('value')).toBe('85');
    expect(progress.attributes('style')).toBeUndefined();
    expect(wrapper.text()).toContain('18 W');
    expect(wrapper.text()).toContain('2h 5m');
    expect(wrapper.text()).not.toContain('NaN');

    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('inspect')).toEqual([['MOCK_SN_00000001']]);
    wrapper.unmount();
  });

  it('acota batería <= 20% / valores extremos, evita watts negativos y renderiza DeviceError', () => {
    const lowEntry: DeviceEntry = {
      ...nominalEntry,
      battery: { ...nominalEntry.battery, level: 15 },
      power_in: { ...nominalEntry.power_in, time_remaining_mins: 0 },
      power_out: {
        ...nominalEntry.power_out,
        total_watts: 50,
        ac_watts: 80,
        ac_enabled: false,
        dc_enabled: false,
      },
    };
    const lowWrap = mount(DeviceCard, {
      props: { serialNumber: 'MOCK_SN_00000002', entry: lowEntry },
    });
    expect(lowWrap.get('progress.battery-low').attributes('value')).toBe('15');
    expect(lowWrap.text()).toContain('0 W');
    expect(lowWrap.text()).toContain('AC apagado');
    expect(lowWrap.text()).not.toContain('Tiempo de carga');
    lowWrap.unmount();

    const errWrap = mount(DeviceCard, {
      props: {
        serialNumber: 'MOCK_SN_00000003',
        entry: { status: 'error', error: 'Equipo fuera de línea' },
      },
    });
    expect(errWrap.get('[role="alert"]').text()).toContain('Equipo fuera de línea');
    expect(errWrap.find('button').exists()).toBe(false);
    errWrap.unmount();
  });
});
