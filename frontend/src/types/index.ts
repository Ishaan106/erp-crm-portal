export type Role = 'ADMIN' | 'SALES' | 'WAREHOUSE' | 'ACCOUNTS';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export type CustomerType = 'RETAIL' | 'WHOLESALE' | 'DISTRIBUTOR';
export type CustomerStatus = 'LEAD' | 'ACTIVE' | 'INACTIVE';

export interface Customer {
  id: number;
  name: string;
  mobile: string;
  email?: string | null;
  businessName?: string | null;
  gstNumber?: string | null;
  customerType: CustomerType;
  address?: string | null;
  status: CustomerStatus;
  followUpDate?: string | null;
  notes?: string | null;
  createdAt: string;
  followUps?: FollowUp[];
  challans?: SalesChallan[];
}

export interface FollowUp {
  id: number;
  customerId: number;
  note: string;
  followUpAt?: string | null;
  createdAt: string;
  createdBy?: { name: string };
}

export interface Product {
  id: number;
  name: string;
  sku: string;
  category?: string | null;
  unitPrice: string | number;
  currentStock: number;
  minStockAlert: number;
  location?: string | null;
  stockMovements?: StockMovement[];
}

export type MovementType = 'IN' | 'OUT';

export interface StockMovement {
  id: number;
  productId: number;
  quantity: number;
  movementType: MovementType;
  reason: string;
  createdAt: string;
  createdBy?: { name: string };
}

export type ChallanStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';

export interface ChallanItem {
  id: number;
  productId: number;
  productNameSnap: string;
  productSkuSnap: string;
  unitPriceSnap: string | number;
  quantity: number;
}

export interface SalesChallan {
  id: number;
  challanNumber: string;
  customerId: number;
  totalQuantity: number;
  status: ChallanStatus;
  createdAt: string;
  customer?: { name: string; mobile: string };
  items: ChallanItem[];
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
