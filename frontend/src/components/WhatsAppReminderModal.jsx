import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Copy, QrCode, RotateCcw, X } from 'lucide-react';
import {
  buildWhatsAppReminderMessage,
  getRecommendedWaLevel,
} from '../engine/kostEngine';
import { hasQrisImage } from '../utils/paymentUtils';
import {
  buildWhatsAppDirectUrl,
  copyTextToClipboard,
  validateWhatsAppNumber,
} from '../utils/whatsapp';
import QrisModal from './QrisModal';

export const WA_REMINDER_LEVELS = [
  {
    level: 1,
    label: 'Level 1 Ramah',
    hint: 'H-3 s/d masa tenggang',
  },
  {
    level: 2,
    label: 'Level 2 Teguran',
    hint: 'Lewat masa tenggang',
  },
  {
    level: 3,
    label: 'Level 3 Peringatan Terakhir',
    hint: 'Tunggakan berat',
  },
];

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  );
}

export default function WhatsAppReminderModal({
  room,
  initialLevel,
  lateFeePolicy,
  kostProfile,
  onClose,
  onNotify,
}) {
  const recommendedLevel = useMemo(
    () => getRecommendedWaLevel(room?.billing),
    [room?.billing]
  );

  const resolvedInitialLevel =
    initialLevel === 1 || initialLevel === 2 || initialLevel === 3
      ? initialLevel
      : recommendedLevel;

  const [selectedLevel, setSelectedLevel] = useState(resolvedInitialLevel);
  const [messageText, setMessageText] = useState(() =>
    buildWhatsAppReminderMessage(room, resolvedInitialLevel, lateFeePolicy, kostProfile)
  );
  const [isEdited, setIsEdited] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  const [copiedRecently, setCopiedRecently] = useState(false);
  const [actionNotice, setActionNotice] = useState('');
  const [isQrisModalOpen, setIsQrisModalOpen] = useState(false);

  const dialogRef = useRef(null);
  const copyTimerRef = useRef(null);
  const qrisAvailable = hasQrisImage(kostProfile);

  useEffect(() => {
    setSelectedLevel(resolvedInitialLevel);
    setMessageText(
      buildWhatsAppReminderMessage(room, resolvedInitialLevel, lateFeePolicy, kostProfile)
    );
    setIsEdited(false);
    setCopiedRecently(false);
    setActionNotice('');
  }, [room, resolvedInitialLevel, lateFeePolicy, kostProfile]);

  useEffect(() => {
    if (isQrisModalOpen) return undefined;

    const previouslyFocused = document.activeElement;
    const focusables = getFocusableElements(dialogRef.current);
    if (focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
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

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus();
      }
    };
  }, [onClose, isQrisModalOpen]);

  if (!room || !room.activeTenant) return null;

  const tenant = room.activeTenant;
  const billing = room.billing;
  const phoneStatus = validateWhatsAppNumber(tenant.phone);
  const trimmedMessage = messageText.trim();
  const hasMessage = trimmedMessage.length > 0;
  const canOpenWhatsApp = phoneStatus.isValid && hasMessage;
  const currentLevelMeta = WA_REMINDER_LEVELS.find((item) => item.level === selectedLevel);

  const handleSelectLevel = (nextLevel) => {
    setSelectedLevel(nextLevel);
    const nextMessage = buildWhatsAppReminderMessage(
      room,
      nextLevel,
      lateFeePolicy,
      kostProfile
    );
    setMessageText(nextMessage);
    setIsEdited(false);
    setCopiedRecently(false);
    setActionNotice('');
  };

  const handleResetTemplate = () => {
    const regenerated = buildWhatsAppReminderMessage(
      room,
      selectedLevel,
      lateFeePolicy,
      kostProfile
    );
    setMessageText(regenerated);
    setIsEdited(false);
    setActionNotice('Teks dikembalikan ke template asli.');
  };

  const handleOpenWhatsApp = () => {
    if (!canOpenWhatsApp) return;
    const url = buildWhatsAppDirectUrl(tenant.phone, trimmedMessage);
    if (!url) return;
    window.open(url, '_blank', 'noopener,noreferrer');
    const feedback = `WhatsApp dibuka untuk ${tenant.name} (${phoneStatus.normalized}).`;
    setActionNotice(feedback);
    if (onNotify) {
      onNotify(
        'success',
        `Tab WhatsApp dibuka untuk Kamar ${room.roomNumber} (${currentLevelMeta?.label || `Level ${selectedLevel}`}).`
      );
    }
  };

  const handleCopyMessage = async () => {
    if (!hasMessage || isCopying) return;
    setIsCopying(true);
    try {
      await copyTextToClipboard(trimmedMessage);
      setCopiedRecently(true);
      setActionNotice('Pesan berhasil disalin ke clipboard.');
      if (onNotify) {
        onNotify(
          'success',
          `Pesan ${currentLevelMeta?.label || `Level ${selectedLevel}`} untuk Kamar ${room.roomNumber} berhasil disalin.`
        );
      }
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedRecently(false);
      }, 2500);
    } catch {
      const errorMsg = 'Gagal menyalin pesan ke clipboard browser. Pilih teks di kotak pratinjau lalu salin manual.';
      setActionNotice(errorMsg);
      if (onNotify) {
        onNotify('error', errorMsg);
      }
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/55 p-3 sm:p-4 print:hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="waReminderModalTitle"
        aria-describedby="waReminderModalDesc"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isQrisModalOpen) onClose();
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
              PENGINGAT WHATSAPP 3 TINGKAT
            </span>
            <h3
              id="waReminderModalTitle"
              className="mt-0.5 truncate text-[18px] leading-[1.3] text-[#0c0a08]"
            >
              Kamar {room.roomNumber}: {tenant.name}
            </h3>
            <p
              id="waReminderModalDesc"
              className="mt-0.5 text-[12px] text-[#6d6c6b] tabular-nums"
            >
              Jatuh tempo {billing?.dueDate || '-'}
              {billing?.daysOverdue > 0 ? ` · Telat ${billing.daysOverdue} hari` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau pengingat WhatsApp"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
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
                    Tombol WhatsApp dinonaktifkan sementara. Anda tetap bisa memakai tombol Salin Pesan di bawah sebagai cadangan.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Pilihan Tingkat Pesan */}
          <fieldset>
            <legend className="ramp-caption mb-1.5 block text-[#6d6c6b]">
              PILIH TINGKAT PESAN
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {WA_REMINDER_LEVELS.map((item) => {
                const isActive = selectedLevel === item.level;
                const isRecommended = recommendedLevel === item.level;

                return (
                  <button
                    key={item.level}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleSelectLevel(item.level)}
                    className={`flex min-h-[44px] flex-col items-start justify-between rounded-[10px] border px-3 py-2 text-left transition-colors ${
                      isActive
                        ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                        : 'border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] hover:border-[#0c0a08] hover:bg-[#f4f2f0]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span className="text-[12px] leading-[1.3]">{item.label}</span>
                      {isRecommended && (
                        <span
                          className={`shrink-0 rounded-[4px] px-1.5 py-0.5 text-[10px] leading-none ${
                            isActive
                              ? 'bg-[#e4f222] text-[#0c0a08]'
                              : 'bg-[#f4f2f0] text-[#0c0a08]'
                          }`}
                        >
                          Saran
                        </span>
                      )}
                    </div>
                    <span
                      className={`mt-1 text-[11px] leading-[1.3] ${
                        isActive ? 'text-[#d4d3d1]' : 'text-[#6d6c6b]'
                      }`}
                    >
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Kotak Pratinjau Pesan */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="waReminderMessageInput"
                className="text-[12px] text-[#0c0a08]"
              >
                Pratinjau Pesan (bisa diedit sebelum dikirim)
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
              id="waReminderMessageInput"
              rows={8}
              value={messageText}
              onChange={(e) => {
                setMessageText(e.target.value);
                setIsEdited(true);
                setCopiedRecently(false);
              }}
              placeholder="Tulis pesan pengingat tagihan untuk penghuni..."
              className="w-full resize-y rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3 py-2.5 text-[13px] leading-[1.55] text-[#0c0a08] transition-colors focus:border-[#0c0a08]"
            />

            {!hasMessage && (
              <p
                role="alert"
                className="mt-1.5 text-[12px] text-[#991b1b]"
              >
                Isi pesan tidak boleh kosong. Ketik pesan atau pilih ulang salah satu tingkat pesan di atas.
              </p>
            )}
          </div>

          {/* Live Status Feedback */}
          <div aria-live="polite" className="min-h-[18px] text-[12px] text-[#6d6c6b]">
            {actionNotice}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex flex-col-reverse gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-4 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:px-5 ${
            qrisAvailable ? 'sm:justify-between' : 'sm:justify-end'
          }`}
        >
          {qrisAvailable && (
            <button
              type="button"
              onClick={() => setIsQrisModalOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] sm:w-auto"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Lihat / Unduh QRIS</span>
            </button>
          )}

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleCopyMessage}
              disabled={!hasMessage || isCopying}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] disabled:opacity-45 sm:w-auto"
            >
              {copiedRecently ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Pesan Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Salin Pesan</span>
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
                  ? 'Isi pesan terlebih dahulu'
                  : `Buka WhatsApp untuk +${phoneStatus.normalized}`
              }
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616] disabled:opacity-45 sm:w-auto"
            >
              <span>Buka &amp; Kirim di WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>

      {isQrisModalOpen && (
        <QrisModal
          kostProfile={kostProfile}
          onClose={() => setIsQrisModalOpen(false)}
          onNotify={onNotify}
        />
      )}
    </>
  );
}
