import type { PrintSize, Role } from './enums';

/** Response DTOs shared by API serializers and the web app. */

export interface UserDto {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  active: boolean;
}

export interface MeDto {
  user: UserDto;
  csrfToken: string;
}

export interface SettingsDto {
  shopName: string;
  address: string | null;
  phone: string | null;
  staffDiscountLimit: number;
  defaultPrint: PrintSize;
}

export interface HealthDto {
  status: 'ok' | 'degraded';
  db: 'up' | 'down';
  time: string;
  version: string;
}
