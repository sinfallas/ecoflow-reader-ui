<script setup lang="ts">
  // SPDX-License-Identifier: MIT
  import { onMounted, onUnmounted, ref, watch } from 'vue';
  import api, { ApiError, isAbortError, type EcoFlowApi } from '../services/api';
  import type { DeviceTelemetry } from '../types/ecoflow';

  const FALLBACK_DETAIL_ERROR = 'No fue posible cargar el detalle del dispositivo.';

  interface Props {
    readonly serialNumber: string;
    readonly canForceRefresh: boolean;
    readonly apiClient?: EcoFlowApi;
  }

  const props = defineProps<Props>();

  const emit = defineEmits<{
    close: [];
  }>();

  const detail = ref<DeviceTelemetry | null>(null);
  const loading = ref(true);
  const error = ref<string | null>(null);
  let controller: AbortController | null = null;

  const resolveDetailError = (err: unknown): string =>
    err instanceof ApiError ? err.message : FALLBACK_DETAIL_ERROR;

  const nextAbortSignal = (): AbortSignal => {
    controller?.abort();
    controller = new AbortController();
    return controller.signal;
  };

  const loadDetail = async (forceRefresh: boolean): Promise<void> => {
    const signal = nextAbortSignal();
    loading.value = true;
    error.value = null;
    const client = props.apiClient ?? api;
    try {
      detail.value = await client.getDevice(props.serialNumber, forceRefresh, signal);
    } catch (err: unknown) {
      if (!isAbortError(err)) {
        error.value = resolveDetailError(err);
      }
    } finally {
      loading.value = false;
    }
  };

  const handleKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      emit('close');
    }
  };

  watch(
    () => props.serialNumber,
    () => {
      void loadDetail(false);
    },
  );

  onMounted(() => {
    globalThis.addEventListener('keydown', handleKeydown);
    void loadDetail(false);
  });

  onUnmounted(() => {
    globalThis.removeEventListener('keydown', handleKeydown);
    controller?.abort();
  });
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
    @click.self="emit('close')"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-detail-title"
      class="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
    >
      <div
        class="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3"
      >
        <h2 id="device-detail-title" class="text-xl font-bold text-slate-100">
          Detalle técnico — <span class="font-mono text-blue-300">{{ serialNumber }}</span>
        </h2>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="min-h-10 cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-700"
            @click="void loadDetail(canForceRefresh)"
          >
            Actualizar detalle
          </button>
          <button
            type="button"
            class="min-h-10 cursor-pointer rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-600"
            @click="emit('close')"
          >
            Cerrar
          </button>
        </div>
      </div>

      <p v-if="loading && !detail" role="status" class="py-8 text-center text-slate-300">
        Cargando telemetría de 24 campos...
      </p>

      <div
        v-else-if="error"
        role="alert"
        class="rounded-lg border border-red-700 bg-red-950/70 p-4 text-sm text-red-200"
      >
        {{ error }}
      </div>

      <div v-else-if="detail" class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section class="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 class="mb-3 text-sm font-semibold uppercase tracking-wider text-green-300">
            Batería (8)
          </h3>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between">
              <dt class="text-slate-300">Nivel</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.level }}%</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Objetivo</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.target_level }}%</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Ciclos</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.cycles }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Salud (SOH)</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.health }}%</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Temperatura</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.temp_c }} °C</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Capacidad rest.</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.remain_cap_mah }} mAh</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Capacidad total</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.full_cap_mah }} mAh</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Voltaje</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.battery.voltage_mv }} mV</dd>
            </div>
          </dl>
        </section>

        <section class="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 class="mb-3 text-sm font-semibold uppercase tracking-wider text-yellow-300">
            Entrada (6)
          </h3>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between">
              <dt class="text-slate-300">Total entrada</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_in.total_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Solar</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_in.solar_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">AC red</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_in.ac_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Tiempo carga</dt>
              <dd class="tabular-nums text-slate-100">
                {{ detail.power_in.time_remaining_mins }} min
              </dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Voltaje AC</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_in.ac_in_voltage }} mV</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Frecuencia AC</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_in.ac_in_freq }} Hz</dd>
            </div>
          </dl>
        </section>

        <section class="rounded-lg border border-slate-700 bg-slate-800 p-4">
          <h3 class="mb-3 text-sm font-semibold uppercase tracking-wider text-blue-300">
            Salida (10)
          </h3>
          <dl class="space-y-2 text-sm">
            <div class="flex justify-between">
              <dt class="text-slate-300">Total salida</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.total_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Autonomía</dt>
              <dd class="tabular-nums text-slate-100">
                {{ detail.power_out.time_remaining_mins }} min
              </dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">AC activo</dt>
              <dd class="text-slate-100">{{ detail.power_out.ac_enabled ? 'Sí' : 'No' }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">DC activo</dt>
              <dd class="text-slate-100">{{ detail.power_out.dc_enabled ? 'Sí' : 'No' }}</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">Salida AC</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.ac_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">DC Coche</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.dc_car_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">USB-C 1</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.usb_c_1_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">USB-C 2</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.usb_c_2_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">USB-A 1</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.usb_a_1_watts }} W</dd>
            </div>
            <div class="flex justify-between">
              <dt class="text-slate-300">USB-A 2</dt>
              <dd class="tabular-nums text-slate-100">{{ detail.power_out.usb_a_2_watts }} W</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </div>
</template>
