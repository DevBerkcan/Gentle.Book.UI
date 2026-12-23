// lib/api/checkIn.ts
// Wallet-Check-in — see Gentle.Book.API/Controllers/AdminCheckInController.cs.
import api from './client';

export interface CheckInBooking {
  id: string;
  startTime: string;
  endTime: string;
  status: 'Pending' | 'Confirmed' | 'Completed' | 'NoShow' | 'Cancelled';
  checkedInAt: string | null;
  serviceName: string;
  employeeName: string | null;
  customerNotes: string | null;
}

export interface CheckInVoucher {
  code: string;
  type: string;
  remainingAmount: number | null;
  remainingSessions: number | null;
  percentageValue: number | null;
  expiresAt: string | null;
}

export interface CheckInLookup {
  customer: { id: string; firstName: string; lastName: string; phone: string | null };
  today: string;
  bookings: CheckInBooking[];
  stamps: { target: number; current: number; completedVisits: number; rewardLabel: string } | null;
  vouchers: CheckInVoucher[];
}

export const checkInApi = {
  lookup: async (code: string): Promise<CheckInLookup> => (await api.post('/admin/check-in/lookup', { code })).data,
  checkIn: async (bookingId: string): Promise<{ id: string; checkedInAt: string | null }> =>
    (await api.post(`/admin/check-in/bookings/${bookingId}`)).data,
  undo: async (bookingId: string): Promise<{ id: string; checkedInAt: string | null }> =>
    (await api.delete(`/admin/check-in/bookings/${bookingId}`)).data,
};
