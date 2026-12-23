import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Pencil,
  ShieldAlert,
  Lock,
  CheckCircle2,
  History,
} from 'lucide-react';
import {
  ROOM_TYPE_PRESETS,
  STANDARD_ROOM_FACILITIES,
} from '../engine/kostEngine';
import { formatRp } from '../utils/formatters';

export default function RoomEditorModal({
  room,
  priceHistory = [],
  onClose,
  onSave,
}) {
  const isOccupied = room?.status === 'OCCUPIED' && Boolean(room?.activeTenant);
  const activeTenant = room?.activeTenant || null;
  const isPrepaidMultiMonth = Boolean(
    isOccupied && Number(activeTenant?.prepaidMonthsRemaining || 0) > 0
  );

  const [roomNumber, setRoomNumber] = useState(room?.roomNumber || '');
  const [typeName, setTypeName] = useState(room?.type || 'Standard');
  const [facilities, setFacilities] = useState(() =>
    Array.isArray(room?.facilities) ? [...room.facilities] : []
  );
  const [baseRent, setBaseRent] = useState(() => String(room?.baseRent ?? room?.monthlyRate ?? 800000));
  const [standardDeposit, setStandardDeposit] = useState(() =>
    String(room?.standardDeposit ?? 500000)
  );
  const [reason, setReason] = useState('');
  const [applyToCurrentTenantNextCycle, setApplyToCurrentTenantNextCycle] = useState(false);

  const roomHistory = useMemo(
    () => priceHistory.filter((item) => Number(item.roomId) === Number(room?.id)),
    [priceHistory, room?.id]
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!room) return null;

  const oldPrice = Number(room.baseRent ?? room.monthlyRate ?? 0);
  const newPriceNum = Math.max(0, Math.round(Number(baseRent || 0)));
  const isPriceChanged = newPriceNum > 0 && newPriceNum !== oldPrice;
  const currentContractRate = Number(
    activeTenant?.contractMonthlyRate ?? room.contractMonthlyRate ?? oldPrice
  );

  const toggleFacility = (facilityName) => {
    setFacilities((prev) =>
      prev.includes(facilityName)
        ? prev.filter((f) => f !== facilityName)
        : [...prev, facilityName]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (newPriceNum <= 0 || !roomNumber.trim()) return;

    onSave(room.id, {
      roomNumber: roomNumber.trim().toUpperCase(),
      roomType: typeName.trim() || 'Standard',
      type: typeName.trim() || 'Standard',
      facilities,
      baseRent: newPriceNum,
      standardDeposit: Math.max(0, Math.round(Number(standardDeposit || 0))),
      reason: reason.trim(),
      applyToCurrentTenant:
        isOccupied && !isPrepaidMultiMonth ? applyToCurrentTenantNextCycle : false,
      applyToCurrentTenantNextCycle:
        isOccupied && !isPrepaidMultiMonth ? applyToCurrentTenantNextCycle : false,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roomEditorModalTitle"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4">
          <div>
            <span className="ramp-caption inline-flex items-center gap-1.5 text-[#6d6c6b]">
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              EDITOR SPESIFIKASI &amp; HARGA KAMAR
            </span>
            <h3 id="roomEditorModalTitle" className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]">
              Edit Kamar {room.roomNumber}:{' '}
              <span className="text-[#6d6c6b]">
                {isOccupied ? `Terisi (${activeTenant.name})` : 'Kosong (Tersedia)'}
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
            aria-label="Tutup modal edit kamar"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* 0. Nomor / Kode Kamar */}
          <div>
            <label
              htmlFor="roomNumberEditInput"
              className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
            >
              Nomor / Kode Kamar
            </label>
            <input
              id="roomNumberEditInput"
              type="text"
              required
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              placeholder="cth. K-01 atau B-01"
              className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold uppercase text-ink focus:border-emerald-forest focus:outline-none"
            />
          </div>

          {/* 1. Tipe / Nama Kamar */}
          <div>
            <label
              htmlFor="roomTypeInput"
              className="mb-1.5 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
            >
              1. Tipe / Nama Kamar
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {ROOM_TYPE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTypeName(preset)}
                  className={`rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    typeName === preset
                      ? 'border-emerald-forest bg-emerald-soft text-emerald-forest'
                      : 'border-hairline bg-alabaster text-ink-secondary hover:border-ink hover:text-ink'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="roomTypeInput"
              type="text"
              required
              value={typeName}
              onChange={(e) => setTypeName(e.target.value)}
              placeholder="cth. Deluxe AC / VIP Kamar Mandi Dalam"
              className="w-full rounded border border-hairline-strong px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-forest focus:outline-none"
            />
          </div>

          {/* 2. Daftar Fasilitas Kamar */}
          <div>
            <span className="ramp-caption mb-1.5 block text-[#6d6c6b]">
              2. Daftar Fasilitas Kamar ({facilities.length} dipilih)
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STANDARD_ROOM_FACILITIES.map((facility) => {
                const checked = facilities.includes(facility);
                return (
                  <label
                    key={facility}
                    className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-2 text-xs font-medium transition ${
                      checked
                        ? 'border-emerald-border bg-emerald-soft/60 text-emerald-forest'
                        : 'border-hairline bg-alabaster/60 text-ink-secondary hover:border-hairline-strong'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFacility(facility)}
                      className="h-3.5 w-3.5 accent-emerald-forest"
                    />
                    <span>{facility}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Tarif Sewa Bulanan Standar Baru & Nominal Deposit Standar */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="roomBaseRentInput"
                className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
              >
                3. Tarif Sewa Standar Baru (Rp/Bln)
              </label>
              <input
                id="roomBaseRentInput"
                type="number"
                required
                min={50000}
                step={1}
                value={baseRent}
                onChange={(e) => setBaseRent(e.target.value)}
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
              <span className="mt-1 block font-mono text-[10.5px] text-ink-muted tabular-nums">
                Tarif standar sebelumnya: {formatRp(oldPrice)}
              </span>
            </div>

            <div>
              <label
                htmlFor="roomDepositInput"
                className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
              >
                Nominal Deposit Standar (Rp)
              </label>
              <input
                id="roomDepositInput"
                type="number"
                required
                min={0}
                step={1}
                value={standardDeposit}
                onChange={(e) => setStandardDeposit(e.target.value)}
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
              <span className="mt-1 block font-mono text-[10.5px] text-ink-muted">
                Otomatis terisi saat Check-In penghuni baru
              </span>
            </div>
          </div>

          {/* Alasan Perubahan Harga (ditampilkan bila tarif berubah atau opsional) */}
          <div>
            <label
              htmlFor="roomPriceReasonInput"
              className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
            >
              Alasan Perubahan Spesifikasi / Tarif (Dicatat di Riwayat Harga)
            </label>
            <input
              id="roomPriceReasonInput"
              type="text"
              placeholder={
                isPriceChanged
                  ? 'cth. Upgrade AC baru, ganti springbed, atau penyesuaian inflasi 2026'
                  : 'Opsional — catatan pembaruan fasilitas kamar'
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
            />
          </div>

          {/* ATURAN PERLINDUNGAN AKUNTANSI AKRUAL (KHUSUS KAMAR TERISI) */}
          {isOccupied && (
            <div className="space-y-3 rounded-[12px] border border-[#0c0a08] bg-[#f4f2f0] p-4">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0c0a08]" aria-hidden="true" />
                <div className="leading-relaxed text-[#0c0a08]">
                  <p>
                    Perlindungan Kontrak Akrual: Kamar Sedang Terisi ({activeTenant.name})
                  </p>
                  <p className="mt-1 text-[12px] text-[#6d6c6b]">
                    Perubahan tarif standar akan berlaku otomatis untuk penghuni baru atau siklus
                    perpanjangan kontrak berikutnya. Kontrak dan amortisasi sewa penghuni saat ini (
                    <span className="text-[#0c0a08] tabular-nums">{formatRp(currentContractRate)}/bln</span>) tetap
                    terkunci sesuai kesepakatan awal agar jurnal akrual tetap balance.
                  </p>
                </div>
              </div>

              {/* Opsi terpisah: Upgrade Fasilitas Tengah Kontrak (Hanya untuk penghuni bulanan) */}
              {isPrepaidMultiMonth ? (
                <div className="flex items-start gap-2 rounded-[10px] border border-[#e5e7eb] bg-[#ffffff] px-3 py-2.5 text-[12px] text-[#6d6c6b]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0c0a08]" aria-hidden="true" />
                  <span>
                    Terkunci Akun 202: Penghuni saat ini telah membayar lunas di
                    muka ({activeTenant.prepaidMonthsRemaining} bulan tersisa pada Akun 202
                    Pendapatan Sewa Diterima di Muka). Opsi ubah tagihan bulan depan dinonaktifkan
                    agar amortisasi Tutup Buku bulanan tetap 100% presisi.
                  </span>
                </div>
              ) : (
                <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[10px] border border-[#e5e7eb] bg-[#ffffff] px-3 py-2.5 text-[12px] text-[#0c0a08]">
                  <input
                    type="checkbox"
                    checked={applyToCurrentTenantNextCycle}
                    onChange={(e) => setApplyToCurrentTenantNextCycle(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#1a1919]"
                  />
                  <span>
                    Terapkan tarif baru ke tagihan bulan depan penghuni saat ini (Upgrade Fasilitas
                    Tengah Kontrak)
                    <span className="mt-0.5 block text-[11px] text-[#6d6c6b]">
                      Khusus penghuni bayar bulanan (bukan lunas multi-bulan Akun 202). Tidak
                      mengubah jurnal historis.
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          {/* Mini Riwayat Perubahan Harga Kamar ini */}
          {roomHistory.length > 0 && (
            <div className="rounded border border-hairline bg-alabaster p-3">
              <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-ink-muted">
                <History className="h-3.5 w-3.5" />
                Riwayat Harga Kamar {room.roomNumber} ({roomHistory.length})
              </div>
              <div className="space-y-1 font-mono text-[11px] tabular-nums">
                {roomHistory.slice(0, 3).map((h) => (
                  <div key={h.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-secondary">
                      {h.date}: {formatRp(h.oldPrice)} →{' '}
                      <strong className="text-ink">{formatRp(h.newPrice)}</strong>
                    </span>
                    <span className="font-sans text-[10.5px] text-ink-muted">{h.reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] hover:bg-[#ffffff]"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={newPriceNum <= 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Simpan Spesifikasi &amp; Tarif
          </button>
        </div>
      </form>
    </div>
  );
}
