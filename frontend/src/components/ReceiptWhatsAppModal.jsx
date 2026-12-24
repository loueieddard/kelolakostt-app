import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, RotateCcw, X } from 'lucide-react';
import {
  buildReceiptWhatsAppSummary,
  DEFAULT_KOST_PROFILE,
} from '../engine/kostEngine';
import {
  buildWhatsAppDirectUrl,
  copyTextToClipboard,
  validateWhatsAppNumber,
} from '../utils/whatsapp';

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
}

export default function ReceiptWhatsAppModal({
  receipt,
  tenantPhone,
  kostProfile,
  onClose,
  onNotify,
}) {
  const profile = kostProfile || DEFAULT_KOST_PROFILE;
  const resolvedPhone = tenantPhone || receipt?.tenantPhone || '';

  const [messageText, setMessageText] = useState(() =>
    buildReceiptWhatsAppSummary(receipt, profile)
  );
  const [isEdited, setIsEdited] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const dialogRef = useRef(null);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    setMessageText(buildReceiptWhatsAppSummary(receipt, profile));
    setIsEdited(false);
    setCopiedRecently(false);
    setActionNotice('');
  }, [receipt, profile]);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const focusables = getFocusableElements(dialogRef.current);
    if (focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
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

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [onClose]);

  if (!receipt) return null;

  const phoneStatus = validateWhatsAppNumber(resolvedPhone);
  const trimmedMessage = messageText.trim();
  const hasMessage = trimmedMessage.length > 0;
  const canOpenWhatsApp = phoneStatus.isValid && hasMessage;

  const handleResetTemplate = () => {
    setMessageText(buildReceiptWhatsAppSummary(receipt, profile));
    setIsEdited(false);
    setActionNotice('Ringkasan dikembalikan ke format kuitansi asli.');
  };

  const handleOpenWhatsApp = () => {
    if (!canOpenWhatsApp) return;
    const url = buildWhatsAppDirectUrl(resolvedPhone, trimmedMessage);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    setActionNotice(
      `WhatsApp dibuka untuk ${receipt.tenantName} (+${phoneStatus.normalized}).`
    );
    if (onNotify) {
      onNotify(
        'success',
        `Tab WhatsApp dibuka untuk mengirim kuitansi ${receipt.receiptNumber}.`
      );
    }
  };

  const handleCopySummary = async () => {
    if (!hasMessage || isCopying) return;
    setIsCopying(true);
    try {
      await copyTextToClipboard(trimmedMessage);
      setCopiedRecently(true);
      setActionNotice('Ringkasan kuitansi berhasil disalin ke clipboard.');
      if (onNotify) {
        onNotify(
          'success',
          `Ringkasan kuitansi ${receipt.receiptNumber} berhasil disalin untuk WhatsApp.`
        );
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedRecently(false);
      }, 2500);
    } catch {
      const errorMsg =
        'Gagal menyalin ringkasan kuitansi. Pilih teks pada kotak pratinjau lalu salin manual.';
      setActionNotice(errorMsg);
      if (onNotify) {
        onNotify('error', errorMsg);
      }
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0c0a08]/55 p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receiptWaModalTitle"
      aria-describedby="receiptWaModalDesc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 text-left">
            <span className="ramp-caption block text-[#6d6c6b]">
              KIRIM KUITANSI DIGITAL KE WHATSAPP
            </span>
            <h3
              id="receiptWaModalTitle"
              className="mt-0.5 truncate text-[18px] leading-[1.3] text-[#0c0a08]"
            >
              {receipt.receiptNumber}
            </h3>
            <p
              id="receiptWaModalDesc"
              className="mt-0.5 text-[12px] text-[#6d6c6b] tabular-nums"
            >
              {receipt.tenantName} · Kamar {receipt.roomNumber} · Status LUNAS
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau kirim kuitansi WhatsApp"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Nomor Tujuan */}
          <div>
            <span className="ramp-caption block text-[#6d6c6b]">
              NOMOR TUJUAN (FORMAT WA.ME)
            </span>
            {phoneStatus.isValid ? (
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 rounded-[10px] bg-[#f4f2f0] px-3.5 py-2.5">
                <div className="min-w-0">
                  <span className="text-[14px] text-[#0c0a08] tabular-nums">
                    +{phoneStatus.normalized}
                  </span>
                  {phoneStatus.raw && phoneStatus.raw !== phoneStatus.normalized && (
                    <span className="ml-2 text-[12px] text-[#6d6c6b] tabular-nums">
                      (asal: {phoneStatus.raw})
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[#6d6c6b] tabular-nums">
                  wa.me/{phoneStatus.normalized}
                </span>
              </div>
            ) : (
              <div
                role="alert"
                className="mt-1 flex items-start gap-2.5 rounded-[10px] border border-[#991b1b] bg-[#fef2f2] px-3.5 py-3 text-[12px] leading-[1.45] text-[#991b1b]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p>{phoneStatus.reason}</p>
                  <p className="mt-1">
                    Lengkapi nomor penghuni terlebih dahulu atau gunakan tombol Salin Ringkasan di bawah sebagai cadangan.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Kotak Pratinjau Ringkasan Kuitansi */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="receiptWaMessageInput"
                className="text-[12px] text-[#0c0a08]"
              >
                Pratinjau Ringkasan Kuitansi (bisa diedit)
              </label>
              <div className="flex items-center gap-2.5">
                {isEdited && (
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-[6px] px-2 text-[11px] text-[#0c0a08] underline underline-offset-2 hover:bg-[#f4f2f0]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reset template
                  </button>
                )}
                <span className="text-[11px] text-[#6d6c6b] tabular-nums">
                  {messageText.length} karakter
                </span>
              </div>
            </div>

            <textarea
              id="receiptWaMessageInput"
              rows={10}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                setIsEdited(true);
                setCopiedRecently(false);
              }}
              placeholder="Tulis ringkasan kuitansi untuk dikirim ke penghuni..."
              className="w-full resize-y rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3 py-2.5 text-[13px] leading-[1.55] text-[#0c0a08] transition-colors focus:border-[#0c0a08]"
            />

            {!hasMessage && (
              <p role="alert" className="mt-1.5 text-[12px] text-[#991b1b]">
                Isi ringkasan kuitansi tidak boleh kosong. Ketik pesan atau klik Reset template.
              </p>
            )}
          </div>

          {/* Live Feedback */}
          <div aria-live="polite" className="min-h-[18px] text-[12px] text-[#6d6c6b]">
            {actionNotice}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={!hasMessage || isCopying}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] disabled:opacity-45 sm:w-auto"
          >
            {copiedRecently ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Ringkasan Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Salin Ringkasan</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleOpenWhatsApp}
            disabled={!canOpenWhatsApp}
            title={
              !phoneStatus.isValid
                ? phoneStatus.reason
                : !hasMessage
                ? 'Isi ringkasan kuitansi terlebih dahulu'
                : `Buka WhatsApp untuk +${phoneStatus.normalized}`
            }
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616] disabled:opacity-45 sm:w-auto"
          >
            <span>Buka &amp; Kirim di WhatsApp →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
