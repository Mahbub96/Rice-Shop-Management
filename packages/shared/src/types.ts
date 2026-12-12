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

export interface ItemDto {
  id: string;
  brand: string;
  bagKg: number;
  sellPrice: number;
  active: boolean;
}

export interface BuyerDto {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  active: boolean;
}

export interface PartyDto {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  active: boolean;
}

/** Public/staff-safe stock item view (never includes buying cost: PERM-1, SEC-3). */
export interface StockItemDto {
  itemId: string;
  brand: string;
  bagKg: number;
  sellPrice: number;
  active: boolean;
  bags: number;
}

export interface OpeningBalancesSummaryDto {
  date: string | null;
  stock: { itemId: string; brand: string; bagKg: number; bags: number; unitCost: number }[];
  buyers: { buyerId: string; name: string; kind: 'due' | 'advance'; amount: number }[];
  parties: { partyId: string; name: string; kind: 'payable' | 'advance'; amount: number }[];
}
