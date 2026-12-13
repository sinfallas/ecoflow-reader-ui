<script setup lang="ts">
  // SPDX-License-Identifier: MIT
  import { computed } from 'vue';
  import type { DeviceEntry } from '../types/ecoflow';

  interface Props {
    readonly serialNumber: string;
    readonly entry: DeviceEntry;
  }

  const props = defineProps<Props>();

  const emit = defineEmits<{
    inspect: [serialNumber: string];
  }>();

  const clampedBatteryLevel = computed(() => {
    if (props.entry.status !== 'ok') {
      return 0;
    }
    const raw = props.entry.battery.level;
    return Number.isFinite(raw) ? Math.min(100, Math.max(0, Math.round(raw))) : 0;
  });

  const isLowBattery = computed(() => clampedBatteryLevel.value <= 20);

  const dcUsbWatts = computed(() => {
    if (props.entry.status !== 'ok') {
      return 0;
    }
    const total = props.entry.power_out.total_watts;
    const ac = props.entry.power_out.ac_watts;
    return Math.max(0, total - ac);
  });

  const chargeTimeLabel = computed(() => {
    if (props.entry.status !== 'ok') {
      return '';
    }
    const mins = props.entry.power_in.time_remaining_mins;
    if (mins <= 0) {
      return '';
    }
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  });
</script>

<template>
  <article
    :aria-label="`Dispositivo ${serialNumber}`"
    class="space-y-4 rounded-xl border border-slate-700 bg-slate-800/40 p-5"
  >
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3">
      <h2 class="text-xl font-semibold text-slate-100">
        Dispositivo:
        <span class="font-mono text-lg text-blue-300">{{ serialNumber }}</span>
      </h2>
      <button
        v-if="entry.status === 'ok'"
        type="button"
        class="min-h-10 cursor-pointer rounded-lg border border-blue-500/60 bg-slate-800 px-3 py-1.5 text-sm font-medium text-blue-200 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        @click="emit('inspect', serialNumber)"
      >
        Ver detalle completo
      </button>
    </div>

    <div
      v-if="entry.status === 'error'"
      role="alert"
      class="rounded-lg border border-red-700 bg-red-950/60 p-4 text-sm text-red-200"
    >
      {{ entry.error }}
    </div>

    <div v-else class="grid grid-cols-1 gap-6 md:grid-cols-3">
      <!-- Tarjeta de Batería -->
      <section
        class="flex flex-col justify-between rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-lg"
      >
        <div>
          <h3 class="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-300">
            Batería
          </h3>
          <div class="mb-3 flex items-end gap-2">
            <span
              class="text-5xl font-bold tabular-nums"
              :class="isLowBattery ? 'text-red-400' : 'text-green-400'"
            >
              {{ clampedBatteryLevel }}%
            </span>
          </div>
          <progress
            class="battery-progress mb-6"
            :class="isLowBattery ? 'battery-low' : 'battery-ok'"
            :value="clampedBatteryLevel"
            max="100"
            :aria-label="`Nivel de batería de ${serialNumber}`"
          >
            {{ clampedBatteryLevel }}%
          </progress>
        </div>

        <dl class="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt class="text-slate-300">Temperatura</dt>
            <dd class="font-medium text-slate-100 tabular-nums">{{ entry.battery.temp_c }} °C</dd>
          </div>
          <div>
            <dt class="text-slate-300">Salud</dt>
            <dd class="font-medium text-slate-100 tabular-nums">{{ entry.battery.health }}%</dd>
          </div>
          <div>
            <dt class="text-slate-300">Ciclos</dt>
            <dd class="font-medium text-slate-100 tabular-nums">{{ entry.battery.cycles }}</dd>
          </div>
        </dl>
      </section>

      <!-- Tarjeta de Entrada -->
      <section class="rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-lg">
        <h3 class="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-300">
          Entrada (Input)
        </h3>
        <div class="mb-6">
          <span class="text-4xl font-bold text-yellow-300 tabular-nums">
            {{ entry.power_in.total_watts }}
          </span>
          <span class="ml-1 text-slate-300">W</span>
        </div>

        <dl class="space-y-3 text-sm">
          <div class="flex items-center justify-between">
            <dt class="text-slate-300">Red Eléctrica (AC)</dt>
            <dd class="font-medium text-slate-100 tabular-nums">{{ entry.power_in.ac_watts }} W</dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="text-slate-300">Solar (MPPT)</dt>
            <dd class="font-medium text-slate-100 tabular-nums">
              {{ entry.power_in.solar_watts }} W
            </dd>
          </div>
          <div
            v-if="chargeTimeLabel"
            class="flex items-center justify-between border-t border-slate-700 pt-3"
          >
            <dt class="text-slate-300">Tiempo de carga</dt>
            <dd class="font-medium text-blue-200 tabular-nums">{{ chargeTimeLabel }}</dd>
          </div>
        </dl>
      </section>

      <!-- Tarjeta de Salida -->
      <section class="rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-lg">
        <h3 class="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-300">
          Salida (Output)
        </h3>
        <div class="mb-6">
          <span class="text-4xl font-bold text-blue-300 tabular-nums">
            {{ entry.power_out.total_watts }}
          </span>
          <span class="ml-1 text-slate-300">W</span>
        </div>

        <dl class="space-y-3 text-sm">
          <div class="flex items-center justify-between">
            <dt class="text-slate-300">Inversor AC</dt>
            <dd class="flex items-center gap-2">
              <span
                aria-hidden="true"
                class="text-xs font-bold"
                :class="entry.power_out.ac_enabled ? 'text-green-400' : 'text-slate-400'"
              >
                {{ entry.power_out.ac_enabled ? '●' : '○' }}
              </span>
              <span class="sr-only">
                {{ entry.power_out.ac_enabled ? 'AC encendido' : 'AC apagado' }}
              </span>
              <span class="font-medium text-slate-100 tabular-nums">
                {{ entry.power_out.ac_watts }} W
              </span>
            </dd>
          </div>
          <div class="flex items-center justify-between">
            <dt class="text-slate-300">Puertos DC / USB</dt>
            <dd class="flex items-center gap-2">
              <span
                aria-hidden="true"
                class="text-xs font-bold"
                :class="entry.power_out.dc_enabled ? 'text-green-400' : 'text-slate-400'"
              >
                {{ entry.power_out.dc_enabled ? '●' : '○' }}
              </span>
              <span class="sr-only">
                {{ entry.power_out.dc_enabled ? 'DC encendido' : 'DC apagado' }}
              </span>
              <span class="font-medium text-slate-100 tabular-nums">{{ dcUsbWatts }} W</span>
            </dd>
          </div>
        </dl>
      </section>
    </div>
  </article>
</template>
