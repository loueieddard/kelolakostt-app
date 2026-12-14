import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  LogOut,
  Receipt,
  AlertTriangle,
  Users,
  Calculator,
  Loader2,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import { formatRp, formatDateId } from '../utils/formatters';

export default function OperationsPage() {
  const {
    rooms,
    tenants,
    lastFairBillSplit,
    activeAction,
    handleCheckIn,
    handleCheckOut,
    handleRecordExpense,
  } = useKost();

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.status === 'AVAILABLE'),
    [rooms]
  );
  const activeTenants = useMemo(
    () => tenants.filter((t) => t.status === 'ACTIVE'),
    [tenants]
  );

  // Check-In Form State
  const [checkInForm, setCheckInForm] = useState({
    name: '',
    phone: '',
    roomId: '',
    durationMonths: 1,
    depositAmount: 700000,
  });

  // Check-Out Form State
  const [checkOutForm, setCheckOutForm] = useState({
    tenantId: '',
    damageDeduction: 0,
    note: '',
  });

  // Expense Form State
  const [expenseForm, setExpenseForm] = useState({
    category: 'MAINTENANCE',
    roomId: '',
    description: '',
    amount: '',
  });

  const selectedCheckInRoom = useMemo(
    () => availableRooms.find((r) => String(r.id) === String(checkInForm.roomId)) || availableRooms[0],
    [availableRooms, checkInForm.roomId]
  );

  const selectedCheckOutTenant = useMemo(
    () => activeTenants.find((t) => String(t.id) === String(checkOutForm.tenantId)) || activeTenants[0],
    [activeTenants, checkOutForm.tenantId]
  );

  const checkInPreview = useMemo(() => {
    const rate = selectedCheckInRoom ? Number(selectedCheckInRoom.monthlyRate) : 0;
    const months = Number(checkInForm.durationMonths || 1);
    const deposit = Number(checkInForm.depositAmount || 0);
    const rentTotal = rate * months;
    return {
      rentTotal,
      deposit,
      totalCash: rentTotal + deposit,
      creditAccount:
        months === 1 ? '401 Pendapatan Sewa Kamar' : '202 Pendapatan Sewa Diterima di Muka',
    };
  }, [selectedCheckInRoom, checkInForm.durationMonths, checkInForm.depositAmount]);

  const onSubmitCheckIn = async (e) => {
    e.preventDefault();
    if (!selectedCheckInRoom) return;
    const res = await handleCheckIn({
      name: checkInForm.name,
      phone: checkInForm.phone,
      roomId: selectedCheckInRoom.id,
      durationMonths: Number(checkInForm.durationMonths),
      depositAmount: Number(checkInForm.depositAmount),
    });
    if (res.ok) {
      setCheckInForm((prev) => ({ ...prev, name: '', phone: '', roomId: '' }));
    }
  };

  const onSubmitCheckOut = async (e) => {
    e.preventDefault();
    if (!selectedCheckOutTenant) return;
    const res = await handleCheckOut({
      tenantId: selectedCheckOutTenant.id,
      damageDeduction: Number(checkOutForm.damageDeduction || 0),
      note: checkOutForm.note,
    });
    if (res.ok) {
      setCheckOutForm({ tenantId: '', damageDeduction: 0, note: '' });
    }
  };

  const onSubmitExpense = async (e) => {
    e.preventDefault();
    const res = await handleRecordExpense({
      category: expenseForm.category,
      roomId:
        expenseForm.category === 'MAINTENANCE' && expenseForm.roomId
          ? Number(expenseForm.roomId)
          : null,
      description: expenseForm.description,
      amount: Number(expenseForm.amount),
    });
    if (res.ok) {
      setExpenseForm((prev) => ({ ...prev, description: '', amount: '' }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Peta Grid 10 Kamar & Room-Level Unit Economics */}
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              PETA OKUPANSI &amp; ROOM UNIT ECONOMICS
            </span>
            <h2 className="mt-0.5 font-display text-xl font-bold text-ink">
              Status 10 Kamar Kos ({rooms.filter((r) => r.status === 'OCCUPIED').length}/
              {rooms.length} Terisi)
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm bg-emerald-forest" /> Terisi
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm border border-hairline-strong bg-alabaster" /> Kosong
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm bg-terracotta" /> Rasio Maint &gt; 30%
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {rooms.map((room) => {
            const occupied = room.status === 'OCCUPIED';
            const vampire = room.unitEconomics?.isVampireRoomWarning;
            const isSelectedVacant =
              !occupied && String(selectedCheckInRoom?.id) === String(room.id);
            return (
              <div
                key={room.id}
                role={!occupied ? 'button' : undefined}
                tabIndex={!occupied ? 0 : undefined}
                onClick={() => {
                  if (!occupied) {
                    setCheckInForm((f) => ({ ...f, roomId: String(room.id) }));
                  }
                }}
                onKeyDown={(e) => {
                  if (!occupied && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setCheckInForm((f) => ({ ...f, roomId: String(room.id) }));
                  }
                }}
                className={`flex flex-col justify-between rounded border p-3.5 transition ${
                  vampire
                    ? 'border-terracotta-border border-t-4 border-t-terracotta bg-terracotta-soft/50'
                    : occupied
                    ? 'border-hairline border-t-4 border-t-emerald-forest bg-white'
                    : isSelectedVacant
                    ? 'cursor-pointer border-emerald-forest border-t-4 border-t-emerald-forest bg-emerald-soft/40 ring-1 ring-emerald-forest'
                    : 'cursor-pointer border-hairline border-t-4 border-t-hairline-strong bg-alabaster/70 hover:border-ink'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-sm font-bold text-ink">{room.roomNumber}</span>
                    <span className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                      {room.type}
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-xs font-medium text-ink">
                    {room.activeTenant ? room.activeTenant.name : 'Tersedia (Kosong)'}
                  </p>
                  {room.activeTenant?.prepaidMonthsRemaining > 0 && (
                    <span className="mt-1 inline-block rounded bg-emerald-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-forest">
                      Sewa Muka: {room.activeTenant.prepaidMonthsRemaining} bln
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1 border-t border-hairline pt-2 font-mono text-[11px] tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Tarif:</span>
                    <span className="font-semibold text-ink">{formatRp(room.monthlyRate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Maint 502:</span>
                    <span className={vampire ? 'font-bold text-terracotta' : 'text-ink-secondary'}>
                      {formatRp(room.totalMaintenanceCost)}
                    </span>
                  </div>
                  {vampire && (
                    <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-terracotta">
                      <AlertTriangle className="h-3 w-3" />
                      {room.unitEconomics.maintenanceRatioPercent}% tarif!
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Forms Grid: Check-In, Check-Out, Expense + Fair Bill Split */}
      <section className="grid gap-5 lg:grid-cols-3">
        {/* Form 1: Check-In & Jurnal Akrual Otomatis */}
        <form
          onSubmit={onSubmitCheckIn}
          className="flex flex-col justify-between rounded-md border border-hairline bg-white p-5"
        >
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <UserPlus className="h-4 w-4 text-emerald-forest" />
              <h3 className="font-display text-base font-bold text-ink">
                Form Check-In &amp; Sewa Akrual
              </h3>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Pilih Kamar Tersedia
              </label>
              <select
                value={selectedCheckInRoom?.id || ''}
                onChange={(e) => setCheckInForm((f) => ({ ...f, roomId: e.target.value }))}
                disabled={availableRooms.length === 0}
                className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              >
                {availableRooms.length === 0 ? (
                  <option value="">Semua kamar penuh</option>
                ) : (
                  availableRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} ({r.type}) — {formatRp(r.monthlyRate)}/bln
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  Nama Penghuni
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="cth. Bagas Pratama"
                  value={checkInForm.name}
                  onChange={(e) => setCheckInForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  No. WhatsApp
                </label>
                <input
                  type="text"
                  required
                  minLength={8}
                  placeholder="0812xxxxxxxx"
                  value={checkInForm.phone}
                  onChange={(e) => setCheckInForm((f) => ({ ...f, phone: e.target.value }))}
                  className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  Termin Bayar
                </label>
                <select
                  value={checkInForm.durationMonths}
                  onChange={(e) =>
                    setCheckInForm((f) => ({ ...f, durationMonths: Number(e.target.value) }))
                  }
                  className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
                >
                  <option value={1}>1 Bulan (Langsung 401)</option>
                  <option value={3}>3 Bulan (Akrual 202)</option>
                  <option value={6}>6 Bulan (Akrual 202)</option>
                  <option value={12}>12 Bulan (Akrual 202)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  Uang Deposit (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50000}
                  value={checkInForm.depositAmount}
                  onChange={(e) =>
                    setCheckInForm((f) => ({ ...f, depositAmount: Number(e.target.value) }))
                  }
                  className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
                />
              </div>
            </div>

            {/* Auto Journal Preview */}
            <div className="rounded border border-hairline bg-alabaster p-3 font-mono text-[11px] tabular-nums">
              <div className="mb-1 font-semibold text-ink-muted">PRATINJAU JURNAL OTOMATIS:</div>
              <div className="flex items-baseline justify-between gap-2 text-ink">
                <span>Dr 101 Kas</span>
                <strong className="shrink-0 whitespace-nowrap">{formatRp(checkInPreview.totalCash)}</strong>
              </div>
              <div className="flex items-baseline justify-between gap-2 pl-3 text-emerald-forest">
                <span>Cr {checkInPreview.creditAccount}</span>
                <span className="shrink-0 whitespace-nowrap">{formatRp(checkInPreview.rentTotal)}</span>
              </div>
              {checkInPreview.deposit > 0 && (
                <div className="flex items-baseline justify-between gap-2 pl-3 text-emerald-forest">
                  <span>Cr 201 Utang Deposit</span>
                  <span className="shrink-0 whitespace-nowrap">{formatRp(checkInPreview.deposit)}</span>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={availableRooms.length === 0 || activeAction === 'checkin'}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-emerald-forest px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-hover disabled:opacity-50"
          >
            {activeAction === 'checkin' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Catat Check-In &amp; Posting Jurnal
          </button>
        </form>

        {/* Form 2: Check-Out & Rekonsiliasi Deposit */}
        <form
          onSubmit={onSubmitCheckOut}
          className="flex flex-col justify-between rounded-md border border-hairline bg-white p-5"
        >
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <LogOut className="h-4 w-4 text-terracotta" />
              <h3 className="font-display text-base font-bold text-ink">
                Check-Out &amp; Rekonsiliasi Deposit
              </h3>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Pilih Penghuni Aktif
              </label>
              <select
                value={selectedCheckOutTenant?.id || ''}
                onChange={(e) => setCheckOutForm((f) => ({ ...f, tenantId: e.target.value }))}
                disabled={activeTenants.length === 0}
                className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              >
                {activeTenants.length === 0 ? (
                  <option value="">Tidak ada penghuni aktif</option>
                ) : (
                  activeTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.room?.roomNumber} — {t.name} (Deposit {formatRp(t.depositHeld)})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Potongan Kerusakan / Denda (Rp)
              </label>
              <input
                type="number"
                min={0}
                max={selectedCheckOutTenant?.depositHeld || 0}
                step={25000}
                value={checkOutForm.damageDeduction}
                onChange={(e) =>
                  setCheckOutForm((f) => ({ ...f, damageDeduction: Number(e.target.value) }))
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Catatan Inspeksi Kamar
              </label>
              <input
                type="text"
                placeholder="cth. Cat dinding terkelupas & kunci hilang"
                value={checkOutForm.note}
                onChange={(e) => setCheckOutForm((f) => ({ ...f, note: e.target.value }))}
                className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
              />
            </div>

            {selectedCheckOutTenant && (
              <div className="rounded border border-hairline bg-alabaster p-3 font-mono text-[11px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Deposit Ditahan (201):</span>
                  <strong>{formatRp(selectedCheckOutTenant.depositHeld)}</strong>
                </div>
                <div className="flex justify-between text-terracotta">
                  <span>Potongan Masuk 402:</span>
                  <span>-{formatRp(checkOutForm.damageDeduction || 0)}</span>
                </div>
                <div className="mt-1.5 flex justify-between border-t border-hairline pt-1.5 text-emerald-forest">
                  <span>Refund Bersih (101 Kas):</span>
                  <strong>
                    {formatRp(
                      Math.max(
                        0,
                        Number(selectedCheckOutTenant.depositHeld) -
                          Number(checkOutForm.damageDeduction || 0)
                      )
                    )}
                  </strong>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={activeTenants.length === 0 || activeAction === 'checkout'}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded border border-ink bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-ink/90 disabled:opacity-50"
          >
            {activeAction === 'checkout' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Proses Check-Out &amp; Tutup Deposit
          </button>
        </form>

        {/* Form 3: Pengeluaran & Fair Bill Split */}
        <form
          onSubmit={onSubmitExpense}
          className="flex flex-col justify-between rounded-md border border-hairline bg-white p-5"
        >
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <Receipt className="h-4 w-4 text-emerald-forest" />
              <h3 className="font-display text-base font-bold text-ink">
                Pengeluaran &amp; Fair Bill Split
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  Kategori Akun
                </label>
                <select
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, category: e.target.value }))}
                  className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
                >
                  <option value="MAINTENANCE">502 Maintenance</option>
                  <option value="UTILITY">501 Utilitas (Fair Bill)</option>
                  <option value="OPERATIONAL">503 Operasional</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-ink-secondary">
                  Ikat ke Kamar
                </label>
                <select
                  value={expenseForm.roomId}
                  disabled={expenseForm.category !== 'MAINTENANCE'}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, roomId: e.target.value }))}
                  className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink disabled:bg-alabaster disabled:text-ink-muted"
                >
                  <option value="">Umum / Non-Kamar</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} ({r.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Deskripsi Pengeluaran
              </label>
              <input
                type="text"
                required
                minLength={3}
                placeholder="cth. Servis AC kamar atau Tagihan Listrik Bersama"
                value={expenseForm.description}
                onChange={(e) => setExpenseForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Nominal (Rp)
              </label>
              <input
                type="number"
                required
                min={1000}
                step={10000}
                placeholder="cth. 800000"
                value={expenseForm.amount}
                onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))}
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            {expenseForm.category === 'UTILITY' && Number(expenseForm.amount) > 0 && (
              <div className="rounded border border-emerald-border bg-emerald-soft p-2.5 font-mono text-[11px] text-emerald-forest tabular-nums">
                <div className="flex items-center gap-1.5 font-semibold">
                  <Calculator className="h-3.5 w-3.5" />
                  Estimasi Fair Bill Split ({activeTenants.length} penghuni aktif):
                </div>
                <p className="mt-1">
                  {activeTenants.length > 0
                    ? `${formatRp(Number(expenseForm.amount) / activeTenants.length)} / penghuni`
                    : 'Belum ada penghuni aktif'}
                </p>
              </div>
            )}

            {lastFairBillSplit && (
              <div className="rounded border border-hairline bg-alabaster p-2.5 font-mono text-[11px] tabular-nums">
                <span className="font-semibold text-ink">Fair Bill Terakhir:</span>{' '}
                {formatRp(lastFairBillSplit.totalUtilityAmount)} ÷{' '}
                {lastFairBillSplit.activeTenantsCount} ={' '}
                <strong className="text-emerald-forest">
                  {formatRp(lastFairBillSplit.fairSharePerTenant)}/penghuni
                </strong>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={activeAction === 'expense'}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-emerald-forest px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-hover disabled:opacity-50"
          >
            {activeAction === 'expense' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Catat Pengeluaran &amp; Jurnal Kas
          </button>
        </form>
      </section>

      {/* Active Tenants Table */}
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <Users className="h-4 w-4 text-emerald-forest" />
          <h3 className="font-display text-base font-bold text-ink">
            Daftar Penghuni Aktif ({activeTenants.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                <th className="px-3 py-2.5">Kamar</th>
                <th className="px-3 py-2.5">Penghuni</th>
                <th className="px-3 py-2.5">Tgl Masuk</th>
                <th className="px-3 py-2.5 text-right">Sisa Sewa Muka</th>
                <th className="px-3 py-2.5 text-right">Deposit (201)</th>
                <th className="px-3 py-2.5 text-center">Status Bayar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {activeTenants.map((t) => (
                <tr key={t.id} className="hover:bg-alabaster/60">
                  <td className="px-3 py-2.5 font-mono font-bold text-ink">
                    {t.room?.roomNumber}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-ink">{t.name}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{t.phone}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-ink-secondary">
                    {formatDateId(t.checkInDate)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {t.prepaidMonthsRemaining > 0 ? (
                      <span className="rounded bg-emerald-soft px-1.5 py-0.5 font-semibold text-emerald-forest">
                        {t.prepaidMonthsRemaining} bulan
                      </span>
                    ) : (
                      <span className="text-ink-muted">Bulanan</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                    {formatRp(t.depositHeld)}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-[11px]">
                    {t.isPaidOnTime ? (
                      <span className="text-emerald-forest font-semibold">Tepat Waktu</span>
                    ) : (
                      <span className="text-terracotta font-semibold">Terlambat</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
