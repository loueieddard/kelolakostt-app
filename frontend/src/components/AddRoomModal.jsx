import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Layers,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import {
  defaultFacilitiesForRoomType,
  ROOM_TYPE_PRESETS,
  STANDARD_ROOM_FACILITIES,
} from '../engine/kostEngine';
import { formatRp } from '../utils/formatters';

const PRESET_DEFAULTS = {
  Standard: { rent: 800000, deposit: 500000 },
  'Deluxe AC': { rent: 950000, deposit: 500000 },
  'VIP Kamar Mandi Dalam': { rent: 1200000, deposit: 1000000 },
  Eksklusif: { rent: 1500000, deposit: 1000000 },
};

export default function AddRoomModal({ existingRoomsCount = 0, onClose, onAddSingle, onAddBulk }) {
  const [mode, setMode] = useState('single'); // 'single' | 'batch'

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Single Room Fields
  const [roomNumber, setRoomNumber] = useState(() => `K-${String(existingRoomsCount + 1).padStart(2, '0')}`);

  // Batch Rooms Fields
  const [prefix, setPrefix] = useState('B-');
  const [startNumber, setStartNumber] = useState('1');
  const [count, setCount] = useState('5');

  // Shared Spec & Pricing Fields
  const [roomType, setRoomType] = useState('Deluxe AC');
  const [facilities, setFacilities] = useState(() => defaultFacilitiesForRoomType('Deluxe AC'));
  const [baseRent, setBaseRent] = useState('950000');
  const [standardDeposit, setStandardDeposit] = useState('500000');

  const handleSelectTypePreset = (preset) => {
    setRoomType(preset);
    setFacilities(defaultFacilitiesForRoomType(preset));
    if (PRESET_DEFAULTS[preset]) {
      setBaseRent(String(PRESET_DEFAULTS[preset].rent));
      setStandardDeposit(String(PRESET_DEFAULTS[preset].deposit));
    }
  };

  const toggleFacility = (fac) => {
    setFacilities((prev) =>
      prev.includes(fac) ? prev.filter((item) => item !== fac) : [...prev, fac]
    );
  };

  const batchPreviewCodes = useMemo(() => {
    const cleanPrefix = String(prefix ?? '').trim().toUpperCase();
    const start = Math.max(1, Math.floor(Number(startNumber || 1)));
    const cnt = Math.min(100, Math.max(0, Math.floor(Number(count || 0))));
    const list = [];
    for (let i = 0; i < cnt; i += 1) {
      list.push(`${cleanPrefix}${String(start + i).padStart(2, '0')}`);
    }
    return list;
  }, [prefix, startNumber, count]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const shared = {
      roomType: roomType.trim() || 'Standard',
      baseRent: Number(baseRent),
      standardDeposit: Number(standardDeposit),
      facilities,
    };

    if (mode === 'single') {
      const res = onAddSingle({
        roomNumber: roomNumber.trim(),
        ...shared,
      });
      if (res?.ok) onClose();
      return;
    }

    const res = onAddBulk({
      prefix: prefix.trim(),
      startNumber: Number(startNumber),
      count: Number(count),
      ...shared,
    });
    if (res?.ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="addRoomModalTitle"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4">
          <div>
            <span className="ramp-caption inline-flex items-center gap-1.5 text-[#6d6c6b]">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              SETUP AWAL &amp; KELOLA UNIT KAMAR
            </span>
            <h3 id="addRoomModalTitle" className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]">
              Tambah Unit Kamar Baru
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
            aria-label="Tutup modal tambah kamar"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switch Tabs: Single vs Batch */}
        <div className="grid grid-cols-2 gap-2 border-b border-[#e5e7eb] bg-[#ffffff] px-5 py-3">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] text-[13px] transition-colors ${
              mode === 'single'
                ? 'bg-[#e4f222] text-[#0c0a08]'
                : 'bg-[#f4f2f0] text-[#6d6c6b] hover:text-[#0c0a08]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah 1 Kamar
          </button>
          <button
            type="button"
            onClick={() => setMode('batch')}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] text-[13px] transition-colors ${
              mode === 'batch'
                ? 'bg-[#e4f222] text-[#0c0a08]'
                : 'bg-[#f4f2f0] text-[#6d6c6b] hover:text-[#0c0a08]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Banyak Kamar (Batch)
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {mode === 'single' ? (
            <div>
              <label
                htmlFor="addSingleRoomNumber"
                className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
              >
                Nomor / Kode Kamar Baru
              </label>
              <input
                id="addSingleRoomNumber"
                type="text"
                required
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="cth. K-11 atau A-01"
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold uppercase text-ink focus:border-emerald-forest focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-3 rounded border border-emerald-border bg-emerald-soft/35 p-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="batchPrefixInput"
                    className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink"
                  >
                    Prefix Kode
                  </label>
                  <input
                    id="batchPrefixInput"
                    type="text"
                    required
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                    placeholder="cth. B-"
                    className="w-full rounded border border-hairline-strong bg-white px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-ink focus:border-emerald-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="batchStartInput"
                    className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink"
                  >
                    Mulai Nomor
                  </label>
                  <input
                    id="batchStartInput"
                    type="number"
                    min={1}
                    max={999}
                    step={1}
                    required
                    value={startNumber}
                    onChange={(e) => setStartNumber(e.target.value)}
                    className="w-full rounded border border-hairline-strong bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="batchCountInput"
                    className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink"
                  >
                    Jumlah Unit
                  </label>
                  <input
                    id="batchCountInput"
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    required
                    value={count}
                    onChange={(e) => setCount(e.target.value)}
                    className="w-full rounded border border-hairline-strong bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded border border-hairline bg-white px-3 py-2 font-mono text-[11px] text-ink-secondary">
                <span className="block text-[9.5px] font-bold uppercase text-ink-muted">
                  PRATINJAU KODE KAMAR YANG AKAN DIBUAT ({batchPreviewCodes.length} UNIT):
                </span>
                <p className="mt-1 font-semibold text-emerald-forest">
                  {batchPreviewCodes.length === 0
                    ? '—'
                    : batchPreviewCodes.length <= 10
                    ? batchPreviewCodes.join(', ')
                    : `${batchPreviewCodes.slice(0, 8).join(', ')} ... s/d ${
                        batchPreviewCodes[batchPreviewCodes.length - 1]
                      }`}
                </p>
              </div>
            </div>
          )}

          {/* Tipe Kamar Preset + Manual */}
          <div>
            <label
              htmlFor="addRoomTypeInput"
              className="mb-1.5 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
            >
              Tipe / Kategori Kamar
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {ROOM_TYPE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectTypePreset(preset)}
                  className={`rounded border px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                    roomType === preset
                      ? 'border-emerald-forest bg-emerald-soft text-emerald-forest'
                      : 'border-hairline bg-alabaster text-ink-secondary hover:border-ink hover:text-ink'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="addRoomTypeInput"
              type="text"
              required
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              placeholder="Pilih preset di atas atau ketik nama tipe kamar..."
              className="w-full rounded border border-hairline-strong px-3 py-2 text-xs font-semibold text-ink focus:border-emerald-forest focus:outline-none"
            />
          </div>

          {/* Tag Fasilitas */}
          <div>
            <span className="ramp-caption mb-1.5 block text-[#6d6c6b]">
              Fasilitas Kamar ({facilities.length} dipilih)
            </span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STANDARD_ROOM_FACILITIES.map((fac) => {
                const checked = facilities.includes(fac);
                return (
                  <label
                    key={fac}
                    className={`flex cursor-pointer items-center gap-2 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
                      checked
                        ? 'border-emerald-border bg-emerald-soft/60 text-emerald-forest'
                        : 'border-hairline bg-alabaster/60 text-ink-secondary hover:border-hairline-strong'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleFacility(fac)}
                      className="h-3.5 w-3.5 accent-emerald-forest"
                    />
                    <span>{fac}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Tarif Sewa & Deposit Standar */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="addRoomBaseRent"
                className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
              >
                Tarif Sewa Bulanan (Rp)
              </label>
              <input
                id="addRoomBaseRent"
                type="number"
                required
                min={50000}
                step={1}
                value={baseRent}
                onChange={(e) => setBaseRent(e.target.value)}
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="addRoomDeposit"
                className="mb-1 block font-mono text-[10.5px] font-bold uppercase tracking-wider text-ink"
              >
                Nominal Deposit Standar (Rp)
              </label>
              <input
                id="addRoomDeposit"
                type="number"
                required
                min={0}
                step={1}
                value={standardDeposit}
                onChange={(e) => setStandardDeposit(e.target.value)}
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded border border-hairline bg-alabaster px-3 py-2 font-mono text-[11px] text-ink-secondary tabular-nums">
            Ringkasan:{' '}
            <strong className="text-ink">
              {mode === 'single'
                ? `1 unit (${roomNumber || '?'})`
                : `${batchPreviewCodes.length} unit batch`}
            </strong>{' '}
            • {roomType || 'Standard'} • {formatRp(baseRent || 0)}/bln • Deposit{' '}
            {formatRp(standardDeposit || 0)} (Status Awal: Kosong / Tersedia)
          </div>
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
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {mode === 'single'
              ? 'Tambahkan 1 Kamar'
              : `Tambahkan ${batchPreviewCodes.length} Kamar Batch`}
          </button>
        </div>
      </form>
    </div>
  );
}
