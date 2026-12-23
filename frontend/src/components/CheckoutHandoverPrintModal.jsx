import React, { useEffect } from 'react';
import {
  X,
  Printer,
  FileCheck2,
  ExternalLink,
  CalendarClock,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { formatRp, formatDateId } from '../utils/formatters';
import { DEFAULT_KOST_PROFILE, numberToTerbilangId } from '../engine/kostEngine';
import { useKost } from '../context/KostContext';

export default function CheckoutHandoverPrintModal({ entry, onClose }) {
  const { kostProfile } = useKost();
  const profile = kostProfile || DEFAULT_KOST_PROFILE;

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!entry) return null;

  const isPreview = Boolean(entry.isPreview);
  const deductions = Array.isArray(entry.deductions) ? entry.deductions : [];
  const totalDeductions = Number(entry.totalDeductions || 0);
  const unpaidRentSettlement = Number(entry.unpaidRentSettlement || 0);
  const depositAmount = Number(entry.depositAmount || 0);
  const netRefund = Number(entry.netRefund || 0);
  const extraCashCollected = Number(entry.extraCashCollected || 0);
  const finalAmountForTerbilang = extraCashCollected > 0 ? extraCashCollected : netRefund;

  const statusTone =
    entry.refundStatus === 'Sudah Ditransfer' || entry.refundStatus === 'Selesai / Nihil'
      ? 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]'
      : 'border-[#0c0a08] bg-[#e4f222] text-[#0c0a08]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0c0a08]/55 p-4 print:static print:block print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="handoverPrintTitle"
    >
      <div className="my-auto w-full max-w-2xl overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] print:max-w-none print:rounded-none print:border-0">
        {/* Action Bar (Hidden on Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
            <span id="handoverPrintTitle" className="ramp-caption text-[#0c0a08]">
              {isPreview
                ? 'PRATINJAU BERITA ACARA CHECKOUT (PDF)'
                : `BERITA ACARA CHECKOUT: ${entry.handoverNumber || 'BA-CHECKOUT'}`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cetak / Simpan PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] hover:text-[#0c0a08]"
              aria-label="Tutup pratinjau berita acara"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Card */}
        <div className="max-h-[82vh] overflow-y-auto p-6 print:max-h-none print:overflow-visible print:p-8">
          <div className="rounded-md border border-ink/80 bg-white p-6 print:border-2 print:border-ink">
            {/* Kop Dokumen */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm bg-ink font-display text-sm font-extrabold text-white">
                    K
                  </span>
                  <span className="font-display text-lg font-extrabold tracking-tight text-ink">
                    {profile.kostName}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10.5px] text-ink-secondary">
                  {profile.kostAddress} • Telp/WA: {profile.kostPhone}
                </p>
                <p className="font-mono text-[10px] text-ink-muted">
                  Dokumen Resmi Serah Terima Kamar &amp; Rekonsiliasi Deposit (Akun 201) •{' '}
                  <strong className="text-emerald-forest">Dikelola dengan KELOLAKOSTT</strong>
                </p>
              </div>

              <div className="text-right font-mono">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                  BERITA ACARA CHECKOUT
                </span>
                <strong className="mt-0.5 block text-sm font-bold text-ink">
                  {entry.handoverNumber || 'DRAFT-BA'}
                </strong>
                <span className="mt-1 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide print:border-ink">
                  <span className={`inline-flex items-center gap-1 ${statusTone.split(' ').pop()}`}>
                    {entry.refundStatus === 'Sudah Ditransfer' || entry.refundStatus === 'Selesai / Nihil' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {entry.refundStatus || (netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil')}
                  </span>
                </span>
              </div>
            </div>

            {/* Identitas Penghuni & Kamar */}
            <div className="mt-4 grid gap-3 rounded border border-hairline bg-alabaster/70 p-3.5 text-xs sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Nama Penghuni:</span>
                  <strong className="text-ink">{entry.tenantName}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">No. WhatsApp:</span>
                  <span className="font-mono text-ink">{entry.tenantPhone || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Unit / Tipe Kamar:</span>
                  <strong className="font-mono text-ink">
                    {entry.roomNumber} ({entry.roomType || 'Standard'})
                  </strong>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Tanggal Masuk:</span>
                  <span className="font-mono text-ink">{formatDateId(entry.checkInDate)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Tanggal Keluar (Checkout):</span>
                  <strong className="font-mono text-ink">{formatDateId(entry.checkoutDate)}</strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink-muted">Tenggat Transfer Deposit:</span>
                  <strong className="font-mono text-terracotta">
                    {entry.refundDeadlineDate ? formatDateId(entry.refundDeadlineDate) : '—'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Tabel Rincian Deposit & Potongan */}
            <div className="mt-5">
              <h4 className="mb-2 font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">
                RINCIAN REKONSILIASI DEPOSIT JAMINAN (AKUN 201)
              </h4>
              <table className="w-full border-collapse border border-hairline text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-hairline bg-alabaster font-mono text-[10px] uppercase text-ink-muted">
                    <th className="px-3 py-2 text-left">Keterangan Item</th>
                    <th className="px-3 py-2 text-left">Kategori Akun</th>
                    <th className="px-3 py-2 text-right">Nominal (Rp)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  <tr className="bg-white font-semibold text-ink">
                    <td className="px-3 py-2">Saldo Uang Deposit Awal (Titipan Penghuni)</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-ink-secondary">201 Utang Deposit</td>
                    <td className="px-3 py-2 text-right font-mono">{formatRp(depositAmount)}</td>
                  </tr>

                  {deductions.length === 0 ? (
                    <tr>
                      <td className="px-3 py-2 text-ink-muted" colSpan={2}>
                        Potongan kerusakan / kebersihan kamar (Nihil)
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-ink-muted">Rp 0</td>
                    </tr>
                  ) : (
                    deductions.map((item, idx) => (
                      <tr key={`${item.description}_${idx}`} className="text-terracotta">
                        <td className="px-3 py-2">Potongan: {item.description}</td>
                        <td className="px-3 py-2 font-mono text-[11px]">402 Ganti Rugi / Denda</td>
                        <td className="px-3 py-2 text-right font-mono">
                          ({formatRp(item.amount)})
                        </td>
                      </tr>
                    ))
                  )}

                  {unpaidRentSettlement > 0 && (
                    <tr className="text-terracotta">
                      <td className="px-3 py-2">Pelunasan Tunggakan Sewa / Denda Keterlambatan</td>
                      <td className="px-3 py-2 font-mono text-[11px]">102 Piutang / 402 Denda</td>
                      <td className="px-3 py-2 text-right font-mono">
                        ({formatRp(unpaidRentSettlement)})
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-ink bg-alabaster font-mono text-xs font-bold">
                    <td className="px-3 py-2.5 text-ink" colSpan={2}>
                      {extraCashCollected > 0
                        ? 'KEKURANGAN WAJIB TAMBAH BAYAR OLEH PENGHUNI (KAS MASUK 101)'
                        : 'SISA DEPOSIT YANG DIKEMBALIKAN KE PENGHUNI (KAS KELUAR 101)'}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right text-sm ${
                        extraCashCollected > 0 ? 'text-terracotta' : 'text-emerald-forest'
                      }`}
                    >
                      {formatRp(extraCashCollected > 0 ? extraCashCollected : netRefund)}
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="mt-2 rounded border border-hairline bg-alabaster/60 px-3 py-2 text-[11px] text-ink-secondary">
                <span className="font-mono text-[10px] uppercase text-ink-muted">Terbilang: </span>
                <em className="font-semibold text-ink">
                  {numberToTerbilangId(finalAmountForTerbilang)}
                </em>
              </div>
            </div>

            {/* Bukti Foto Kerusakan (Link URL) & Catatan Kondisi Kamar */}
            <div className="mt-4 space-y-2.5 rounded border border-hairline p-3.5 text-xs">
              <div>
                <span className="block font-mono text-[10px] font-bold uppercase text-ink-muted">
                  CATATAN KONDISI KAMAR SAAT SERAH TERIMA:
                </span>
                <p className="mt-0.5 text-ink">
                  {entry.notes || 'Serah terima kamar dilakukan dalam kondisi diperiksa bersama.'}
                </p>
              </div>

              {entry.evidencePhotoUrl && (
                <div className="border-t border-hairline pt-2">
                  <span className="block font-mono text-[10px] font-bold uppercase text-ink-muted">
                    TAUTAN BUKTI FOTO KONDISI / KERUSAKAN:
                  </span>
                  <a
                    href={entry.evidencePhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 break-all font-mono text-[11px] font-semibold text-emerald-forest underline print:text-ink print:no-underline"
                  >
                    {entry.evidencePhotoUrl}
                    <ExternalLink className="h-3 w-3 shrink-0 print:hidden" />
                  </a>
                </div>
              )}

              {netRefund > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-2 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                    <CalendarClock className="h-3.5 w-3.5 text-terracotta" />
                    Batas Waktu Transfer Deposit:{' '}
                    <strong className="text-ink">{formatDateId(entry.refundDeadlineDate)}</strong>
                  </span>
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${statusTone}`}>
                    Status: {entry.refundStatus || 'Menunggu Transfer'}
                  </span>
                </div>
              )}
            </div>

            {/* Kolom Tanda Tangan Resmi */}
            <div className="mt-8 grid grid-cols-2 gap-8 pt-2 text-center text-xs">
              <div>
                <p className="font-mono text-[10.5px] uppercase text-ink-muted">
                  Pihak Pertama — Pengelola / Pemilik Kos
                </p>
                <div className="mx-auto mt-14 w-48 border-b border-ink" />
                <p className="mt-1.5 font-semibold text-ink">
                  {profile.ownerName} ({profile.kostName})
                </p>
                <p className="font-mono text-[10px] text-ink-muted">
                  Tanggal: {formatDateId(entry.checkoutDate)}
                </p>
              </div>

              <div>
                <p className="font-mono text-[10.5px] uppercase text-ink-muted">
                  Pihak Kedua — Penghuni Kamar {entry.roomNumber}
                </p>
                <div className="mx-auto mt-14 w-48 border-b border-ink" />
                <p className="mt-1.5 font-semibold text-ink">{entry.tenantName}</p>
                <p className="font-mono text-[10px] text-ink-muted">
                  Telah menyetujui rincian rekonsiliasi
                </p>
              </div>
            </div>

            <p className="mt-6 border-t border-hairline pt-2.5 text-center font-mono text-[9.5px] text-ink-muted">
              Dikelola dengan KELOLAKOSTT • Total Potongan:{' '}
              {formatRp(totalDeductions + unpaidRentSettlement)} • Ref Jurnal:{' '}
              {entry.journalId ? `#JRN-${String(entry.journalId).padStart(4, '0')}` : 'Pratinjau'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
