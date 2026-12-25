import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Lock, X } from 'lucide-react';
import { formatRp } from '../utils/formatters';

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
}

export default function MonthlyClosingConfirmModal({
  periodLabel,
  lastClosingDateLabel,
  hasClosedCurrentMonth,
  amortizableTenantCount,
  amortizableRoomNumbers,
  estimatedAmortization,
  depreciationAmount,
  isProcessing,
  onCancel,
  onConfirm,
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const dialogRef = useRef(null);
  const submittedRef = useRef(false);

  const busy = isSubmitting || isProcessing;
  const hasNoJournalImpact = estimatedAmortization === 0 && depreciationAmount === 0;

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const focusables = getFocusableElements(dialogRef.current);
    if (focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        onCancel();
        return;
      }

      if (e.key === 'Tab') {
        const currentFocusables = getFocusableElements(dialogRef.current);
        if (currentFocusables.length === 0) return;
        const first = currentFocusables[0];
        const last = currentFocusables[currentFocusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [onCancel, busy]);

  const handleConfirmClick = () => {
    if (submittedRef.current || busy) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    try {
      onConfirm();
    } finally {
      submittedRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/55 p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthlyClosingModalTitle"
      aria-describedby="monthlyClosingModalDesc"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4">
          <div className="min-w-0 text-left">
            <span className="ramp-caption block text-[#6d6c6b]">
              KONFIRMASI TUTUP BUKU BULANAN
            </span>
            <h3
              id="monthlyClosingModalTitle"
              className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]"
            >
              Periode {periodLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Tutup konfirmasi tutup buku"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-left text-[13px]">
          <p id="monthlyClosingModalDesc" className="leading-[1.5] text-[#6d6c6b]">
            Periksa ringkasan ayat jurnal di bawah ini sebelum mencatat amortisasi sewa dan beban
            penyusutan bulan berjalan.
          </p>

          {hasClosedCurrentMonth && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-[12px] border border-[#0c0a08] bg-[#1a1919] p-4 text-[#ffffff]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#e4f222]"
                aria-hidden="true"
              />
              <div>
                <p className="text-[13px] text-[#e4f222]">
                  Bulan {periodLabel} sudah pernah ditutup
                </p>
                <p className="mt-1 text-[12px] leading-[1.5] text-[#ffffff]/85">
                  Tutup buku terakhir dicatat pada {lastClosingDateLabel}. Menjalankan lagi akan
                  menambah jurnal amortisasi dan penyusutan baru di bulan yang sama.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 tabular-nums">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[#6d6c6b]">Periode bulan</span>
              <span className="shrink-0 whitespace-nowrap text-right text-[#0c0a08]">
                {periodLabel}
              </span>
            </div>

            <div className="border-t border-[#e5e7eb] pt-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[#6d6c6b]">Penghuni sewa dibayar di muka</span>
                <span className="shrink-0 whitespace-nowrap text-right text-[#0c0a08]">
                  {amortizableTenantCount} penghuni
                </span>
              </div>
              {amortizableRoomNumbers.length > 0 && (
                <p className="mt-1 text-[11px] text-[#6d6c6b]">
                  Unit kamar: {amortizableRoomNumbers.join(', ')}
                </p>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-3 border-t border-[#e5e7eb] pt-2.5">
              <span className="text-[#6d6c6b]">Estimasi amortisasi (202 → 401)</span>
              <span className="shrink-0 whitespace-nowrap text-right text-[#0c0a08]">
                {formatRp(estimatedAmortization)}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3 border-t border-[#e5e7eb] pt-2.5">
              <span className="text-[#6d6c6b]">Penyusutan aset (504 → 104)</span>
              <span className="shrink-0 whitespace-nowrap text-right text-[#0c0a08]">
                {formatRp(depreciationAmount)}
              </span>
            </div>
          </div>

          {hasNoJournalImpact && (
            <p className="rounded-[10px] border border-[#e5e7eb] bg-[#ffffff] px-3.5 py-2.5 text-[12px] leading-[1.5] text-[#6d6c6b]">
              Belum ada sisa sewa dibayar di muka untuk diamortisasi dan nominal penyusutan Rp 0,
              sehingga tidak ada ayat jurnal baru yang akan dicatat.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] disabled:opacity-50 sm:w-auto"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616] disabled:opacity-55 sm:w-auto"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Lock strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
            )}
            <span>{busy ? 'Memproses...' : 'Ya, Jalankan Tutup Buku'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
