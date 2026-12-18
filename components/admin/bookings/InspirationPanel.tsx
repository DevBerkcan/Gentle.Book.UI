// components/admin/bookings/InspirationPanel.tsx
// Nails: the customer's inspiration photos for this appointment (private, staff only).
"use client";

import { useEffect, useState } from "react";
import { Images } from "lucide-react";
import { inspirationApi } from "@/lib/api/inspiration";

export function InspirationPanel({ bookingId }: { bookingId: string }) {
  const [urls, setUrls] = useState<string[]>([]);

  useEffect(() => {
    let created: string[] = [];
    inspirationApi.list(bookingId)
      .then((files) => Promise.all(files.map((f) => inspirationApi.imageUrl(bookingId, f).catch(() => ""))))
      .then((u) => { created = u.filter(Boolean); setUrls(created); })
      .catch(() => setUrls([]));
    return () => created.forEach((u) => URL.revokeObjectURL(u));
  }, [bookingId]);

  if (urls.length === 0) return null;
  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
      <p className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5 mb-2"><Images size={14} className="text-[#6355E4]" /> Wunschdesign der Kundin</p>
      <div className="grid grid-cols-3 gap-2">
        {urls.map((u, i) => (
          <a key={i} href={u} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Inspiration ${i + 1}`} className="w-full h-24 object-cover rounded-lg border border-[#ECEBF2]" />
          </a>
        ))}
      </div>
    </div>
  );
}
