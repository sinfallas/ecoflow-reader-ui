// SPDX-License-Identifier: MIT
import axios, { type AxiosInstance, type AxiosResponse } from 'axios';
import type { z } from 'zod';
import {
  adminStatusSchema,
  authUserSchema,
  devicesResponseSchema,
  deviceTelemetrySchema,
} from '../schemas/ecoflow';
import type { AdminStatus, AuthUser, DevicesResponse, DeviceTelemetry } from '../types/ecoflow';

const DEFAULT_API_BASE_URL = '/api/v1';
const REQUEST_TIMEOUT_MS = 8000;
const JSON_CONTENT_TYPE = 'application/json';
const INVALID_RESPONSE_MSG = 'Respuesta inválida del servidor de telemetría.';
const AUTH_REQUIRED_MSG = 'Sesión expirada o no autenticada.';
const FORBIDDEN_MSG = 'Permisos insuficientes para realizar esta acción.';
const RATE_LIMIT_MSG = 'Demasiados intentos. Espera unos instantes e inténtalo nuevamente.';
const NETWORK_ERROR_MSG = 'No fue posible conectar con el servicio de telemetría.';

export class ApiError extends Error {
  readonly statusCode: number | null;
  readonly isAuthError: boolean;

  constructor(message: string, statusCode: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.isAuthError = statusCode === 401;
  }
}

export function resolveApiBaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_API_BASE_URL;
}

function readContentType(response: AxiosResponse<unknown>): string {
  const raw = response.headers['content-type'];
  return typeof raw === 'string' ? raw.toLowerCase() : '';
}

function parseValidatedJson<T>(response: AxiosResponse<unknown>, schema: z.ZodType<T>): T {
  if (!readContentType(response).includes(JSON_CONTENT_TYPE)) {
    throw new ApiError(INVALID_RESPONSE_MSG, response.status);
  }
  const parsed = schema.safeParse(response.data);
  if (!parsed.success) {
    throw new ApiError(INVALID_RESPONSE_MSG, response.status);
  }
  return parsed.data;
}

function mapStatusToSafeMessage(status: number | undefined): string {
  if (status === 401) {
    return AUTH_REQUIRED_MSG;
  }
  if (status === 403) {
    return FORBIDDEN_MSG;
  }
  if (status === 429) {
    return RATE_LIMIT_MSG;
  }
  return NETWORK_ERROR_MSG;
}

export function normalizeApiError(err: unknown): ApiError {
  if (err instanceof ApiError) {
    return err;
  }
  if (!axios.isAxiosError(err)) {
    return new ApiError(NETWORK_ERROR_MSG, null);
  }
  const status = err.response?.status;
  return new ApiError(mapStatusToSafeMessage(status), status ?? null);
}

export function isAbortError(err: unknown): boolean {
  if (axios.isCancel(err)) {
    return true;
  }
  return err instanceof Error && err.name === 'AbortError';
}

export function createApiClient(
  baseURL = resolveApiBaseUrl(import.meta.env.VITE_API_URL),
): AxiosInstance {
  return axios.create({
    baseURL,
    withCredentials: true,
    timeout: REQUEST_TIMEOUT_MS,
    headers: {
      Accept: JSON_CONTENT_TYPE,
      'Content-Type': JSON_CONTENT_TYPE,
    },
  });
}

const defaultClient = createApiClient();

export interface EcoFlowApi {
  login(username: string, password: string, signal?: AbortSignal): Promise<AuthUser>;
  getMe(signal?: AbortSignal): Promise<AuthUser>;
  logout(csrfToken: string, signal?: AbortSignal): Promise<void>;
  getDevices(refresh?: boolean, signal?: AbortSignal): Promise<DevicesResponse>;
  getDevice(sn: string, refresh?: boolean, signal?: AbortSignal): Promise<DeviceTelemetry>;
  getAdminStatus(signal?: AbortSignal): Promise<AdminStatus>;
}

export function buildEcoFlowApi(client: AxiosInstance = defaultClient): EcoFlowApi {
  return {
    async login(username: string, password: string, signal?: AbortSignal): Promise<AuthUser> {
      try {
        const res = await client.post<unknown>('/auth/login', { username, password }, { signal });
        return parseValidatedJson(res, authUserSchema);
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },

    async getMe(signal?: AbortSignal): Promise<AuthUser> {
      try {
        const res = await client.get<unknown>('/auth/me', { signal });
        return parseValidatedJson(res, authUserSchema);
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },

    async logout(csrfToken: string, signal?: AbortSignal): Promise<void> {
      try {
        await client.post<unknown>(
          '/auth/logout',
          {},
          { signal, headers: { 'X-CSRF-Token': csrfToken } },
        );
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },

    async getDevices(refresh = false, signal?: AbortSignal): Promise<DevicesResponse> {
      try {
        const params = refresh ? { refresh: 'true' } : undefined;
        const res = await client.get<unknown>('/devices', { params, signal });
        return parseValidatedJson(res, devicesResponseSchema);
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },

    async getDevice(sn: string, refresh = false, signal?: AbortSignal): Promise<DeviceTelemetry> {
      try {
        const params = refresh ? { refresh: 'true' } : undefined;
        const encoded = encodeURIComponent(sn);
        const res = await client.get<unknown>(`/devices/${encoded}`, { params, signal });
        return parseValidatedJson(res, deviceTelemetrySchema);
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },

    async getAdminStatus(signal?: AbortSignal): Promise<AdminStatus> {
      try {
        const res = await client.get<unknown>('/admin/status', { signal });
        return parseValidatedJson(res, adminStatusSchema);
      } catch (err: unknown) {
        throw normalizeApiError(err);
      }
    },
  };
}

const api: EcoFlowApi = buildEcoFlowApi();
export default api;
