// src/shared/types/order.ts
export type OrderState = 'ORDERING' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'CANCELLED';
export type OrderEvent = 'confirm' | 'approve' | 'collect' | 'cancel';

export interface OrderLine {
  id:             number;
  menuItemId:     number;
  itemName:       string;
  categoryName:   string;
  quantity:       number;
  preparedQty:    number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface Order {
  id:          number;
  code:        string;
  status:      OrderState;
  lines:       OrderLine[];
  totalCents:  number;
  createdAt:   string;
  confirmedAt: string | null;
  readyAt:     string | null;
  pickedUpAt:  string | null;
  cancelledAt: string | null;
}

export interface ProductTotal {
  categoryName:  string;
  itemName:      string;
  totalQuantity: number
}
