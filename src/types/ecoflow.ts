// SPDX-License-Identifier: MIT
export type UserRole = 'viewer' | 'admin';

export interface AuthUser {
  readonly username: string;
  readonly role: UserRole;
  readonly csrf_token: string;
}

export interface BatteryData {
  readonly level: number;
  readonly target_level: number;
  readonly cycles: number;
  readonly health: number;
  readonly temp_c: number;
  readonly remain_cap_mah: number;
  readonly full_cap_mah: number;
  readonly voltage_mv: number;
}

export interface PowerInData {
  readonly total_watts: number;
  readonly solar_watts: number;
  readonly ac_watts: number;
  readonly time_remaining_mins: number;
  readonly ac_in_voltage: number;
  readonly ac_in_freq: number;
}

export interface PowerOutData {
  readonly total_watts: number;
  readonly time_remaining_mins: number;
  readonly ac_enabled: boolean;
  readonly dc_enabled: boolean;
  readonly ac_watts: number;
  readonly dc_car_watts: number;
  readonly usb_c_1_watts: number;
  readonly usb_c_2_watts: number;
  readonly usb_a_1_watts: number;
  readonly usb_a_2_watts: number;
}

export interface DeviceTelemetry {
  readonly status: 'ok';
  readonly battery: BatteryData;
  readonly power_in: PowerInData;
  readonly power_out: PowerOutData;
}

export interface DeviceError {
  readonly status: 'error';
  readonly error: string;
}

export type DeviceEntry = DeviceTelemetry | DeviceError;

export interface DevicesResponse {
  readonly devices: Record<string, DeviceEntry>;
  readonly cached: boolean;
  readonly collected_at: string;
}

export interface AdminStatus {
  readonly app_env: string;
  readonly mock_mode: boolean;
  readonly configured_devices_count: number;
  readonly cache_ttl_seconds: number;
  readonly cache_entries: number;
  readonly cache_hits: number;
  readonly cache_misses: number;
  readonly upstream_errors: number;
  readonly revoked_sessions: number;
}
