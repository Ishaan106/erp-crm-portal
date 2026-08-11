import { apiClient } from './client';
import { Customer, Paginated, Product, SalesChallan, User } from '../types';

// ---------- Auth ----------
export const loginApi = (email: string, password: string) =>
  apiClient.post<{ success: boolean; data: { token: string; user: User } }>('/auth/login', { email, password });

export const registerUserApi = (payload: { name: string; email: string; password: string; role: string }) =>
  apiClient.post('/auth/register', payload);

export const meApi = () => apiClient.get<{ success: boolean; data: User }>('/auth/me');

// ---------- Customers ----------
export const listCustomersApi = (params: Record<string, string | number | undefined>) =>
  apiClient.get<Paginated<Customer>>('/customers', { params });

export const getCustomerApi = (id: number) => apiClient.get<{ success: boolean; data: Customer }>(`/customers/${id}`);

export const createCustomerApi = (payload: Partial<Customer>) => apiClient.post('/customers', payload);

export const updateCustomerApi = (id: number, payload: Partial<Customer>) =>
  apiClient.put(`/customers/${id}`, payload);

export const addFollowUpApi = (id: number, payload: { note: string; followUpAt?: string }) =>
  apiClient.post(`/customers/${id}/follow-ups`, payload);

// ---------- Products ----------
export const listProductsApi = (params: Record<string, string | number | undefined>) =>
  apiClient.get<Paginated<Product>>('/products', { params });

export const getProductApi = (id: number) => apiClient.get<{ success: boolean; data: Product }>(`/products/${id}`);

export const createProductApi = (payload: Partial<Product>) => apiClient.post('/products', payload);

export const updateProductApi = (id: number, payload: Partial<Product>) => apiClient.put(`/products/${id}`, payload);

export const addStockMovementApi = (
  id: number,
  payload: { quantity: number; movementType: 'IN' | 'OUT'; reason: string }
) => apiClient.post(`/products/${id}/stock-movements`, payload);

// ---------- Challans ----------
export const listChallansApi = (params: Record<string, string | number | undefined>) =>
  apiClient.get<Paginated<SalesChallan>>('/challans', { params });

export const getChallanApi = (id: number) => apiClient.get<{ success: boolean; data: SalesChallan }>(`/challans/${id}`);

export const createChallanApi = (payload: {
  customerId: number;
  items: { productId: number; quantity: number }[];
  status?: 'DRAFT' | 'CONFIRMED';
}) => apiClient.post('/challans', payload);

export const confirmChallanApi = (id: number) => apiClient.patch(`/challans/${id}/confirm`);

export const cancelChallanApi = (id: number) => apiClient.patch(`/challans/${id}/cancel`);
