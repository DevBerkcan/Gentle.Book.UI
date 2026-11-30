// lib/api/customerMerge.ts
// "Kundenkarten zusammenführen" — see Gentle.Book.API/Controllers/CustomerMergeController.cs.
import api from './client';

export type DuplicateReason = 'email' | 'phone' | 'name';

export interface DuplicateCustomerMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  bookingCount: number;
  createdAt: string;
  lastVisit: string | null;
}

export interface DuplicateCustomerGroup {
  reasons: DuplicateReason[];
  suggestedKeepId: string;
  customers: DuplicateCustomerMember[];
}

export interface CustomerMergeResult {
  keptCustomerId: string;
  mergedCustomerId: string;
  movedBookings: number;
  movedPackages: number;
  movedVouchers: number;
  movedReviews: number;
  movedReferrals: number;
  movedLoyaltyTransactions: number;
}

export async function getDuplicateCustomers(): Promise<DuplicateCustomerGroup[]> {
  const { data } = await api.get<DuplicateCustomerGroup[]>('/customers/duplicates');
  return data;
}

export async function mergeCustomers(keepId: string, sourceCustomerId: string): Promise<CustomerMergeResult> {
  const { data } = await api.post<CustomerMergeResult>(`/customers/${keepId}/merge`, { sourceCustomerId });
  return data;
}
