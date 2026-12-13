// SPDX-License-Identifier: MIT
import { z } from 'zod';
import type { AdminStatus, AuthUser, DevicesResponse, DeviceTelemetry } from '../types/ecoflow';

const nfkcNonEmpty = z
  .string()
  .transform((value) => value.normalize('NFKC').trim())
  .refine((value) => value.length > 0);

export const authUserSchema = z
  .object({
    username: nfkcNonEmpty,
    role: z.enum(['viewer', 'admin']),
    csrf_token: nfkcNonEmpty,
  })
  .strict() satisfies z.ZodType<AuthUser>;

export const batteryDataSchema = z
  .object({
    level: z.number().finite().min(0).max(100),
    target_level: z.number().finite().min(0).max(100),
    cycles: z.number().finite().min(0),
    health: z.number().finite().min(0).max(100),
    temp_c: z.number().finite(),
    remain_cap_mah: z.number().finite().min(0),
    full_cap_mah: z.number().finite().min(0),
    voltage_mv: z.number().finite().min(0),
  })
  .strict();

export const powerInDataSchema = z
  .object({
    total_watts: z.number().finite().min(0),
    solar_watts: z.number().finite().min(0),
    ac_watts: z.number().finite().min(0),
    time_remaining_mins: z.number().finite().min(0),
    ac_in_voltage: z.number().finite().min(0),
    ac_in_freq: z.number().finite().min(0),
  })
  .strict();

export const powerOutDataSchema = z
  .object({
    total_watts: z.number().finite().min(0),
    time_remaining_mins: z.number().finite(),
    ac_enabled: z.boolean(),
    dc_enabled: z.boolean(),
    ac_watts: z.number().finite().min(0),
    dc_car_watts: z.number().finite().min(0),
    usb_c_1_watts: z.number().finite().min(0),
    usb_c_2_watts: z.number().finite().min(0),
    usb_a_1_watts: z.number().finite().min(0),
    usb_a_2_watts: z.number().finite().min(0),
  })
  .strict();

export const deviceTelemetrySchema = z
  .object({
    status: z.literal('ok'),
    battery: batteryDataSchema,
    power_in: powerInDataSchema,
    power_out: powerOutDataSchema,
  })
  .strict() satisfies z.ZodType<DeviceTelemetry>;

export const deviceErrorSchema = z
  .object({
    status: z.literal('error'),
    error: nfkcNonEmpty,
  })
  .strict();

export const deviceEntrySchema = z.discriminatedUnion('status', [
  deviceTelemetrySchema,
  deviceErrorSchema,
]);

export const devicesResponseSchema = z
  .object({
    devices: z.record(nfkcNonEmpty, deviceEntrySchema),
    cached: z.boolean(),
    collected_at: nfkcNonEmpty,
  })
  .strict() satisfies z.ZodType<DevicesResponse>;

export const adminStatusSchema = z
  .object({
    app_env: nfkcNonEmpty,
    mock_mode: z.boolean(),
    configured_devices_count: z.number().finite().min(0),
    cache_ttl_seconds: z.number().finite().min(0),
    cache_entries: z.number().finite().min(0),
    cache_hits: z.number().finite().min(0),
    cache_misses: z.number().finite().min(0),
    upstream_errors: z.number().finite().min(0),
    revoked_sessions: z.number().finite().min(0),
  })
  .strict() satisfies z.ZodType<AdminStatus>;
