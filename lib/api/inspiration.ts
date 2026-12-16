// lib/api/inspiration.ts
// Inspirationsfoto bei der Buchung (Nails) — see Gentle.Book.API/Controllers/InspirationController.cs.
import api from './client';

export const inspirationApi = {
  publicStatus: async (bookingId: string): Promise<{ canUpload: boolean; uploaded: number; maxFiles: number }> =>
    (await api.get(`/inspiration/public/${bookingId}`)).data,
  upload: async (bookingId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('images', f));
    return (await api.post(`/inspiration/public/${bookingId}`, form, { timeout: 120000 })).data as { uploaded: number };
  },
  list: async (bookingId: string): Promise<string[]> => ((await api.get(`/inspiration/${bookingId}`)).data as { images: string[] }).images,
  imageUrl: async (bookingId: string, file: string): Promise<string> =>
    URL.createObjectURL((await api.get(`/inspiration/${bookingId}/${encodeURIComponent(file)}`, { responseType: 'blob' })).data),
};
