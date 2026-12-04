// src/shared/contracts/services.ts
import type { Order, OrderEvent, ProductTotal } from '../types/order';
import type { Result } from '../types/result';
import type { Session } from '../types/auth';

export interface OrderWorkflow {
  applyEvent(orderId: number, event: OrderEvent): Result<Order>; // NOT_ALLOWED leaves DB untouched
}

export interface CustomerOrderService {
  getCurrentOrder(): Order | null;
  addItem(menuItemId: number): Result<Order>;
  setQuantity(menuItemId: number, qty: number): Result<Order>;
  confirm(orderId: number): Result<Order>; // EMPTY_CART | NOT_ALLOWED
  cancel(orderId: number): Result<Order>;
  collect(orderId: number): Result<Order>;

  getStatusBoard(): {
    preparing: string[];
    nowServing: string[];
  }
}

export interface KitchenService {
  listTickets(limit: number): Order[]; // PREPARING, oldest first
  getProductTotals(): ProductTotal[];
  setLinePrepared(lineId: number, preparedQty: number): Result<void>;
  approve(orderId: number): Result<Order>; // ITEMS_INCOMPLETE | NOT_ALLOWED
  cancel(orderId: number): Result<Order>;  // NOT_ALLOWED | NOT_FOUND
}

export interface AuthService {
  // AUTH_INVALID | AUTH_FORBIDDEN | CRYPTO_UNAVAILABLE
  login(username: string, password: string): Promise<Result<Session>>;
  logout(): void;
  getSession(): Session | null;
  isStaff(): boolean; // re-verifies the user and role in SQLite
}
