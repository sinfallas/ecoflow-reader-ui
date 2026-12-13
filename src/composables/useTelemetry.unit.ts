// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type EcoFlowApi } from '../services/api';
import { useTelemetry } from './useTelemetry';
import type { DevicesResponse } from '../types/ecoflow';

const sampleResponse: DevicesResponse = {
  devices: {
    MOCK_SN_00000001: {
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
        time_remaining_mins: 120,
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
    },
  },
  cached: false,
  collected_at: '2026-12-13T16:00:00Z',
};

function makeApi(getDevices: EcoFlowApi['getDevices']): EcoFlowApi {
  return {
    login: vi.fn(),
    getMe: vi.fn(),
    logout: vi.fn(),
    getDevices,
    getDevice: vi.fn(),
    getAdminStatus: vi.fn(),
  };
}

describe('REQ-006 & REQ-007: composable useTelemetry (polling sin solapamiento, abort, degradado)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('evita solapamientos inFlight, programa siguiente poll y detiene timers al hacer stopPolling', async () => {
    let resolveFirst: ((v: DevicesResponse) => void) | null = null;
    const getDevices = vi
      .fn<EcoFlowApi['getDevices']>()
      .mockImplementationOnce(
        () =>
          new Promise<DevicesResponse>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValue(sampleResponse);

    const state = useTelemetry({ apiClient: makeApi(getDevices), pollIntervalMs: 5000 });
    state.startPolling();
    void state.fetchNow(true); // bloqueada por inFlight
    expect(getDevices).toHaveBeenCalledTimes(1);

    resolveFirst!(sampleResponse);
    await vi.advanceTimersByTimeAsync(0);
    expect(state.deviceEntries.value).toHaveLength(1);
    expect(state.isEmpty.value).toBe(false);

    await vi.advanceTimersByTimeAsync(5000);
    expect(getDevices).toHaveBeenCalledTimes(2);

    state.stopPolling();
    await vi.advanceTimersByTimeAsync(15000);
    expect(getDevices).toHaveBeenCalledTimes(2);
  });

  it('maneja estado vacío, error degradado sin borrar datos previos, 401 y abort', async () => {
    const onUnauthorized = vi.fn();
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';

    const getDevices = vi
      .fn<EcoFlowApi['getDevices']>()
      .mockResolvedValueOnce({ devices: {}, cached: false, collected_at: '2026-12-13T16:00:00Z' })
      .mockResolvedValueOnce(sampleResponse)
      .mockRejectedValueOnce(new ApiError('Fallo temporal', 503))
      .mockRejectedValueOnce(new Error('raw'))
      .mockRejectedValueOnce(abortErr)
      .mockRejectedValueOnce(new ApiError('Sesión expirada', 401));

    const state = useTelemetry({
      apiClient: makeApi(getDevices),
      onUnauthorized,
    });

    await state.fetchNow();
    expect(state.isEmpty.value).toBe(true);

    await state.fetchNow();
    expect(state.telemetry.value).not.toBeNull();

    await state.fetchNow();
    expect(state.error.value).toBe('Fallo temporal');
    expect(state.telemetry.value).not.toBeNull(); // conserva última lectura

    await state.fetchNow();
    expect(state.error.value).toContain('No fue posible actualizar');

    await state.fetchNow();
    await state.fetchNow();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    state.reset();
    expect(state.telemetry.value).toBeNull();
  });
});
