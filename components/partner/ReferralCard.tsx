'use client';

// The partner's personal sign-up link (gentlebook.de/register?partner=CODE) with copy, share and a
// QR code for print. Studios that request their trial through it are assigned to the partner.
import { useState } from 'react';
import Link from 'next/link';
import QRCodeSVG from 'react-qr-code';
import { Check, Copy, Download, FileImage, Link2, Share2 } from 'lucide-react';

const QR_ID = 'partner-referral-qr';

function download(href: string, name: string) {
  const a = document.createElement('a');
  a.href = href; a.download = name; a.click();
}

export default function ReferralCard({ url, code }: { url: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the link is selectable below */ }
  };

  const share = () => navigator.share({
    title: 'GentleBook 14 Tage kostenlos testen',
    text: 'Hier kannst du GentleBook 14 Tage kostenlos testen:',
    url,
  }).catch(() => {});

  const svgMarkup = () => {
    const svg = document.getElementById(QR_ID);
    return svg ? new XMLSerializer().serializeToString(svg) : null;
  };

  const downloadSvg = () => {
    const markup = svgMarkup();
    if (!markup) return;
    const href = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
    download(href, `gentlebook-empfehlung-${code}.svg`);
    URL.revokeObjectURL(href);
  };

  const downloadPng = () => {
    const markup = svgMarkup();
    if (!markup) return;
    const img = new Image();
    img.onload = () => {
      const size = 1024, pad = 64;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, pad, pad, size, size);
      download(canvas.toDataURL('image/png'), `gentlebook-empfehlung-${code}.png`);
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
  };

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex flex-col md:flex-row gap-6 md:items-center">
        <div className="flex-1 min-w-0 space-y-3">
          <h2 className="font-semibold text-gray-900 inline-flex items-center gap-2">
            <Link2 size={18} className="text-[#6355E4]" /> Dein Empfehlungslink für GentleBook
          </h2>
          <p className="text-sm text-gray-600">
            Studios, die ihren kostenlosen Test über diesen Link oder den QR-Code anfragen, werden dir automatisch
            zugeordnet. Du siehst sie unter „Abrechnung“, sobald sie sich angemeldet haben.
          </p>
          <div className="flex items-stretch gap-2">
            <input readOnly value={url} onFocus={e => e.currentTarget.select()} aria-label="Empfehlungslink"
              className="flex-1 min-w-0 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800" />
            <button type="button" onClick={copy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6355E4] px-3 py-2 text-sm font-medium text-white hover:bg-[#5446d4]">
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Kopiert' : 'Kopieren'}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {canShare && (
              <button type="button" onClick={share}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
                <Share2 size={15} /> Teilen
              </button>
            )}
            <Link href="/partner/flyer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#6355E4]/10 px-3 py-2 text-sm font-medium text-[#6355E4] hover:bg-[#6355E4]/15">
              <FileImage size={15} /> Flyer mit QR-Code
            </Link>
            <button type="button" onClick={downloadPng}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <Download size={15} /> QR-Code (PNG)
            </button>
            <button type="button" onClick={downloadSvg}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <Download size={15} /> QR-Code (SVG, für Druck)
            </button>
          </div>
          <p className="text-xs text-gray-500">
            Meldet sich ein Studio ohne deinen Link an, gib Berk-Can Bescheid – dann wird es dir von Hand zugeordnet.
          </p>
        </div>
        <div className="shrink-0 self-center rounded-xl border border-gray-100 p-3 bg-white">
          <QRCodeSVG id={QR_ID} value={url} size={152} fgColor="#111318" bgColor="#ffffff" level="M" />
        </div>
      </div>
    </section>
  );
}
