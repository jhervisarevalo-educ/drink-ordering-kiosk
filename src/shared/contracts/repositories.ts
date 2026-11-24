// src/shared/contracts/repositories.ts
import type { MenuCategory, MenuItem } from '../types/menu';
import type { Order, OrderState, ProductTotal } from '../types/order';
import type { StaffRecord, NewStaffRecord } from '../types/auth';

export interface MenuRepository {
  listCategories(): MenuCategory[];
  listItems(categoryId: number): MenuItem[];
  getItem(id: number): MenuItem | null;
}

export interface OrderRepository {
  createDraft(code: string): Order;   // throws StorageError (isUniqueViolation) on duplicate code
  codeExists(code: string): boolean;
  findById(id: number): Order | null;
  findCurrentDraft(): Order | null;
  setLineQuantity(orderId: number, menuItemId: number, quantity: number): void; // 0 deletes the line
  setLinePrepared(lineId: number, preparedQty: number): void;
  listByStatus(s: OrderState, opts?: { limit?: number }): Order[]; // oldest confirmedAt first
  codesByStatus(s: OrderState): string[];
  aggregateByStatus(s: OrderState): ProductTotal[];
  updateStatus(orderId: number, to: OrderState, atIso: string): void; // ONLY orderWorkflow calls this
}

export interface StaffRepository {
  findByUsername(username: string): StaffRecord | null; // includes hash, salt, iterations
  count(): number;
  create(u: NewStaffRecord): void;
}
