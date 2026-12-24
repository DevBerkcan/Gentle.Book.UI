import api from './client';

export interface WaitlistEntry {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  notes?: string;
  status: 'Pending' | 'Notified' | 'Booked' | 'Expired';
  createdAt: string;
  notifiedAt?: string;
  preferredDate?: string;
  preferredStartTime?: string;
  preferredEndTime?: string;
  /** Flexible waitlist: last day of the wish period. */
  preferredDateTo?: string | null;
  /** Allowed weekdays, bit mask 1 << day (0 = Sunday … 6 = Saturday); 0 = any. */
  preferredWeekdays?: number;
  reservedDate?: string | null;
  reservedStartTime?: string;
  reservationExpiresAt?: string;
  serviceName?: string;
  employeeName?: string;
}

export interface JoinWaitlistDto {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  notes?: string;
  serviceId?: string;
  employeeId?: string;
  preferredDate?: string;
  preferredStartTime?: string;
  preferredEndTime?: string;
  /** Flexible waitlist: last day of the wish period (max. 30 days). */
  preferredDateTo?: string;
  /** Allowed weekdays, bit mask 1 << day (0 = Sunday … 6 = Saturday); 0 = any. */
  preferredWeekdays?: number;
}

/** Public: customer joins the waitlist (no auth needed) */
export async function joinWaitlist(slug: string, dto: JoinWaitlistDto): Promise<{ message: string; id: string }> {
  const res = await api.post(`/public/${slug}/waitlist`, dto);
  return res.data;
}

/** Admin: get all waitlist entries */
export async function getWaitlist(params?: { status?: string; date?: string }): Promise<WaitlistEntry[]> {
  const res = await api.get('/waitlist', { params });
  return res.data;
}

/** Admin: delete a waitlist entry */
export async function deleteWaitlistEntry(id: string): Promise<void> {
  await api.delete(`/waitlist/${id}`);
}

/** Admin: mark entry as notified */
export async function markWaitlistNotified(id: string): Promise<void> {
  await api.patch(`/waitlist/${id}/mark-notified`);
}

export interface WaitlistRefillWindow { offered: number; refilled: number; expired: number; refilledRevenue: number }
export interface WaitlistStats { last30Days: WaitlistRefillWindow; total: WaitlistRefillWindow; currency: string; waitingNow: number }

/** Admin: how many freed slots the waitlist refilled ("Abgesagte Termine nachbesetzen"). */
export async function getWaitlistStats(): Promise<WaitlistStats> {
  const res = await api.get('/waitlist/stats');
  return res.data;
}
