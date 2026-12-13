<script setup lang="ts">
  // SPDX-License-Identifier: MIT
  import { onMounted, onUnmounted, ref } from 'vue';
  import api, { ApiError, isAbortError, type EcoFlowApi } from '../services/api';
  import type { AdminStatus } from '../types/ecoflow';

  const FALLBACK_ADMIN_ERROR = 'No fue posible consultar el estado administrativo.';

  interface Props {
    readonly apiClient?: EcoFlowApi;
  }

  const props = defineProps<Props>();

  const status = ref<AdminStatus | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  let controller: AbortController | null = null;

  const resolveAdminError = (err: unknown): string =>
    err instanceof ApiError ? err.message : FALLBACK_ADMIN_ERROR;

  const loadStatus = async (): Promise<void> => {
    controller?.abort();
    controller = new AbortController();
    loading.value = true;
    error.value = null;
    const client = props.apiClient ?? api;
    try {
      status.value = await client.getAdminStatus(controller.signal);
    } catch (err: unknown) {
      if (!isAbortError(err)) {
        error.value = resolveAdminError(err);
      }
    } finally {
      loading.value = false;
    }
  };

  onMounted(() => {
    void loadStatus();
  });

  onUnmounted(() => {
    controller?.abort();
  });
</script>

<template>
  <section
    aria-labelledby="admin-status-heading"
    class="rounded-xl border border-amber-500/40 bg-slate-800 p-5 shadow-lg"
  >
    <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id="admin-status-heading" class="text-lg font-semibold text-amber-200">
        Diagnóstico del servicio (Admin)
      </h2>
      <button
        type="button"
        :disabled="loading"
        class="min-h-10 cursor-pointer rounded-lg border border-amber-400/50 bg-slate-900 px-3 py-1.5 text-sm font-medium text-amber-200 hover:bg-slate-700 disabled:opacity-60"
        @click="void loadStatus()"
      >
        {{ loading ? 'Consultando...' : 'Actualizar diagnóstico' }}
      </button>
    </div>

    <div
      v-if="error"
      role="alert"
      class="rounded-lg border border-red-700 bg-red-950/70 p-3 text-sm text-red-200"
    >
      {{ error }}
    </div>

    <dl v-else-if="status" class="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
      <div>
        <dt class="text-slate-300">Entorno</dt>
        <dd class="font-mono font-medium text-slate-100">{{ status.app_env }}</dd>
      </div>
      <div>
        <dt class="text-slate-300">Modo simulado</dt>
        <dd class="font-medium text-slate-100">{{ status.mock_mode ? 'Activo' : 'Inactivo' }}</dd>
      </div>
      <div>
        <dt class="text-slate-300">Equipos</dt>
        <dd class="font-medium text-slate-100 tabular-nums">
          {{ status.configured_devices_count }}
        </dd>
      </div>
      <div>
        <dt class="text-slate-300">TTL Caché</dt>
        <dd class="font-medium text-slate-100 tabular-nums">{{ status.cache_ttl_seconds }}s</dd>
      </div>
      <div>
        <dt class="text-slate-300">Cache Hits</dt>
        <dd class="font-medium text-green-300 tabular-nums">{{ status.cache_hits }}</dd>
      </div>
      <div>
        <dt class="text-slate-300">Cache Misses</dt>
        <dd class="font-medium text-blue-300 tabular-nums">{{ status.cache_misses }}</dd>
      </div>
      <div>
        <dt class="text-slate-300">Errores upstream</dt>
        <dd class="font-medium text-red-300 tabular-nums">{{ status.upstream_errors }}</dd>
      </div>
      <div>
        <dt class="text-slate-300">Sesiones revocadas</dt>
        <dd class="font-medium text-slate-100 tabular-nums">{{ status.revoked_sessions }}</dd>
      </div>
    </dl>
  </section>
</template>
