<script setup lang="ts">
  // SPDX-License-Identifier: MIT
  import { ref } from 'vue';

  interface Props {
    readonly loading: boolean;
    readonly errorMessage: string | null;
  }

  defineProps<Props>();

  const emit = defineEmits<{
    submit: [username: string, password: string];
  }>();

  const username = ref('');
  const password = ref('');

  const handleSubmit = (): void => {
    if (!username.value.trim() || !password.value) {
      return;
    }
    emit('submit', username.value.trim(), password.value);
  };
</script>

<template>
  <section
    aria-labelledby="login-heading"
    class="mx-auto my-12 w-full max-w-md rounded-xl border border-slate-700 bg-slate-800 p-6 shadow-xl"
  >
    <h2 id="login-heading" class="mb-2 text-2xl font-bold text-slate-100">Iniciar sesión</h2>
    <p class="mb-6 text-sm text-slate-300">
      Accede al panel de telemetría EcoFlow mediante sesión segura BFF.
    </p>

    <div
      v-if="errorMessage"
      role="alert"
      class="mb-4 rounded-lg border border-red-700 bg-red-950/70 p-3 text-sm text-red-200"
    >
      {{ errorMessage }}
    </div>

    <form class="space-y-4" @submit.prevent="handleSubmit">
      <div>
        <label for="ecoflow-username" class="mb-1 block text-sm font-medium text-slate-200">
          Usuario
        </label>
        <input
          id="ecoflow-username"
          v-model="username"
          type="text"
          name="username"
          autocomplete="username"
          required
          class="min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
        />
      </div>

      <div>
        <label for="ecoflow-password" class="mb-1 block text-sm font-medium text-slate-200">
          Contraseña
        </label>
        <input
          id="ecoflow-password"
          v-model="password"
          type="password"
          name="password"
          autocomplete="current-password"
          required
          class="min-h-11 w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-400"
        />
      </div>

      <button
        type="submit"
        :disabled="loading"
        class="min-h-11 w-full cursor-pointer rounded-lg bg-green-600 px-4 py-2 font-semibold text-slate-950 transition-colors hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {{ loading ? 'Verificando...' : 'Entrar al panel' }}
      </button>
    </form>
  </section>
</template>
