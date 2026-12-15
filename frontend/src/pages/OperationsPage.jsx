import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  LogOut,
  Receipt,
  AlertTriangle,
  Users,
  Calculator,
  Loader2,
  CalendarClock,
  Copy,
  CheckCircle2,
  CreditCard,
  Clock,
  FileSpreadsheet,
  History,
  X,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import CheckoutReconciliationModal from '../components/CheckoutReconciliationModal';
import {
  buildWhatsAppReminderMessage,
  DEFAULT_LATE_FEE_PER_DAY,
} from '../engine/kostEngine';
import { formatRp, formatDateId } from '../utils/formatters';

function getPaymentBadge(billing) {
  if (!billing) return null;
  if (billing.paymentStatus === 'Menunggak') {
    return {
      label: `Menunggak ${billing.daysOverdue} Hari`,
      className: 'border-terracotta-border bg-terracotta-soft text-terracotta',
    };
  }
  if (billing.paymentStatus === 'Mendekati Jatuh Tempo') {
    const dayTag =
      billing.daysUntilDue === 0
        ? 'Jatuh Tempo Hari Ini'
        : `Jatuh Tempo ≤ 3 Hari (H-${billing.daysUntilDue})`;
    return {
      label: dayTag,
      className: 'border-amber-300 bg-amber-50 text-amber-800',
    };
  }
  return {
    label: 'Lunas',
    className: 'border-emerald-border bg-emerald-soft text-emerald-forest',
  };
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export default function OperationsPage() {
  const {
    rooms,
    tenants,
    receivablesAging,
    checkoutHistory,
    lastFairBillSplit,
    activeAction,
    handleCheckIn,
    processRoomCheckout,
    handleRecordExpense,
    recordRentPayment,
    assessLateFee,
    showToast,
  } = useKost();

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.status === 'AVAILABLE'),
    [rooms]
  );
  const activeTenants = useMemo(
    () => tenants.filter((t) => t.status === 'ACTIVE'),
    [tenants]
  );

  // Payment Confirmation Modal State
  const [paymentModalRoomId, setPaymentModalRoomId] = useState(null);
  const [includeLateFee, setIncludeLateFee] = useState(true);
  const [customLateFeePerDay, setCustomLateFeePerDay] = useState(DEFAULT_LATE_FEE_PER_DAY);

  // Checkout & Deposit Reconciliation Modal State (Tahap 2)
  const [checkoutModalRoomId, setCheckoutModalRoomId] = useState(null);

  const paymentModalRoom = useMemo(
    () => rooms.find((r) => r.id === paymentModalRoomId) || null,
    [rooms, paymentModalRoomId]
  );

  const checkoutModalRoom = useMemo(
    () => rooms.find((r) => r.id === checkoutModalRoomId) || null,
    [rooms, checkoutModalRoomId]
  );

  // Check-In Form State
  const [checkInForm, setCheckInForm] = useState({
    name: '',
    phone: '',
    roomId: '',
    durationMonths: 1,
    depositAmount: 500000,
    lateFeePerDay: DEFAULT_LATE_FEE_PER_DAY,
  });

  // Check-Out Launcher State (membuka modal rekonsiliasi lengkap)
  const [selectedCheckoutLauncherRoomId, setSelectedCheckoutLauncherRoomId] = useState('');

  // Expense Form State
  const [expenseForm, setExpenseForm] = useState({
    category: 'MAINTENANCE',
    roomId: '',
    description: '',
    amount: '',
  });

  const selectedCheckInRoom = useMemo(
    () =>
      availableRooms.find((r) => String(r.id) === String(checkInForm.roomId)) ||
      availableRooms[0],
    [availableRooms, checkInForm.roomId]
  );

  const occupiedRooms = useMemo(
    () => rooms.filter((r) => r.status === 'OCCUPIED' && r.activeTenant),
    [rooms]
  );

  const selectedLauncherRoom = useMemo(
    () =>
      occupiedRooms.find((r) => String(r.id) === String(selectedCheckoutLauncherRoomId)) ||
      occupiedRooms[0] ||
      null,
    [occupiedRooms, selectedCheckoutLauncherRoomId]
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

  // Modal Payment Preview (live accounting preview)
  const paymentModalPreview = useMemo(() => {
    if (!paymentModalRoom || !paymentModalRoom.billing) return null;
    const b = paymentModalRoom.billing;
    const principal = Math.round(Number(paymentModalRoom.monthlyRate || 0));
    const daysOverdue = b.daysOverdue || 0;
    const effectiveLateFeePerDay = Math.max(0, Math.round(Number(customLateFeePerDay || 0)));
    const computedLateFee =
      daysOverdue > 0
        ? Math.max(daysOverdue * effectiveLateFeePerDay, b.assessedLateFee || 0)
        : 0;
    const lateFeeToCharge = includeLateFee ? computedLateFee : 0;

    const principalCredit102 = Math.min(principal, b.rentReceivablePosted || 0);
    const principalCredit401 = principal - principalCredit102;
    const lateFeeCredit102 = includeLateFee
      ? Math.min(lateFeeToCharge, b.assessedLateFee || 0)
      : 0;
    const lateFeeCredit402 = includeLateFee
      ? Math.max(0, lateFeeToCharge - lateFeeCredit102)
      : 0;

    return {
      principal,
      daysOverdue,
      computedLateFee,
      lateFeeToCharge,
      totalCash: principal + lateFeeToCharge,
      credit102: principalCredit102 + lateFeeCredit102,
      credit401: principalCredit401,
      credit402: lateFeeCredit402,
      waivedAssessedLateFee: !includeLateFee ? b.assessedLateFee || 0 : 0,
    };
  }, [paymentModalRoom, includeLateFee, customLateFeePerDay]);

  const openPaymentModal = (room) => {
    setPaymentModalRoomId(room.id);
    setIncludeLateFee(true);
    setCustomLateFeePerDay(room.billing?.lateFeePerDay ?? DEFAULT_LATE_FEE_PER_DAY);
  };

  const closePaymentModal = () => {
    setPaymentModalRoomId(null);
  };

  const onConfirmRentPayment = () => {
    if (!paymentModalRoom) return;
    const res = recordRentPayment(
      paymentModalRoom.id,
      includeLateFee,
      Number(customLateFeePerDay)
    );
    if (res.ok) {
      closePaymentModal();
    }
  };

  const onCopyWhatsAppReminder = async (room) => {
    const message = buildWhatsAppReminderMessage(room);
    if (!message) return;
    try {
      await copyTextToClipboard(message);
      showToast('success', 'Pesan tagihan WhatsApp berhasil disalin');
    } catch {
      showToast('error', 'Gagal menyalin ke clipboard browser.');
    }
  };

  const onSubmitCheckIn = (e) => {
    e.preventDefault();
    if (!selectedCheckInRoom) return;
    const res = handleCheckIn({
      name: checkInForm.name,
      phone: checkInForm.phone,
      roomId: selectedCheckInRoom.id,
      durationMonths: Number(checkInForm.durationMonths),
      depositAmount: Number(checkInForm.depositAmount),
      lateFeePerDay: Number(checkInForm.lateFeePerDay),
    });
    if (res.ok) {
      setCheckInForm((prev) => ({ ...prev, name: '', phone: '', roomId: '' }));
    }
  };

  const onConfirmCheckout = (roomId, checkoutData) => {
    const res = processRoomCheckout(roomId, checkoutData);
    if (res.ok) {
      setCheckoutModalRoomId(null);
      setSelectedCheckoutLauncherRoomId('');
    }
  };

  const onSubmitExpense = (e) => {
    e.preventDefault();
    const res = handleRecordExpense({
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
      {/* ====================================================================
          1. PETA GRID 10 KAMAR & STATUS PEMBAYARAN + UNIT ECONOMICS
         ==================================================================== */}
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
          <div>
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              PETA OKUPANSI, STATUS BAYAR &amp; ROOM UNIT ECONOMICS
            </span>
            <h2 className="mt-0.5 font-display text-xl font-bold text-ink">
              Status 10 Kamar Kos ({rooms.filter((r) => r.status === 'OCCUPIED').length}/
              {rooms.length} Terisi)
            </h2>
          </div>
          <div className="flex flex-wrap gap-3 font-mono text-[11px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm bg-emerald-forest" /> Lunas (
              {receivablesAging.summary.totalPaidCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> H-3 Jatuh Tempo (
              {receivablesAging.summary.totalApproachingCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm bg-terracotta" /> Menunggak (
              {receivablesAging.summary.totalOverdueCount})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-2.5 w-2.5 rounded-sm border border-hairline-strong bg-alabaster" /> Kosong (
              {availableRooms.length})
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {rooms.map((room) => {
            const occupied = room.status === 'OCCUPIED';
            const vampire = room.unitEconomics?.isVampireRoomWarning;
            const billing = room.billing;
            const badge = getPaymentBadge(billing);
            const isOverdue = billing?.paymentStatus === 'Menunggak';
            const isApproaching = billing?.paymentStatus === 'Mendekati Jatuh Tempo';
            const isSelectedVacant =
              !occupied && String(selectedCheckInRoom?.id) === String(room.id);

            const borderTone = !occupied
              ? isSelectedVacant
                ? 'cursor-pointer border-emerald-forest border-t-4 border-t-emerald-forest bg-emerald-soft/40 ring-1 ring-emerald-forest'
                : 'cursor-pointer border-hairline border-t-4 border-t-hairline-strong bg-alabaster/70 hover:border-ink'
              : isOverdue
              ? 'border-terracotta-border border-t-4 border-t-terracotta bg-terracotta-soft/40'
              : isApproaching
              ? 'border-amber-300 border-t-4 border-t-amber-500 bg-amber-50/40'
              : 'border-hairline border-t-4 border-t-emerald-forest bg-white';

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
                className={`flex flex-col justify-between rounded border p-3.5 transition ${borderTone}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-sm font-bold text-ink">{room.roomNumber}</span>
                    <span className="rounded border border-hairline bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-secondary">
                      {room.type}
                    </span>
                  </div>

                  <p className="mt-1.5 truncate text-xs font-semibold text-ink">
                    {room.activeTenant ? room.activeTenant.name : 'Tersedia (Kosong)'}
                  </p>

                  {/* Payment Status Badge */}
                  {occupied && badge && (
                    <span
                      className={`mt-1.5 inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  )}

                  {occupied && billing && (
                    <p className="mt-1 font-mono text-[10.5px] text-ink-muted">
                      Jatuh tempo: <strong className="text-ink">{billing.dueDate}</strong>
                    </p>
                  )}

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

                  {isOverdue && billing && (
                    <div className="flex justify-between text-terracotta">
                      <span>Est. Denda:</span>
                      <span className="font-bold">+{formatRp(billing.accruedLateFee)}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-ink-muted">Maint 502:</span>
                    <span className={vampire ? 'font-bold text-terracotta' : 'text-ink-secondary'}>
                      {formatRp(room.totalMaintenanceCost)}
                    </span>
                  </div>

                  {occupied && (
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Deposit 201:</span>
                      <span className="font-semibold text-ink">{formatRp(room.depositAmount)}</span>
                    </div>
                  )}

                  {vampire && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-terracotta">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      Maint {room.unitEconomics.maintenanceRatioPercent}% tarif
                    </div>
                  )}

                  {/* Quick Actions on Occupied Rooms (Bayar / WA / Checkout) */}
                  {occupied && (
                    <div className="mt-2 flex flex-wrap gap-1.5 pt-1">
                      {(isOverdue || isApproaching) && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openPaymentModal(room);
                            }}
                            className="flex-1 rounded bg-emerald-forest px-2 py-1 text-[10px] font-semibold text-white transition hover:bg-emerald-hover"
                          >
                            Catat Bayar
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCopyWhatsAppReminder(room);
                            }}
                            title="Salin Pengingat WhatsApp"
                            className="rounded border border-hairline-strong bg-white px-2 py-1 text-[10px] font-semibold text-ink transition hover:border-ink"
                          >
                            WA
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCheckoutModalRoomId(room.id);
                        }}
                        className="w-full rounded border border-ink/80 bg-white px-2 py-1 text-[10px] font-semibold text-ink transition hover:bg-ink hover:text-white"
                      >
                        Checkout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
          2. PANEL PENAGIHAN: WIDGET AGING PIUTANG + DAFTAR JATUH TEMPO TERDEKAT
         ==================================================================== */}
      <section className="grid gap-5 lg:grid-cols-12">
        {/* Widget Aging Piutang (Umur Tunggakan: 1-7 Hari, 8-30 Hari, > 30 Hari) */}
        <div className="flex flex-col justify-between rounded-md border border-hairline bg-white p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  AGING PIUTANG (UMUR TUNGGAKAN)
                </span>
                <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                  Ringkasan Tunggakan Sewa
                </h3>
              </div>
              <Clock className="h-4 w-4 text-terracotta" />
            </div>

            <div className="mt-4 space-y-2.5">
              {receivablesAging.buckets.map((bucket) => {
                const hasArrears = bucket.count > 0;
                return (
                  <div
                    key={bucket.key}
                    className={`rounded border p-3.5 ${
                      hasArrears
                        ? 'border-terracotta-border bg-terracotta-soft/50'
                        : 'border-hairline bg-alabaster'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-ink">{bucket.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                          hasArrears
                            ? 'bg-terracotta text-white'
                            : 'bg-white text-ink-muted border border-hairline'
                        }`}
                      >
                        {bucket.count} kamar
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline justify-between font-mono tabular-nums">
                      <span className="text-[11px] text-ink-secondary">
                        {bucket.rooms.length > 0 ? `Unit: ${bucket.rooms.join(', ')}` : 'Tidak ada tunggakan'}
                      </span>
                      <strong
                        className={`text-sm font-bold ${
                          hasArrears ? 'text-terracotta' : 'text-ink-muted'
                        }`}
                      >
                        {formatRp(bucket.grandTotal)}
                      </strong>
                    </div>

                    {hasArrears && (
                      <div className="mt-1 flex justify-between font-mono text-[10.5px] text-ink-secondary tabular-nums">
                        <span>Pokok: {formatRp(bucket.principalTotal)}</span>
                        <span>Denda: {formatRp(bucket.lateFeeTotal)}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded border border-hairline-strong bg-alabaster p-3.5 font-mono text-xs tabular-nums">
            <div className="flex justify-between text-ink-secondary">
              <span>Total Pokok Menunggak:</span>
              <strong>{formatRp(receivablesAging.summary.totalPrincipalOverdue)}</strong>
            </div>
            <div className="mt-1 flex justify-between text-terracotta">
              <span>Akumulasi Denda Berjalan:</span>
              <strong>{formatRp(receivablesAging.summary.totalAccruedLateFees)}</strong>
            </div>
            <div className="mt-2 flex justify-between border-t border-hairline pt-2 text-sm font-bold text-ink">
              <span>Total Tertagih:</span>
              <span>{formatRp(receivablesAging.summary.totalCollectibleOverdue)}</span>
            </div>
          </div>
        </div>

        {/* Kalender / Daftar Urutan Jatuh Tempo Terdekat */}
        <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div>
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                KALENDER &amp; PRIORITAS PENAGIHAN
              </span>
              <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                Urutan Jatuh Tempo Terdekat ({receivablesAging.upcomingSchedule.length} Kamar Terisi)
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded border border-hairline bg-alabaster px-2.5 py-1 font-mono text-[11px] text-ink-secondary">
              <CalendarClock className="h-3.5 w-3.5 text-emerald-forest" />
              Diurutkan dari jatuh tempo paling awal
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                  <th className="px-3 py-2.5">Kamar &amp; Penghuni</th>
                  <th className="px-3 py-2.5">Jatuh Tempo &amp; Status</th>
                  <th className="px-3 py-2.5 text-right">Pokok + Denda</th>
                  <th className="px-3 py-2.5 text-right">Aksi Penagihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {receivablesAging.upcomingSchedule.map((room) => {
                  const b = room.billing;
                  const badge = getPaymentBadge(b);
                  const isOverdue = b.paymentStatus === 'Menunggak';
                  const principalShow = room.monthlyRate;
                  const totalShow = principalShow + b.accruedLateFee;

                  return (
                    <tr key={room.id} className="hover:bg-alabaster/60">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                            {room.roomNumber}
                          </span>
                          <div>
                            <div className="font-semibold text-ink">{room.activeTenant.name}</div>
                            <div className="font-mono text-[10.5px] text-ink-muted">
                              {room.activeTenant.phone}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="font-mono text-xs font-semibold text-ink">{b.dueDate}</div>
                        {badge && (
                          <span
                            className={`mt-1 inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        <div className="font-semibold text-ink">{formatRp(totalShow)}</div>
                        <div className="text-[10.5px] text-ink-muted">
                          Pokok {formatRp(principalShow)}
                          {b.accruedLateFee > 0 && (
                            <span className="text-terracotta">
                              {' '}
                              + Denda {formatRp(b.accruedLateFee)}
                            </span>
                          )}
                        </div>
                        {isOverdue && b.assessedLateFee > 0 && (
                          <span className="inline-block text-[10px] font-semibold text-emerald-forest">
                            ✓ Denda diakui akrual (102/402)
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {isOverdue && b.unassessedLateFee > 0 && (
                            <button
                              type="button"
                              onClick={() => assessLateFee(room.id)}
                              className="inline-flex items-center gap-1 rounded border border-terracotta-border bg-terracotta-soft px-2 py-1.5 font-mono text-[10.5px] font-semibold text-terracotta transition hover:bg-terracotta hover:text-white"
                              title="Akui denda secara akrual ke Piutang (102) & Pendapatan Denda (402)"
                            >
                              <FileSpreadsheet className="h-3 w-3" />
                              Akui Denda
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => onCopyWhatsAppReminder(room)}
                            className="inline-flex items-center gap-1 rounded border border-hairline-strong bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink transition hover:border-ink"
                          >
                            <Copy className="h-3 w-3" />
                            Salin Pengingat WA
                          </button>

                          <button
                            type="button"
                            onClick={() => openPaymentModal(room)}
                            className="inline-flex items-center gap-1 rounded bg-emerald-forest px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-hover"
                          >
                            <CreditCard className="h-3 w-3" />
                            Catat Bayar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ====================================================================
          3. FORMS GRID: CHECK-IN, CHECK-OUT, EXPENSE + FAIR BILL SPLIT
         ==================================================================== */}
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
                  step={1}
                  value={checkInForm.depositAmount}
                  onChange={(e) =>
                    setCheckInForm((f) => ({ ...f, depositAmount: Number(e.target.value) }))
                  }
                  className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Tarif Denda Keterlambatan (Rp / Hari)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={checkInForm.lateFeePerDay}
                onChange={(e) =>
                  setCheckInForm((f) => ({ ...f, lateFeePerDay: Number(e.target.value) }))
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-xs text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            {/* Auto Journal Preview */}
            <div className="rounded border border-hairline bg-alabaster p-3 font-mono text-[11px] tabular-nums">
              <div className="mb-1 font-semibold text-ink-muted">PRATINJAU JURNAL OTOMATIS:</div>
              <div className="flex items-baseline justify-between gap-2 text-ink">
                <span>Dr 101 Kas</span>
                <strong className="shrink-0 whitespace-nowrap">
                  {formatRp(checkInPreview.totalCash)}
                </strong>
              </div>
              <div className="flex items-baseline justify-between gap-2 pl-3 text-emerald-forest">
                <span>Cr {checkInPreview.creditAccount}</span>
                <span className="shrink-0 whitespace-nowrap">
                  {formatRp(checkInPreview.rentTotal)}
                </span>
              </div>
              {checkInPreview.deposit > 0 && (
                <div className="flex items-baseline justify-between gap-2 pl-3 text-emerald-forest">
                  <span>Cr 201 Utang Deposit</span>
                  <span className="shrink-0 whitespace-nowrap">
                    {formatRp(checkInPreview.deposit)}
                  </span>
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

        {/* Form 2: Launcher Modal Check-Out & Rekonsiliasi Deposit (Tahap 2) */}
        <div className="flex flex-col justify-between rounded-md border border-hairline bg-white p-5">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <LogOut className="h-4 w-4 text-terracotta" />
              <h3 className="font-display text-base font-bold text-ink">
                Check-Out &amp; Rekonsiliasi Deposit
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-ink-secondary">
              Pilih kamar terisi untuk membuka modal rekonsiliasi deposit (Akun 201), rincian potongan kerusakan/kebersihan, offset tunggakan, dan pratinjau jurnal majemuk otomatis.
            </p>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-secondary">
                Pilih Kamar &amp; Penghuni Aktif
              </label>
              <select
                value={selectedLauncherRoom?.id || ''}
                onChange={(e) => setSelectedCheckoutLauncherRoomId(e.target.value)}
                disabled={occupiedRooms.length === 0}
                className="w-full rounded border border-hairline-strong bg-white px-3 py-2 font-mono text-xs text-ink focus:border-emerald-forest focus:outline-none"
              >
                {occupiedRooms.length === 0 ? (
                  <option value="">Tidak ada kamar terisi</option>
                ) : (
                  occupiedRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} — {r.activeTenant.name} (Deposit {formatRp(r.depositAmount)})
                    </option>
                  ))
                )}
              </select>
            </div>

            {selectedLauncherRoom && (
              <div className="space-y-1.5 rounded border border-hairline bg-alabaster p-3.5 font-mono text-[11px] tabular-nums">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Saldo Deposit (Akun 201):</span>
                  <strong className="text-emerald-forest">
                    {formatRp(selectedLauncherRoom.depositAmount)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Status Sewa:</span>
                  <strong
                    className={
                      selectedLauncherRoom.billing?.paymentStatus === 'Menunggak'
                        ? 'text-terracotta'
                        : 'text-ink'
                    }
                  >
                    {selectedLauncherRoom.billing?.paymentStatus === 'Menunggak'
                      ? `Menunggak ${selectedLauncherRoom.billing.daysOverdue} hari`
                      : selectedLauncherRoom.billing?.paymentStatus || 'Lunas'}
                  </strong>
                </div>
                {selectedLauncherRoom.billing?.totalAmountDue > 0 && (
                  <div className="flex justify-between text-terracotta">
                    <span>Tunggakan + Est. Denda:</span>
                    <strong>{formatRp(selectedLauncherRoom.billing.totalAmountDue)}</strong>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!selectedLauncherRoom}
            onClick={() => selectedLauncherRoom && setCheckoutModalRoomId(selectedLauncherRoom.id)}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded border border-ink bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-ink/90 disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Buka Modal Rekonsiliasi &amp; Checkout
          </button>
        </div>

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
                step={1}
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

      {/* ====================================================================
          4. DAFTAR PENGHUNI AKTIF LENGKAP
         ==================================================================== */}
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
                <th className="px-3 py-2.5">Jatuh Tempo</th>
                <th className="px-3 py-2.5 text-right">Sisa Sewa Muka</th>
                <th className="px-3 py-2.5 text-right">Deposit (201)</th>
                <th className="px-3 py-2.5 text-center">Status Bayar</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {activeTenants.map((t) => {
                const roomObj = rooms.find((r) => r.id === t.roomId);
                const badge = getPaymentBadge(roomObj?.billing);
                return (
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
                    <td className="px-3 py-2.5 font-mono font-semibold text-ink">
                      {t.dueDate || '—'}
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
                      {formatRp(t.depositAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {badge && (
                        <span
                          className={`inline-block rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => roomObj && setCheckoutModalRoomId(roomObj.id)}
                        className="rounded border border-ink bg-white px-2.5 py-1 text-[11px] font-semibold text-ink transition hover:bg-ink hover:text-white"
                      >
                        Checkout
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ====================================================================
          4B. RIWAYAT CHECKOUT & AUDIT REKONSILIASI DEPOSIT (`checkoutHistory`)
         ==================================================================== */}
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-ink" />
            <h3 className="font-display text-base font-bold text-ink">
              Riwayat Checkout &amp; Audit Rekonsiliasi Deposit ({checkoutHistory.length})
            </h3>
          </div>
          <span className="font-mono text-[11px] text-ink-muted">
            Tersimpan persisten di localStorage • Audit Akun 201
          </span>
        </div>

        {checkoutHistory.length === 0 ? (
          <div className="rounded border border-dashed border-hairline-strong bg-alabaster px-4 py-5 text-center text-xs text-ink-muted">
            Belum ada riwayat checkout penghuni. Klik tombol <strong>Checkout</strong> pada salah satu kamar terisi untuk menguji rekonsiliasi deposit &amp; jurnal majemuk otomatis.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                  <th className="px-3 py-2.5">Tgl Keluar</th>
                  <th className="px-3 py-2.5">Kamar &amp; Penghuni</th>
                  <th className="px-3 py-2.5 text-right">Deposit Awal</th>
                  <th className="px-3 py-2.5 text-right">Potongan &amp; Tunggakan</th>
                  <th className="px-3 py-2.5 text-right">Penyelesaian Kas (101)</th>
                  <th className="px-3 py-2.5">Catatan Kondisi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {checkoutHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-alabaster/60">
                    <td className="px-3 py-2.5 font-mono text-ink-secondary">
                      {item.checkoutDate}
                      {item.journalId && (
                        <span className="block text-[10px] text-ink-muted">
                          #JRN-{String(item.journalId).padStart(4, '0')}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="mr-1.5 rounded bg-ink px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-white">
                        {item.roomNumber}
                      </span>
                      <strong className="text-ink">{item.tenantName}</strong>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatRp(item.depositAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-terracotta">
                      <div>Potongan: {formatRp(item.totalDeductions)}</div>
                      {item.unpaidRentSettlement > 0 && (
                        <div className="text-[10.5px]">
                          Tunggakan: {formatRp(item.unpaidRentSettlement)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                      {item.extraCashCollected > 0 ? (
                        <span className="text-terracotta">
                          +Bayar {formatRp(item.extraCashCollected)}
                        </span>
                      ) : (
                        <span className="text-emerald-forest">
                          Refund {formatRp(item.netRefund)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-ink-secondary">
                      {item.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ====================================================================
          6. MODAL CHECKOUT & REKONSILIASI DEPOSIT (TAHAP 2)
         ==================================================================== */}
      {checkoutModalRoom && (
        <CheckoutReconciliationModal
          room={checkoutModalRoom}
          onClose={() => setCheckoutModalRoomId(null)}
          onConfirm={onConfirmCheckout}
        />
      )}

      {/* ====================================================================
          5. MODAL KONFIRMASI PEMBAYARAN SEWA & DENDA (CATAT BAYAR)
         ==================================================================== */}
      {paymentModalRoom && paymentModalPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="paymentModalTitle"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-lg border border-ink bg-white">
            <div className="flex items-start justify-between gap-3 border-b border-hairline bg-alabaster px-5 py-4">
              <div>
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                  KONFIRMASI PEMBAYARAN SEWA &amp; POSTING JURNAL
                </span>
                <h3 id="paymentModalTitle" className="mt-0.5 font-display text-lg font-bold text-ink">
                  Kamar {paymentModalRoom.roomNumber} — {paymentModalRoom.activeTenant?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closePaymentModal}
                className="rounded border border-hairline-strong bg-white p-1.5 text-ink-secondary hover:text-ink"
                aria-label="Tutup modal pembayaran"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3 rounded border border-hairline bg-alabaster p-3.5 font-mono text-xs tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-ink-muted">Jatuh Tempo Saat Ini</span>
                  <strong className="text-ink">{paymentModalRoom.billing.dueDate}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-ink-muted">Status Keterlambatan</span>
                  <strong
                    className={
                      paymentModalPreview.daysOverdue > 0
                        ? 'text-terracotta'
                        : 'text-emerald-forest'
                    }
                  >
                    {paymentModalPreview.daysOverdue > 0
                      ? `Menunggak ${paymentModalPreview.daysOverdue} hari`
                      : paymentModalRoom.billing.paymentStatus}
                  </strong>
                </div>
              </div>

              {/* Rincian Pokok & Opsi Denda */}
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-mono tabular-nums">
                  <span className="text-ink-secondary">Pokok Sewa Bulanan</span>
                  <strong className="text-sm text-ink">{formatRp(paymentModalPreview.principal)}</strong>
                </div>

                {paymentModalPreview.daysOverdue > 0 && (
                  <div className="space-y-2.5 rounded border border-terracotta-border bg-terracotta-soft/50 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                        <input
                          type="checkbox"
                          checked={includeLateFee}
                          onChange={(e) => setIncludeLateFee(e.target.checked)}
                          className="h-4 w-4 accent-emerald-forest"
                        />
                        Sertakan Denda Keterlambatan ({paymentModalPreview.daysOverdue} hari)
                      </label>
                      <strong className="font-mono text-terracotta tabular-nums">
                        {formatRp(paymentModalPreview.lateFeeToCharge)}
                      </strong>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                      <span>Tarif denda per hari (dapat disesuaikan):</span>
                      <div className="inline-flex items-center gap-1 rounded border border-hairline-strong bg-white px-2 py-1 font-mono">
                        <span>Rp</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={customLateFeePerDay}
                          onChange={(e) => setCustomLateFeePerDay(Number(e.target.value) || 0)}
                          className="w-20 bg-transparent text-right font-semibold text-ink tabular-nums focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between rounded border border-emerald-border bg-emerald-soft px-3.5 py-2.5 font-mono text-sm font-bold text-emerald-forest tabular-nums">
                  <span>TOTAL DITERIMA (KAS 101)</span>
                  <span>{formatRp(paymentModalPreview.totalCash)}</span>
                </div>
              </div>

              {/* Pratinjau Ayat Jurnal Otomatis */}
              <div className="rounded border border-hairline bg-alabaster p-3.5 font-mono text-[11px] tabular-nums">
                <div className="mb-1.5 font-semibold text-ink-muted">
                  PRATINJAU JURNAL OTOMATIS (PUSAT AKUNTANSI):
                </div>
                <div className="flex justify-between text-ink">
                  <span>Dr 101 Kas</span>
                  <strong>{formatRp(paymentModalPreview.totalCash)}</strong>
                </div>
                {paymentModalPreview.credit102 > 0 && (
                  <div className="flex justify-between pl-3 text-emerald-forest">
                    <span>Cr 102 Piutang Sewa Penghuni</span>
                    <span>{formatRp(paymentModalPreview.credit102)}</span>
                  </div>
                )}
                {paymentModalPreview.credit401 > 0 && (
                  <div className="flex justify-between pl-3 text-emerald-forest">
                    <span>Cr 401 Pendapatan Sewa Kamar</span>
                    <span>{formatRp(paymentModalPreview.credit401)}</span>
                  </div>
                )}
                {paymentModalPreview.credit402 > 0 && (
                  <div className="flex justify-between pl-3 text-emerald-forest">
                    <span>Cr 402 Pendapatan Denda &amp; Utilitas</span>
                    <span>{formatRp(paymentModalPreview.credit402)}</span>
                  </div>
                )}
                {paymentModalPreview.waivedAssessedLateFee > 0 && (
                  <div className="mt-1.5 border-t border-dashed border-hairline pt-1.5 text-terracotta">
                    + Jurnal Pembalik Waiver Denda: Dr 402 / Cr 102 (
                    {formatRp(paymentModalPreview.waivedAssessedLateFee)})
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-hairline bg-alabaster px-5 py-3.5">
              <button
                type="button"
                onClick={closePaymentModal}
                className="rounded border border-hairline-strong bg-white px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={onConfirmRentPayment}
                className="inline-flex items-center gap-1.5 rounded bg-emerald-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-hover"
              >
                <CheckCircle2 className="h-4 w-4" />
                Konfirmasi Bayar &amp; Posting Jurnal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
