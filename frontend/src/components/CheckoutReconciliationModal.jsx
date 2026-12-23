import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  LogOut,
  Printer,
  Link2,
  CalendarClock,
} from 'lucide-react';
import {
  addDaysYmd,
  buildCheckoutReconciliationPreview,
  getTodayYmd,
} from '../engine/kostEngine';
import { useKost } from '../context/KostContext';
import { formatRp, formatNumber, formatDateId } from '../utils/formatters';

const QUICK_DEDUCTION_PRESETS = [
  { label: 'Ganti Kunci Hilang', amount: 50000 },
  { label: 'Cuci AC Akhir', amount: 75000 },
  { label: 'Perbaikan Cat Dinding', amount: 150000 },
  { label: 'Biaya Kebersihan Akhir', amount: 50000 },
  { label: 'Kerusakan Kasur / Furnitur', amount: 350000 },
];

export default function CheckoutReconciliationModal({
  room,
  onClose,
  onConfirm,
  onOpenPrintPreview,
}) {
  const { lateFeePolicy } = useKost();
  const tenant = room?.activeTenant;
  const billing = room?.billing;
  const hasOverdueOrDue = Boolean(billing && billing.totalAmountDue > 0);
  const isOverdue = Boolean(billing && billing.daysOverdue > 0);

  const [checkoutDate, setCheckoutDate] = useState(() => getTodayYmd());
  const [refundDeadlineDate, setRefundDeadlineDate] = useState(() =>
    addDaysYmd(getTodayYmd(), 3)
  );
  const [isDeadlineEdited, setIsDeadlineEdited] = useState(false);
  const [evidencePhotoUrl, setEvidencePhotoUrl] = useState('');
  const [deductions, setDeductions] = useState([]);
  const [includeUnpaidRent, setIncludeUnpaidRent] = useState(isOverdue);
  const [unpaidRentAmount, setUnpaidRentAmount] = useState(() =>
    isOverdue ? billing?.totalAmountDue || 0 : 0
  );
  const [notes, setNotes] = useState('');

  const handleCheckoutDateChange = (newDate) => {
    setCheckoutDate(newDate);
    if (!isDeadlineEdited && newDate) {
      setRefundDeadlineDate(addDaysYmd(newDate, 3));
    }
  };

  const effectiveUnpaidSettlement = includeUnpaidRent ? Math.max(0, Number(unpaidRentAmount || 0)) : 0;

  const preview = useMemo(() => {
    if (!room || !tenant) return null;
    return buildCheckoutReconciliationPreview(
      room,
      tenant,
      {
        checkoutDate,
        deductions,
        unpaidRentSettlement: effectiveUnpaidSettlement,
        notes,
      },
      undefined,
      lateFeePolicy
    );
  }, [room, tenant, checkoutDate, deductions, effectiveUnpaidSettlement, notes, lateFeePolicy]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!room || !tenant || !preview) return null;

  const addDeductionRow = (description = '', amount = 0) => {
    setDeductions((prev) => [
      ...prev,
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, description, amount },
    ]);
  };

  const updateDeductionRow = (id, field, value) => {
    setDeductions((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, [field]: field === 'amount' ? Math.max(0, Number(value) || 0) : value }
          : item
      )
    );
  };

  const removeDeductionRow = (id) => {
    setDeductions((prev) => prev.filter((item) => item.id !== id));
  };

  const handleToggleUnpaid = (checked) => {
    setIncludeUnpaidRent(checked);
    if (checked && Number(unpaidRentAmount || 0) === 0 && billing?.totalAmountDue > 0) {
      setUnpaidRentAmount(billing.totalAmountDue);
    }
  };

  const buildCleanDeductions = () =>
    deductions
      .filter((d) => Number(d.amount) > 0)
      .map((d) => ({
        description: d.description.trim() || 'Potongan kerusakan / kebersihan',
        amount: Number(d.amount),
      }));

  const handleSubmit = (e) => {
    e.preventDefault();
    onConfirm(room.id, {
      checkoutDate,
      refundDeadlineDate: refundDeadlineDate || addDaysYmd(checkoutDate, 3),
      evidencePhotoUrl: evidencePhotoUrl.trim(),
      deductions: buildCleanDeductions(),
      unpaidRentSettlement: effectiveUnpaidSettlement,
      notes: notes.trim(),
    });
  };

  const handlePreviewBeritaAcara = () => {
    if (!onOpenPrintPreview) return;
    onOpenPrintPreview({
      isPreview: true,
      handoverNumber: `DRAFT-BA-${room.roomNumber}`,
      checkoutDate,
      refundDeadlineDate: refundDeadlineDate || addDaysYmd(checkoutDate, 3),
      refundStatus: preview.netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil',
      evidencePhotoUrl: evidencePhotoUrl.trim(),
      roomNumber: room.roomNumber,
      roomType: room.type,
      tenantName: tenant.name,
      tenantPhone: tenant.phone,
      checkInDate: tenant.checkInDate,
      depositAmount: preview.depositAmount,
      deductions: preview.deductions,
      totalDeductions: preview.totalDeductions,
      unpaidRentSettlement: preview.unpaidRentSettlement,
      netRefund: preview.netRefund,
      extraCashCollected: preview.extraCashCollected,
      notes: notes.trim(),
      journalId: null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkoutModalTitle"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-hairline bg-alabaster px-5 py-4">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-terracotta">
              <LogOut className="h-3.5 w-3.5" />
              REKONSILIASI CHECKOUT &amp; DEPOSIT (AKUN 201)
            </span>
            <h3 id="checkoutModalTitle" className="mt-0.5 font-display text-lg font-bold text-ink">
              Kamar {room.roomNumber} ({room.type}) — {tenant.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-hairline-strong bg-white p-1.5 text-ink-secondary hover:text-ink"
            aria-label="Tutup modal checkout"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Info Penghuni, Tanggal Masuk, Tanggal Keluar, & Saldo Deposit Awal */}
          <div className="grid gap-3 rounded border border-hairline bg-alabaster p-3.5 sm:grid-cols-4">
            <div>
              <span className="block font-mono text-[10px] uppercase text-ink-muted">Tanggal Masuk</span>
              <strong className="font-mono text-xs text-ink">{formatDateId(tenant.checkInDate)}</strong>
            </div>
            <div>
              <span className="block font-mono text-[10px] uppercase text-ink-muted">Status Bayar</span>
              <strong
                className={`font-mono text-xs ${
                  isOverdue ? 'text-terracotta' : 'text-emerald-forest'
                }`}
              >
                {isOverdue ? `Menunggak ${billing.daysOverdue} Hr` : billing?.paymentStatus || 'Lunas'}
              </strong>
            </div>
            <div>
              <span className="block font-mono text-[10px] uppercase text-ink-muted">
                Deposit Awal (Akun 201)
              </span>
              <strong className="font-mono text-sm font-bold text-emerald-forest tabular-nums">
                {formatRp(preview.depositAmount)}
              </strong>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-ink-muted">
                Tanggal Checkout
              </label>
              <input
                type="date"
                required
                value={checkoutDate}
                onChange={(e) => handleCheckoutDateChange(e.target.value)}
                className="mt-0.5 w-full rounded border border-hairline-strong bg-white px-2 py-1 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              />
            </div>
          </div>

          {/* Tenggat Pengembalian Deposit (+3 hari default) & Link Bukti Foto */}
          <div className="grid gap-3 rounded border border-hairline bg-white p-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink">
                <CalendarClock className="h-3.5 w-3.5 text-terracotta" />
                Tenggat Transfer Deposit (Default +3 Hari)
              </label>
              <input
                type="date"
                required
                value={refundDeadlineDate}
                onChange={(e) => {
                  setIsDeadlineEdited(true);
                  setRefundDeadlineDate(e.target.value);
                }}
                className="w-full rounded border border-hairline-strong px-2.5 py-1.5 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              />
              <span className="mt-1 block text-[10.5px] text-ink-muted">
                Status awal:{' '}
                <strong className="font-mono text-ink">
                  {preview.netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil'}
                </strong>
              </span>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink">
                <Link2 className="h-3.5 w-3.5 text-emerald-forest" />
                Link URL Bukti Foto Kerusakan (Opsional)
              </label>
              <input
                type="url"
                placeholder="https://drive.google.com/... atau tautan foto WA"
                value={evidencePhotoUrl}
                onChange={(e) => setEvidencePhotoUrl(e.target.value)}
                className="w-full rounded border border-hairline-strong px-2.5 py-1.5 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              />
              <span className="mt-1 block text-[10.5px] text-ink-muted">
                Simpan tautan URL cloud (bukan upload biner) agar kuota localStorage tetap ringan.
              </span>
            </div>
          </div>

          {/* Daftar Input Potongan Kerusakan / Kebersihan */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-ink">
                1. Potongan Kerusakan / Kebersihan (Akun 402)
              </span>
              <button
                type="button"
                onClick={() => addDeductionRow('', 0)}
                className="inline-flex items-center gap-1 rounded border border-hairline-strong bg-white px-2.5 py-1 font-mono text-[11px] font-semibold text-ink transition hover:border-ink"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item Potongan
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DEDUCTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => addDeductionRow(preset.label, preset.amount)}
                  className="rounded border border-hairline bg-alabaster px-2 py-1 font-mono text-[10.5px] text-ink-secondary transition hover:border-ink hover:text-ink"
                >
                  + {preset.label} ({formatRp(preset.amount)})
                </button>
              ))}
            </div>

            {deductions.length === 0 ? (
              <div className="rounded border border-dashed border-hairline-strong bg-alabaster/60 px-3.5 py-3 text-xs text-ink-muted">
                Belum ada potongan kerusakan/kebersihan. Klik salah satu preset di atas atau tombol{' '}
                <strong>+ Tambah Item Potongan</strong> bila ada kerusakan saat serah terima kamar.
              </div>
            ) : (
              <div className="space-y-2">
                {deductions.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-[1fr_140px_34px] items-center gap-2"
                  >
                    <input
                      type="text"
                      placeholder="Deskripsi potongan (cth. Ganti kunci hilang)"
                      value={row.description}
                      onChange={(e) => updateDeductionRow(row.id, 'description', e.target.value)}
                      className="rounded border border-hairline-strong px-3 py-1.5 text-xs text-ink focus:border-emerald-forest focus:outline-none"
                    />
                    <div className="flex items-center gap-1 rounded border border-hairline-strong bg-white px-2 py-1.5 font-mono text-xs">
                      <span className="text-ink-muted">Rp</span>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={row.amount}
                        onChange={(e) => updateDeductionRow(row.id, 'amount', e.target.value)}
                        className="w-full bg-transparent text-right font-semibold text-ink tabular-nums focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDeductionRow(row.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded border border-hairline text-ink-muted transition hover:border-terracotta hover:text-terracotta"
                      aria-label="Hapus item potongan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Opsi Otomatis Pelunasan Tunggakan Sewa / Denda */}
          <div
            className={`rounded border p-3.5 ${
              hasOverdueOrDue
                ? 'border-terracotta-border bg-terracotta-soft/45'
                : 'border-hairline bg-alabaster/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={includeUnpaidRent}
                  onChange={(e) => handleToggleUnpaid(e.target.checked)}
                  className="h-4 w-4 accent-emerald-forest"
                />
                <span>
                  2. Masukkan Pelunasan Tunggakan Sewa / Denda ke Rekonsiliasi Deposit
                </span>
              </label>

              {hasOverdueOrDue && (
                <span className="font-mono text-[11px] font-bold text-terracotta tabular-nums">
                  Tagihan Terbuka: {formatRp(billing.totalAmountDue)}
                </span>
              )}
            </div>

            {hasOverdueOrDue && (
              <p className="mt-1 pl-6 font-mono text-[10.5px] text-ink-secondary tabular-nums">
                Rincian terbuka: Pokok {formatRp(billing.principalDue)}
                {billing.accruedLateFee > 0
                  ? ` + Est. Denda (${billing.daysOverdue} hr) ${formatRp(billing.accruedLateFee)}`
                  : ''}
              </p>
            )}

            {includeUnpaidRent && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pl-6 text-xs">
                <span className="text-ink-secondary">Nominal pelunasan tunggakan (Akun 102/402):</span>
                <div className="inline-flex items-center gap-1.5 rounded border border-hairline-strong bg-white px-2.5 py-1 font-mono">
                  <span className="text-ink-muted">Rp</span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={unpaidRentAmount}
                    onChange={(e) => setUnpaidRentAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-28 bg-transparent text-right font-semibold text-ink tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Catatan Kondisi Kamar */}
          <div>
            <label className="mb-1 block font-mono text-[11px] font-bold uppercase tracking-wider text-ink">
              3. Catatan Kondisi Kamar saat Serah Terima
            </label>
            <input
              type="text"
              placeholder="cth. Kunci lengkap, AC berfungsi baik, lecet ringan pada dinding"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
            />
          </div>

          {/* Ringkasan Perhitungan Real-Time */}
          <div className="rounded border border-hairline-strong bg-alabaster p-4 font-mono text-xs tabular-nums">
            <div className="mb-2 text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">
              RINGKASAN REKONSILIASI DEPOSIT REAL-TIME
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Deposit Awal (Akun 201)</span>
                <strong className="text-ink">{formatRp(preview.depositAmount)}</strong>
              </div>
              <div className="flex justify-between text-terracotta">
                <span>Total Potongan Kerusakan &amp; Kebersihan</span>
                <span>({formatRp(preview.totalDeductions)})</span>
              </div>
              <div className="flex justify-between text-terracotta">
                <span>Pelunasan Tunggakan Sewa / Denda</span>
                <span>({formatRp(preview.unpaidRentSettlement)})</span>
              </div>
            </div>

            {preview.extraCashCollected > 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-terracotta-border bg-terracotta-soft px-3.5 py-2.5 text-terracotta">
                <span className="inline-flex items-center gap-1.5 font-sans text-xs font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Penghuni Wajib Tambah Bayar (Kas Masuk 101)
                </span>
                <strong className="text-sm font-bold">
                  {formatRp(preview.extraCashCollected)}
                </strong>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-emerald-border bg-emerald-soft px-3.5 py-2.5 text-emerald-forest">
                <span className="font-sans text-xs font-bold">
                  Sisa Deposit Dikembalikan ke Penghuni (Kas Keluar 101)
                </span>
                <strong className="text-sm font-bold">{formatRp(preview.netRefund)}</strong>
              </div>
            )}
          </div>

          {/* Pratinjau Jurnal Otomatis (Live Compound Journal Preview) */}
          <div className="overflow-hidden rounded border border-hairline">
            <div className="flex items-center justify-between border-b border-hairline bg-alabaster px-3.5 py-2 font-mono text-[10.5px]">
              <span className="inline-flex items-center gap-1.5 font-bold uppercase text-ink">
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-forest" />
                PRATINJAU JURNAL MAJEMUK OTOMATIS (COMPOUND ENTRY)
              </span>
              <span className="font-bold text-emerald-forest">
                {preview.isBalanced ? '✓ BALANCE' : 'UNBALANCED'}
              </span>
            </div>

            {preview.journalLines.length === 0 ? (
              <div className="px-3.5 py-3 font-mono text-[11px] text-ink-muted">
                Tidak ada pergerakan kas/deposit (Deposit Rp 0, Potongan Rp 0). Kamar akan langsung dikosongkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-hairline bg-white font-mono text-[10px] uppercase text-ink-muted">
                      <th className="px-3.5 py-2">Kode &amp; Nama Akun</th>
                      <th className="px-3.5 py-2 text-right">Debit (Rp)</th>
                      <th className="px-3.5 py-2 text-right">Kredit (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline/70">
                    {preview.journalLines.map((line, idx) => (
                      <tr key={`${line.accountCode}_${idx}`}>
                        <td className={`px-3.5 py-2 ${line.credit > 0 ? 'pl-8 text-ink-secondary' : 'font-medium text-ink'}`}>
                          <span className="mr-1.5 rounded-sm bg-alabaster px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink">
                            {line.accountCode}
                          </span>
                          {line.accountName}
                          <span className="block text-[10px] text-ink-muted">{line.note}</span>
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-ink">
                          {line.debit > 0 ? formatNumber(line.debit) : '—'}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-emerald-forest">
                          {line.credit > 0 ? formatNumber(line.credit) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-emerald-border bg-emerald-soft font-mono text-[11.5px] font-bold text-emerald-forest">
                      <td className="px-3.5 py-2">TOTAL JURNAL (∑ DEBIT = ∑ KREDIT)</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(preview.totalDebit)}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(preview.totalCredit)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5">
          <button
            type="button"
            onClick={handlePreviewBeritaAcara}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff]"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Cetak Berita Acara (PDF)
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] hover:bg-[#ffffff]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Konfirmasi Checkout &amp; Posting Jurnal
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
