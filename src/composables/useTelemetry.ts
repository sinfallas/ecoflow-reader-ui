// SPDX-License-Identifier: MIT
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import api, { ApiError, isAbortError, type EcoFlowApi } from '../services/api';
import type { DeviceEntry, DevicesResponse } from '../types/ecoflow';

const POLL_INTERVAL_MS = 10_000;
const FALLBACK_FETCH_ERROR = 'No fue posible actualizar la telemetría.';

export interface TelemetryOptions {
  readonly apiClient?: EcoFlowApi;
  readonly pollIntervalMs?: number;
  readonly onUnauthorized?: () => void;
}

export interface UseTelemetryReturn {
  readonly telemetry: Ref<DevicesResponse | null>;
  readonly loading: Ref<boolean>;
  readonly refreshing: Ref<boolean>;
  readonly error: Ref<string | null>;
  readonly lastUpdatedAt: Ref<string | null>;
  readonly deviceEntries: ComputedRef<readonly [string, DeviceEntry][]>;
  readonly isEmpty: ComputedRef<boolean>;
  fetchNow(forceRefresh?: boolean): Promise<void>;
  startPolling(): void;
  stopPolling(): void;
  reset(): void;
}

export function useTelemetry(options: TelemetryOptions = {}): UseTelemetryReturn {
  const apiClient = options.apiClient ?? api;
  const pollIntervalMs = options.pollIntervalMs ?? POLL_INTERVAL_MS;

  const telemetry = ref<DevicesResponse | null>(null);
  const loading = ref(false);
  const refreshing = ref(false);
  const error = ref<string | null>(null);
  const lastUpdatedAt = ref<string | null>(null);

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let activeController: AbortController | null = null;
  let inFlight = false;
  let pollingActive = false;

  const deviceEntries = computed<readonly [string, DeviceEntry][]>(() =>
    telemetry.value ? Object.entries(telemetry.value.devices) : [],
  );
  const isEmpty = computed(() => telemetry.value !== null && deviceEntries.value.length === 0);

  const clearScheduledTimer = (): void => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const scheduleNextPoll = (): void => {
    if (!pollingActive) {
      return;
    }
    clearScheduledTimer();
    timerId = setTimeout(() => {
      void fetchNow(false);
    }, pollIntervalMs);
  };

  const isAuthFailure = (err: unknown): boolean => err instanceof ApiError && err.isAuthError;

  const formatFetchError = (err: unknown): string =>
    err instanceof ApiError ? err.message : FALLBACK_FETCH_ERROR;

  const handleFetchError = (err: unknown): void => {
    if (isAbortError(err)) {
      return;
    }
    if (isAuthFailure(err)) {
      stopPolling();
      options.onUnauthorized?.();
      return;
    }
    error.value = formatFetchError(err);
  };

  const fetchNow = async (forceRefresh = false): Promise<void> => {
    if (inFlight) {
      return;
    }
    inFlight = true;
    loading.value = telemetry.value === null;
    refreshing.value = true;
    const controller = new AbortController();
    activeController = controller;
    try {
      const data = await apiClient.getDevices(forceRefresh, controller.signal);
      telemetry.value = data;
      lastUpdatedAt.value = data.collected_at;
      error.value = null;
    } catch (err: unknown) {
      handleFetchError(err);
    } finally {
      inFlight = false;
      loading.value = false;
      refreshing.value = false;
      if (activeController === controller) {
        activeController = null;
      }
      scheduleNextPoll();
    }
  };

  const startPolling = (): void => {
    pollingActive = true;
    void fetchNow(false);
  };

  const stopPolling = (): void => {
    pollingActive = false;
    clearScheduledTimer();
    if (activeController !== null) {
      activeController.abort();
      activeController = null;
    }
  };

  const reset = (): void => {
    stopPolling();
    telemetry.value = null;
    error.value = null;
    lastUpdatedAt.value = null;
    loading.value = false;
    refreshing.value = false;
  };

  return {
    telemetry,
    loading,
    refreshing,
    error,
    lastUpdatedAt,
    deviceEntries,
    isEmpty,
    fetchNow,
    startPolling,
    stopPolling,
    reset,
  };
}
