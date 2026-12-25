import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Landmark,
  QrCode,
  Settings2,
  X,
} from 'lucide-react';
import { DEFAULT_KOST_PROFILE, normalizeKostProfile } from '../engine/kostEngine';
import {
  buildQrisDownloadFilename,
  downloadDataUrlImage,
  hasBankPaymentInfo,
  hasQrisImage,
} from '../utils/paymentUtils';
import { copyTextToClipboard } from '../utils/whatsapp';

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
}

export default function QrisModal({
  kostProfile,
  onClose,
  onNotify,
  onOpenProfileSettings,
}) {
  const profile = normalizeKostProfile(kostProfile || DEFAULT_KOST_PROFILE);
  const hasQris = hasQrisImage(profile);
  const hasBank = hasBankPaymentInfo(profile);
  const hasAccountNumber = Boolean(profile.bankAccountNumber);

  const [isCopyingAccount, setIsCopyingAccount] = useState(false);
  const [accountCopied, setAccountCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const dialogRef = useRef(null);
  const copyTimerRef = useRef(null);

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

  const handleCopyAccountNumber = async () => {
    if (!hasAccountNumber || isCopyingAccount) return;
    setIsCopyingAccount(true);
    try {
      await copyTextToClipboard(profile.bankAccountNumber);
      setAccountCopied(true);
      const notice = `Nomor rekening ${profile.bankAccountNumber} berhasil disalin.`;
      setStatusMessage(notice);
      if (onNotify) {
        onNotify('success', notice);
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setAccountCopied(false);
      }, 2500);
    } catch {
      const errorMsg = 'Gagal menyalin nomor rekening. Salin nomor secara manual dari layar.';
      setStatusMessage(errorMsg);
      if (onNotify) {
        onNotify('error', errorMsg);
      }
    } finally {
      setIsCopyingAccount(false);
    }
  };

  const handleDownloadQris = () => {
    if (!hasQris) return;
    try {
      const filename = buildQrisDownloadFilename(profile.kostName, profile.qrisImage);
      downloadDataUrlImage(profile.qrisImage, filename);
      const notice = `Gambar QRIS (${filename}) mulai diunduh.`;
      setStatusMessage(notice);
      if (onNotify) {
        onNotify('success', notice);
      }
    } catch (err) {
      const errorMsg = err?.message || 'Gagal mengunduh gambar QRIS.';
      setStatusMessage(errorMsg);
      if (onNotify) {
        onNotify('error', errorMsg);
      }
    }
  };

  const handleOpenSettings = () => {
    onClose();
    if (onOpenProfileSettings) {
      onOpenProfileSettings();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0c0a08]/55 p-3 sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qrisModalTitle"
      aria-describedby="qrisModalSubtitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="min-w-0 text-left">
            <span className="ramp-caption block text-[#6d6c6b]">
              QRIS &amp; METODE PEMBAYARAN
            </span>
            <h3
              id="qrisModalTitle"
              className="mt-0.5 truncate text-[20px] leading-[1.3] text-[#0c0a08]"
            >
              {profile.kostName}
            </h3>
            <p
              id="qrisModalSubtitle"
              className="mt-0.5 truncate text-[12px] text-[#6d6c6b]"
            >
              {profile.ownerName} · {profile.kostPhone}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pop-up QRIS"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {!hasQris && !hasBank ? (
            <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-5 text-left">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] text-[#0c0a08]">
                <QrCode strokeWidth={1.75} className="h-5 w-5" aria-hidden="true" />
              </div>
              <h4 className="mt-3 text-[16px] leading-[1.35] text-[#0c0a08]">
                Metode pembayaran belum diatur
              </h4>
              <p className="mt-1.5 text-[13px] leading-[1.5] text-[#6d6c6b]">
                Tambahkan nomor rekening bank atau unggah gambar QRIS pada menu Atur Profil Kos agar
                siap dipindai penghuni dan masuk otomatis ke Pengingat WA serta Kuitansi.
              </p>
              {onOpenProfileSettings && (
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616]"
                >
                  <Settings2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                  <span>Atur Metode Pembayaran</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {hasQris ? (
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-4 text-center">
                  <div className="mx-auto flex items-center justify-center rounded-[10px] bg-[#ffffff] p-2">
                    <img
                      src={profile.qrisImage}
                      alt={`Kode QRIS pembayaran ${profile.kostName}`}
                      width={340}
                      height={340}
                      className="max-h-[48dvh] w-full max-w-[340px] object-contain"
                    />
                  </div>
                  <p className="mt-3 text-[12px] leading-[1.45] text-[#6d6c6b]">
                    Arahkan kamera aplikasi mobile banking atau e-wallet ke kode QRIS di atas untuk
                    membayar sewa.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-left">
                    <p className="text-[13px] text-[#0c0a08]">Gambar QRIS belum diunggah</p>
                    <p className="mt-0.5 text-[12px] text-[#6d6c6b]">
                      Penghuni dapat menggunakan rekening transfer bank di bawah ini.
                    </p>
                  </div>
                  {onOpenProfileSettings && (
                    <button
                      type="button"
                      onClick={handleOpenSettings}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                    >
                      <Settings2 strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unggah QRIS</span>
                    </button>
                  )}
                </div>
              )}

              {hasBank && (
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 text-left">
                  <div className="flex items-center gap-2">
                    <Landmark strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                    <span className="ramp-caption text-[#6d6c6b]">TRANSFER REKENING BANK</span>
                  </div>

                  <div className="mt-2 space-y-1">
                    {profile.bankName && (
                      <p className="text-[13px] text-[#6d6c6b]">{profile.bankName}</p>
                    )}
                    {profile.bankAccountNumber && (
                      <p className="break-all text-[18px] leading-[1.3] text-[#0c0a08] tabular-nums">
                        {profile.bankAccountNumber}
                      </p>
                    )}
                    {profile.bankAccountHolder && (
                      <p className="text-[13px] text-[#6d6c6b]">
                        a.n. <span className="text-[#0c0a08]">{profile.bankAccountHolder}</span>
                      </p>
                    )}
                  </div>

                  {hasAccountNumber && (
                    <button
                      type="button"
                      onClick={handleCopyAccountNumber}
                      disabled={isCopyingAccount}
                      className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] disabled:opacity-45"
                    >
                      {accountCopied ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>No. Rekening Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          <span>Salin No. Rekening</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              {profile.defaultPaymentNote && (
                <p className="rounded-[10px] border border-[#e5e7eb] bg-[#ffffff] px-3.5 py-2.5 text-[12px] leading-[1.5] text-[#6d6c6b]">
                  <span className="text-[#0c0a08]">Catatan:</span> {profile.defaultPaymentNote}
                </p>
              )}
            </>
          )}

          {statusMessage && (
            <div aria-live="polite" className="text-[12px] text-[#6d6c6b]">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] sm:w-auto"
          >
            Tutup
          </button>

          {hasQris && (
            <button
              type="button"
              onClick={handleDownloadQris}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616] sm:w-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Gambar QRIS</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
