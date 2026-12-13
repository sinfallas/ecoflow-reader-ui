// SPDX-License-Identifier: MIT
import { computed, ref, type ComputedRef, type Ref } from 'vue';
import api, { ApiError, isAbortError, type EcoFlowApi } from '../services/api';
import type { AuthUser } from '../types/ecoflow';

const LOGIN_FALLBACK_ERROR = 'No fue posible iniciar sesión. Verifica tus credenciales.';

export interface UseAuthReturn {
  readonly user: Ref<AuthUser | null>;
  readonly authReady: Ref<boolean>;
  readonly authLoading: Ref<boolean>;
  readonly authError: Ref<string | null>;
  readonly isAuthenticated: ComputedRef<boolean>;
  readonly isAdmin: ComputedRef<boolean>;
  checkSession(signal?: AbortSignal): Promise<void>;
  signIn(username: string, password: string): Promise<boolean>;
  signOut(): Promise<void>;
  clearSession(): void;
}

export function useAuth(apiClient: EcoFlowApi = api): UseAuthReturn {
  const user = ref<AuthUser | null>(null);
  const authReady = ref(false);
  const authLoading = ref(false);
  const authError = ref<string | null>(null);

  const isAuthenticated = computed(() => user.value !== null);
  const isAdmin = computed(() => user.value?.role === 'admin');

  const clearSession = (): void => {
    user.value = null;
  };

  const checkSession = async (signal?: AbortSignal): Promise<void> => {
    authLoading.value = true;
    try {
      user.value = await apiClient.getMe(signal);
      authError.value = null;
    } catch (err: unknown) {
      if (!isAbortError(err)) {
        user.value = null;
      }
    } finally {
      authLoading.value = false;
      authReady.value = true;
    }
  };

  const signIn = async (username: string, password: string): Promise<boolean> => {
    authLoading.value = true;
    authError.value = null;
    try {
      user.value = await apiClient.login(username.trim(), password);
      return true;
    } catch (err: unknown) {
      authError.value = err instanceof ApiError ? err.message : LOGIN_FALLBACK_ERROR;
      user.value = null;
      return false;
    } finally {
      authLoading.value = false;
      authReady.value = true;
    }
  };

  const signOut = async (): Promise<void> => {
    const token = user.value?.csrf_token;
    if (token) {
      try {
        await apiClient.logout(token);
      } catch {
        // Garantiza limpieza local de sesión incluso ante fallo de red en logout
      }
    }
    user.value = null;
    authError.value = null;
  };

  return {
    user,
    authReady,
    authLoading,
    authError,
    isAuthenticated,
    isAdmin,
    checkSession,
    signIn,
    signOut,
    clearSession,
  };
}
