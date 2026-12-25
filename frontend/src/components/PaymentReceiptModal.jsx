import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  MessageSquareMore,
  Printer,
  QrCode,
  X,
} from 'lucide-react';
import {
  DEFAULT_KOST_PROFILE,
  numberToTerbilangId,
} from '../engine/kostEngine';
import { useKost } from '../context/KostContext';
import { formatRp } from '../utils/formatters';
import { hasQrisImage, resolveReceiptPaymentInfo } from '../utils/paymentUtils';
import QrisModal from './QrisModal';
import ReceiptWhatsAppModal from './ReceiptWhatsAppModal';

export default function PaymentReceiptModal({ receipt, onClose, onShowToast }) {
  const { kostProfile, tenants } = useKost();
  const profile = kostProfile || DEFAULT_KOST_PROFILE;
  const [isWaModalOpen, setIsWaModalOpen] = useState(false);
  const [isQrisModalOpen, setIsQrisModalOpen] = useState(false);

  const resolvedTenantPhone = useMemo(() => {
    if (!receipt) return '';
    if (receipt.tenantPhone) return receipt.tenantPhone;
    const matchedTenant = tenants?.find((t) => t.id === receipt.tenantId);
    return matchedTenant?.phone || '';
  }, [receipt, tenants]);

  useEffect(() => {
    setIsWaModalOpen(false);
    setIsQrisModalOpen(false);
  }, [receipt?.id]);

  useEffect(() => {
    if (isWaModalOpen || isQrisModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isWaModalOpen, isQrisModalOpen]);

  if (!receipt) return null;

  const terbilangText = numberToTerbilangId(receipt.totalPaid);
  const paymentInfo = resolveReceiptPaymentInfo(receipt, profile);
  const qrisAvailable = hasQrisImage(profile);

  const handlePrintReceipt = () => {
    window.print();
  };

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 print:static print:block print:bg-transparent print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receiptModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isWaModalOpen && !isQrisModalOpen) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:border-2 print:border-[#0c0a08]">
        {/* Top Modal Bar (Hidden on Print) */}
        <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3 print:hidden">
          <span className="ramp-caption text-[#0c0a08]">
            KUITANSI PEMBAYARAN DIGITAL RESMI
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
            aria-label="Tutup modal kuitansi"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Official Receipt Sheet */}
        <article className="relative flex-1 overflow-y-auto p-6 sm:p-7 print:overflow-visible print:p-8">
          {/* Kop Identitas Kos */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-ink bg-alabaster font-display text-lg font-extrabold text-ink">
                <Building2 className="h-5 w-5 text-emerald-forest" />
              </span>
              <div>
                <h2
                  id="receiptModalTitle"
                  className="font-display text-xl font-extrabold tracking-tight text-ink"
                >
                  {profile.kostName}
                </h2>
                <p className="text-xs text-ink-secondary">
                  {profile.kostAddress} • Telp/WA: {profile.kostPhone}
                </p>
                <p className="font-mono text-[10.5px] text-ink-muted">
                  Pengelola: {profile.ownerName} • <strong className="text-emerald-forest">Dikelola dengan KELOLAKOSTT</strong>
                </p>
              </div>
            </div>

            <div className="text-left font-mono sm:text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                NOMOR KUITANSI
              </span>
              <strong className="text-sm font-bold text-ink">{receipt.receiptNumber}</strong>
              <span className="mt-0.5 block text-[11px] text-ink-secondary">
                Tgl Bayar: {receipt.paymentDate}
              </span>
            </div>
          </div>

          {/* Info Penyewa & Kamar */}
          <div className="mt-5 grid grid-cols-1 gap-3 rounded border border-hairline bg-alabaster p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="block font-mono text-[10px] uppercase text-ink-muted">
                Diterima Dari (Penyewa)
              </span>
              <strong className="mt-0.5 block text-sm font-bold text-ink">
                {receipt.tenantName}
              </strong>
              {receipt.tenantPhone && (
                <span className="font-mono text-[11px] text-ink-secondary">
                  WA: {receipt.tenantPhone}
                </span>
              )}
            </div>

            <div>
              <span className="block font-mono text-[10px] uppercase text-ink-muted">
                Unit Kamar &amp; Metode Pembayaran
              </span>
              <strong className="mt-0.5 block font-mono text-sm font-bold text-ink">
                Kamar {receipt.roomNumber} ({receipt.roomType || 'STANDAR'})
              </strong>
              <span className="block font-mono text-[11px] text-ink">
                Metode Bayar: {paymentInfo.methodLabel}
              </span>
              {paymentInfo.bankDetail && (
                <span className="mt-0.5 block font-mono text-[11px] text-ink-secondary tabular-nums">
                  Tujuan: {paymentInfo.bankDetail}
                </span>
              )}
            </div>

            <div className="border-t border-hairline pt-2 sm:col-span-2">
              <span className="font-mono text-[10px] uppercase text-ink-muted">
                Untuk Pembayaran Periode:{' '}
              </span>
              <strong className="font-mono text-xs text-ink">{receipt.billingPeriod}</strong>
            </div>
          </div>

          {/* Tabel Rincian Pembayaran */}
          <div className="mt-5 overflow-hidden rounded border border-hairline">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                  <th className="px-4 py-2.5">Rincian Komponen</th>
                  <th className="px-4 py-2.5 text-right">Nominal (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-ink">
                    Sewa Pokok Kamar ({receipt.roomNumber})
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-ink">
                    {formatRp(receipt.baseRentAmount)}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 text-ink-secondary">
                    Denda Keterlambatan Sewa
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-ink-secondary">
                    {Number(receipt.lateFeePaid) > 0
                      ? formatRp(receipt.lateFeePaid)
                      : 'Rp 0 (Tepat Waktu / Bebas Denda)'}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink bg-emerald-soft font-mono text-sm font-bold text-emerald-forest">
                  <td className="px-4 py-3">TOTAL PEMBAYARAN DITERIMA</td>
                  <td className="px-4 py-3 text-right">{formatRp(receipt.totalPaid)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Terbilang & Stempel Visual LUNAS */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-hairline pt-4">
            <div className="max-w-xs text-xs">
              <span className="block font-mono text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                TERBILANG:
              </span>
              <p className="mt-0.5 italic font-medium text-ink">
                &ldquo;{terbilangText}&rdquo;
              </p>
              {receipt.journalId && (
                <span className="mt-1.5 inline-block font-mono text-[10px] text-ink-muted">
                  Ref Buku Besar: #JRN-{String(receipt.journalId).padStart(4, '0')} (Akun 101 Kas)
                </span>
              )}
            </div>

            {/* Stempel Visual Resmi "LUNAS" */}
            <div
              className="select-none rounded-[6px] border-2 border-[#0c0a08] bg-[#f4f2f0] px-5 py-2 text-center print:bg-white"
              style={{ transform: 'rotate(-5deg)' }}
            >
              <div className="flex items-center justify-center gap-1 text-[18px] tracking-widest text-[#0c0a08]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                LUNAS
              </div>
              <span className="ramp-caption block text-[#6d6c6b]">
                VERIFIED · KELOLAKOSTT
              </span>
            </div>
          </div>
        </article>

        {/* Action Buttons Footer (Hidden on Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-3.5 text-[13px] text-[#0c0a08] hover:bg-[#ffffff]"
          >
            Tutup
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {qrisAvailable && (
              <button
                type="button"
                onClick={() => setIsQrisModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
              >
                <QrCode className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
                <span>QRIS</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsWaModalOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
            >
              <MessageSquareMore className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
              <span>Kirim WA</span>
            </button>

            <button
              type="button"
              onClick={handlePrintReceipt}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak / Simpan PDF
            </button>
          </div>
        </div>
      </div>
    </div>

    {isWaModalOpen && (
      <ReceiptWhatsAppModal
        receipt={receipt}
        tenantPhone={resolvedTenantPhone}
        kostProfile={profile}
        onClose={() => setIsWaModalOpen(false)}
        onNotify={onShowToast}
      />
    )}

    {isQrisModalOpen && (
      <QrisModal
        kostProfile={profile}
        onClose={() => setIsQrisModalOpen(false)}
        onNotify={onShowToast}
      />
    )}
    </>
  );
}
