<script setup lang="ts">
  // SPDX-License-Identifier: MIT
  import { onMounted, onUnmounted, ref } from 'vue';
  import AdminStatusPanel from './components/AdminStatusPanel.vue';
  import DeviceCard from './components/DeviceCard.vue';
  import DeviceDetailModal from './components/DeviceDetailModal.vue';
  import LoginView from './components/LoginView.vue';
  import { useAuth } from './composables/useAuth';
  import { useTelemetry } from './composables/useTelemetry';

  const auth = useAuth();
  const telemetryState = useTelemetry({
    onUnauthorized: () => {
      selectedSerialNumber.value = null;
      showAdminPanel.value = false;
      auth.clearSession();
    },
  });

  const selectedSerialNumber = ref<string | null>(null);
  const showAdminPanel = ref(false);
  let sessionController: AbortController | null = null;

  const handleLogin = async (username: string, password: string): Promise<void> => {
    const ok = await auth.signIn(username, password);
    if (ok) {
      telemetryState.startPolling();
    }
  };

  const handleLogout = async (): Promise<void> => {
    selectedSerialNumber.value = null;
    showAdminPanel.value = false;
    telemetryState.reset();
    await auth.signOut();
  };

  const handleManualRefresh = (): void => {
    void telemetryState.fetchNow(auth.isAdmin.value);
  };

  onMounted(() => {
    sessionController = new AbortController();
    void auth.checkSession(sessionController.signal).then(() => {
      if (auth.isAuthenticated.value) {
        telemetryState.startPolling();
      }
    });
  });

  onUnmounted(() => {
    sessionController?.abort();
    telemetryState.stopPolling();
  });
</script>

<template>
  <div class="flex min-h-screen flex-col bg-slate-900 text-slate-100">
    <header class="border-b border-slate-800 bg-slate-950/70">
      <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-8"
      >
        <div>
          <h1 class="text-2xl font-bold text-green-400 md:text-3xl">EcoFlow Reader</h1>
          <p class="text-xs text-slate-300">Telemetría segura en tiempo real</p>
        </div>

        <nav
          v-if="auth.isAuthenticated.value"
          aria-label="Controles de sesión y telemetría"
          class="flex flex-wrap items-center gap-3"
        >
          <div role="status" aria-live="polite" class="flex items-center gap-2 text-sm">
            <span class="relative flex h-3 w-3" aria-hidden="true">
              <span
                v-if="!telemetryState.error.value"
                class="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75 motion-reduce:animate-none"
              ></span>
              <span
                class="relative inline-flex h-3 w-3 rounded-full"
                :class="telemetryState.error.value ? 'bg-red-500' : 'bg-green-500'"
              ></span>
            </span>
            <span class="text-slate-200">
              {{ telemetryState.error.value ? 'Degradado' : 'En vivo' }}
            </span>
          </div>

          <button
            type="button"
            :disabled="telemetryState.refreshing.value"
            class="min-h-10 cursor-pointer rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-60"
            @click="handleManualRefresh"
          >
            {{ telemetryState.refreshing.value ? 'Actualizando...' : '🔄 Refrescar' }}
          </button>

          <button
            v-if="auth.isAdmin.value"
            type="button"
            class="min-h-10 cursor-pointer rounded-lg border border-amber-500/50 bg-slate-800 px-3 py-1.5 text-sm font-medium text-amber-200 hover:bg-slate-700"
            @click="showAdminPanel = !showAdminPanel"
          >
            {{ showAdminPanel ? 'Ocultar diagnóstico' : 'Diagnóstico Admin' }}
          </button>

          <span
            class="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
          >
            {{ auth.user.value?.username }} ({{ auth.user.value?.role }})
          </span>

          <button
            type="button"
            class="min-h-10 cursor-pointer rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-600"
            @click="void handleLogout()"
          >
            Cerrar sesión
          </button>
        </nav>
      </div>
    </header>

    <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8">
      <div
        v-if="!auth.authReady.value"
        role="status"
        aria-live="polite"
        class="flex h-64 items-center justify-center text-slate-300"
      >
        Verificando sesión...
      </div>

      <LoginView
        v-else-if="!auth.isAuthenticated.value"
        :loading="auth.authLoading.value"
        :error-message="auth.authError.value"
        @submit="(u, p) => void handleLogin(u, p)"
      />

      <div v-else class="space-y-6">
        <AdminStatusPanel v-if="auth.isAdmin.value && showAdminPanel" />

        <div
          v-if="telemetryState.error.value"
          role="alert"
          class="rounded-lg border border-red-700 bg-red-950/70 p-4 text-sm text-red-200"
        >
          <p class="font-semibold">{{ telemetryState.error.value }}</p>
          <p
            v-if="telemetryState.lastUpdatedAt.value"
            class="mt-1 text-xs text-red-300 tabular-nums"
          >
            Mostrando última lectura válida ({{ telemetryState.lastUpdatedAt.value }}).
          </p>
        </div>

        <div
          v-if="telemetryState.loading.value && !telemetryState.telemetry.value"
          role="status"
          aria-live="polite"
          class="flex h-64 items-center justify-center text-slate-300"
        >
          <span class="animate-pulse text-lg motion-reduce:animate-none">
            Conectando con la telemetría...
          </span>
        </div>

        <section
          v-else-if="telemetryState.isEmpty.value"
          role="status"
          class="rounded-xl border border-slate-700 bg-slate-800 p-8 text-center"
        >
          <h2 class="text-lg font-semibold text-slate-100">Sin dispositivos configurados</h2>
          <p class="mt-2 text-sm text-slate-300">
            No se encontraron estaciones EcoFlow autorizadas en el backend.
          </p>
        </section>

        <div v-else class="space-y-6">
          <p
            v-if="telemetryState.lastUpdatedAt.value"
            class="text-right text-xs text-slate-300 tabular-nums"
          >
            Última lectura: {{ telemetryState.lastUpdatedAt.value }}
            <span v-if="telemetryState.telemetry.value?.cached">(caché TTL)</span>
          </p>

          <DeviceCard
            v-for="[sn, entry] in telemetryState.deviceEntries.value"
            :key="sn"
            :serial-number="sn"
            :entry="entry"
            @inspect="(id) => (selectedSerialNumber = id)"
          />
        </div>
      </div>

      <DeviceDetailModal
        v-if="selectedSerialNumber"
        :serial-number="selectedSerialNumber"
        :can-force-refresh="auth.isAdmin.value"
        @close="selectedSerialNumber = null"
      />
    </main>

    <footer
      class="mt-auto border-t border-slate-800 bg-slate-950/60 py-4 text-center text-xs text-slate-300"
    >
      EcoFlow Reader UI · Estándar QA-11X Enterprise (WCAG 2.1 AA · CSP Strict · BFF TLS)
    </footer>
  </div>
</template>
