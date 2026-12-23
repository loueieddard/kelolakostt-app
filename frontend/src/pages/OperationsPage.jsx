import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  LogOut,
  Receipt,
  AlertTriangle,
  Users,
  Calculator,
  Loader2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Clock,
  FileSpreadsheet,
  History,
  Settings2,
  ChevronDown,
  FileCheck2,
  MessageSquareMore,
  Pencil,
  Printer,
  ExternalLink,
  Tag,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import AddRoomModal from '../components/AddRoomModal';
import CheckoutReconciliationModal from '../components/CheckoutReconciliationModal';
import CheckoutHandoverPrintModal from '../components/CheckoutHandoverPrintModal';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import RoomEditorModal from '../components/RoomEditorModal';
import IconBadge from '../components/IconBadge';
import {
  buildWhatsAppReminderMessage,
  calculateFlexibleLateFee,
  DEFAULT_LATE_FEE_PER_DAY,
  getRecommendedWaLevel,
} from '../engine/kostEngine';
import { formatRp, formatDateId } from '../utils/formatters';

const WA_TEMPLATE_LEVELS = [
  {
    level: 1,
    shortLabel: 'Level 1 — Pengingat Ramah',
    subtitle: 'H-3 s/d Masa Tenggang (Sopan, tanpa tekanan denda)',
    toneClass: 'text-emerald-forest',
  },
  {
    level: 2,
    shortLabel: 'Level 2 — Teguran Jatuh Tempo',
    subtitle: 'Telat > Masa Tenggang (Tegas, rincian denda berjalan)',
    toneClass: 'text-amber-800',
  },
  {
    level: 3,
    shortLabel: 'Level 3 — Peringatan Terakhir',
    subtitle: 'Tunggakan Berat > 14 Hari (Denda maks & evaluasi sewa)',
    toneClass: 'text-terracotta',
  },
];

function getPaymentBadge(billing) {
  if (!billing) return null;
  if (billing.paymentStatus === 'Menunggak (Masa Tenggang)') {
    return {
      label: `Menunggak ${billing.daysOverdue} Hr (Masa Tenggang)`,
      className: 'border-amber-400 bg-amber-50 text-amber-900',
    };
  }
  if (billing.paymentStatus === 'Menunggak') {
    return {
      label: `Menunggak ${billing.daysOverdue} Hari${billing.isMaxCapped ? ' (Maks)' : ''}`,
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

export default function OperationsPage({
  autoOpenAddRoom = false,
  onConsumeAutoOpenAddRoom,
}) {
  const {
    rooms,
    tenants,
    receivablesAging,
    kostProfile,
    lateFeePolicy,
    paymentReceipts,
    checkoutHistory,
    roomPriceHistory,
    lastFairBillSplit,
    activeAction,
    addRoom,
    addBulkRooms,
    deleteRoom,
    updateRoomSpec,
    handleCheckIn,
    processRoomCheckout,
    markCheckoutRefundTransferred,
    handleRecordExpense,
    recordRentPayment,
    assessLateFee,
    updateLateFeePolicy,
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

  // Panel / Popover Pengaturan Kebijakan Denda Fleksibel
  const [isPolicyOpen, setIsPolicyOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState(() => ({
    gracePeriodDays: lateFeePolicy.gracePeriodDays,
    dailyFeeAmount: lateFeePolicy.dailyFeeAmount,
    maxFeePercentage: lateFeePolicy.maxFeePercentage,
  }));

  useEffect(() => {
    setPolicyForm({
      gracePeriodDays: lateFeePolicy.gracePeriodDays,
      dailyFeeAmount: lateFeePolicy.dailyFeeAmount,
      maxFeePercentage: lateFeePolicy.maxFeePercentage,
    });
  }, [lateFeePolicy]);

  // Dropdown 3-Level WhatsApp Reminder state (`card-4`, `table-6`, atau null)
  const [openWaDropdownKey, setOpenWaDropdownKey] = useState(null);

  // Close WA dropdown when clicking outside
  useEffect(() => {
    if (!openWaDropdownKey) return undefined;
    const closeMenu = () => setOpenWaDropdownKey(null);
    document.addEventListener('click', closeMenu);
    return () => document.removeEventListener('click', closeMenu);
  }, [openWaDropdownKey]);

  // Payment Confirmation Modal State
  const [paymentModalRoomId, setPaymentModalRoomId] = useState(null);
  const [includeLateFee, setIncludeLateFee] = useState(true);
  const [customLateFeePerDay, setCustomLateFeePerDay] = useState(lateFeePolicy.dailyFeeAmount);
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');

  // Official Digital Payment Receipt Modal State
  const [activeReceiptId, setActiveReceiptId] = useState(null);
  const activeReceipt = useMemo(
    () => paymentReceipts.find((r) => r.id === activeReceiptId) || null,
    [paymentReceipts, activeReceiptId]
  );

  // Checkout & Deposit Reconciliation Modal State (Tahap 2 + Paket B)
  const [checkoutModalRoomId, setCheckoutModalRoomId] = useState(null);
  const [handoverPrintEntry, setHandoverPrintEntry] = useState(null);

  // Room Specification & Pricing Editor Modal State + Add Room Modal State
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);

  useEffect(() => {
    if (!autoOpenAddRoom) return;
    setIsAddRoomModalOpen(true);
    if (onConsumeAutoOpenAddRoom) {
      onConsumeAutoOpenAddRoom();
    }
  }, [autoOpenAddRoom, onConsumeAutoOpenAddRoom]);

  const paymentModalRoom = useMemo(
    () => rooms.find((r) => r.id === paymentModalRoomId) || null,
    [rooms, paymentModalRoomId]
  );

  const checkoutModalRoom = useMemo(
    () => rooms.find((r) => r.id === checkoutModalRoomId) || null,
    [rooms, checkoutModalRoomId]
  );

  const editingRoom = useMemo(
    () => rooms.find((r) => r.id === editingRoomId) || null,
    [rooms, editingRoomId]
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

  // Check-Out Launcher State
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

  useEffect(() => {
    if (!selectedCheckInRoom) return;
    setCheckInForm((prev) => ({
      ...prev,
      depositAmount: selectedCheckInRoom.standardDeposit ?? prev.depositAmount,
    }));
  }, [selectedCheckInRoom?.id, selectedCheckInRoom?.standardDeposit]);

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

  // Modal Payment Preview (live accounting preview using flexible late fee policy)
  const paymentModalPreview = useMemo(() => {
    if (!paymentModalRoom || !paymentModalRoom.billing) return null;
    const b = paymentModalRoom.billing;
    const principal = Math.round(
      Number(paymentModalRoom.contractMonthlyRate || paymentModalRoom.monthlyRate || 0)
    );
    const daysOverdue = b.daysOverdue || 0;
    const feeCalc = calculateFlexibleLateFee(
      daysOverdue,
      principal,
      lateFeePolicy,
      customLateFeePerDay
    );
    const computedLateFee = feeCalc.isInGracePeriod
      ? Math.max(0, b.assessedLateFee || 0)
      : Math.max(feeCalc.calculatedLateFee, b.assessedLateFee || 0);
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
      isInGracePeriod: feeCalc.isInGracePeriod,
      chargeableDays: feeCalc.chargeableDays,
      isMaxCapped: feeCalc.isMaxCapped,
      maxCap: feeCalc.maxCap,
      computedLateFee,
      lateFeeToCharge,
      totalCash: principal + lateFeeToCharge,
      credit102: principalCredit102 + lateFeeCredit102,
      credit401: principalCredit401,
      credit402: lateFeeCredit402,
      waivedAssessedLateFee: !includeLateFee ? b.assessedLateFee || 0 : 0,
    };
  }, [paymentModalRoom, includeLateFee, customLateFeePerDay, lateFeePolicy]);

  const openPaymentModal = (room) => {
    setPaymentModalRoomId(room.id);
    setIncludeLateFee(true);
    setCustomLateFeePerDay(lateFeePolicy.dailyFeeAmount);
    setPaymentMethod('Transfer Bank');
  };

  const closePaymentModal = () => {
    setPaymentModalRoomId(null);
  };

  const onConfirmRentPayment = () => {
    if (!paymentModalRoom) return;
    const res = recordRentPayment(
      paymentModalRoom.id,
      includeLateFee,
      Number(customLateFeePerDay),
      paymentMethod
    );
    if (res.ok) {
      closePaymentModal();
      if (res.receipt) {
        setActiveReceiptId(res.receipt.id);
      }
    }
  };

  const onSavePolicy = (e) => {
    e.preventDefault();
    const res = updateLateFeePolicy({
      gracePeriodDays: Number(policyForm.gracePeriodDays),
      dailyFeeAmount: Number(policyForm.dailyFeeAmount),
      maxFeePercentage: Number(policyForm.maxFeePercentage),
    });
    if (res.ok) {
      setIsPolicyOpen(false);
    }
  };

  const onCopyTieredWhatsApp = async (room, level) => {
    const message = buildWhatsAppReminderMessage(room, level, lateFeePolicy, kostProfile);
    if (!message) return;
    const levelInfo = WA_TEMPLATE_LEVELS.find((l) => l.level === level);
    try {
      await copyTextToClipboard(message);
      setOpenWaDropdownKey(null);
      showToast(
        'success',
        `Pesan tagihan WhatsApp (${levelInfo?.shortLabel || `Level ${level}`}) untuk ${room.roomNumber} berhasil disalin.`
      );
    } catch {
      showToast('error', 'Gagal menyalin pesan WhatsApp ke clipboard browser.');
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

  const onSaveRoomSpecs = (roomId, specData) => {
    const res = updateRoomSpec(roomId, specData);
    if (res.ok) {
      setEditingRoomId(null);
    }
  };

  const onClickDeleteRoom = (room) => {
    if (room.status === 'OCCUPIED') {
      // Tetap panggil deleteRoom agar pesan peringatan resmi muncul di toast
      deleteRoom(room.id);
      return;
    }
    const ok = window.confirm(
      `Hapus unit kamar ${room.roomNumber} (${room.type}) dari daftar kamar ${kostProfile?.kostName || 'kos'}?`
    );
    if (ok) {
      deleteRoom(room.id);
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
    <div>
      {/* Main Interactive Operations Content (Hidden during Kuitansi / Berita Acara PDF Print) */}
      <div className={activeReceipt || handoverPrintEntry ? 'space-y-6 print:hidden' : 'space-y-6'}>
        {/* ==================================================================
            1. PETA UNIT KAMAR DINAMIS, SETUP AWAL, STATUS BAYAR & UNIT ECONOMICS
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
            <div className="group flex items-center gap-3.5">
              <IconBadge icon={Users} tone="sage" size="lg" />
              <div>
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  SETUP AWAL / KELOLA UNIT KAMAR • PETA OKUPANSI &amp; UNIT ECONOMICS
                </span>
                <h2 className="mt-0.5 font-display text-xl font-bold text-ink tabular-nums">
                  Status {rooms.length} Kamar Kos ({rooms.filter((r) => r.status === 'OCCUPIED').length}/
                  {rooms.length} Terisi)
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap gap-3 font-mono text-[11px] text-ink-secondary tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2.5 w-2.5 rounded-sm bg-emerald-forest" /> Lunas (
                  {receivablesAging.summary.totalPaidCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> H-3 Jatuh Tempo (
                  {receivablesAging.summary.totalApproachingCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2.5 w-2.5 rounded-sm bg-rose-600" /> Menunggak (
                  {receivablesAging.summary.totalOverdueCount})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <i className="h-2.5 w-2.5 rounded-sm border border-hairline-strong bg-alabaster" /> Kosong (
                  {availableRooms.length})
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsAddRoomModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
              >
                <Plus strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                + Tambah Kamar
              </button>
            </div>
          </div>

          {rooms.length === 0 ? (
            <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[12px] bg-[#f4f2f0] p-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-4 text-left">
                <IconBadge icon={Plus} tone="property" size="md" />
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">DAFTAR UNIT KAMAR KOSONG</p>
                  <h3 className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]">
                    Belum ada unit kamar di {kostProfile?.kostName || 'kos Anda'}
                  </h3>
                  <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#6d6c6b]">
                    Tambahkan 1 kamar atau beberapa kamar sekaligus untuk mulai mencatat penghuni,
                    jatuh tempo sewa, dan pembukuan akrual.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddRoomModalOpen(true)}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] bg-[#e4f222] px-5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
              >
                <Plus strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>+ Tambah Kamar Pertama Anda</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {rooms.map((room) => {
              const occupied = room.status === 'OCCUPIED';
              const vampire = room.unitEconomics?.isVampireRoomWarning;
              const billing = room.billing;
              const badge = getPaymentBadge(billing);
              const isOverdue = Boolean(billing?.isOverdue);
              const isInGrace = Boolean(billing?.isInGracePeriod);
              const isApproaching = billing?.paymentStatus === 'Mendekati Jatuh Tempo';
              const isSelectedVacant =
                !occupied && String(selectedCheckInRoom?.id) === String(room.id);
              const cardWaKey = `card-${room.id}`;
              const recommendedLevel = getRecommendedWaLevel(billing);

              const borderTone = !occupied
                ? isSelectedVacant
                  ? 'cursor-pointer border-emerald-forest border-t-4 border-t-emerald-forest bg-emerald-soft/40 ring-1 ring-emerald-forest'
                  : 'cursor-pointer border-hairline border-t-4 border-t-hairline-strong bg-alabaster/70 hover:border-ink'
                : isOverdue && !isInGrace
                ? 'border-terracotta-border border-t-4 border-t-terracotta bg-terracotta-soft/40'
                : isOverdue && isInGrace
                ? 'border-amber-400 border-t-4 border-t-amber-600 bg-amber-50/45'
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
                  className={`flex flex-col justify-between rounded-xl border p-3.5 shadow-sm transition-all duration-200 hover:shadow-md ${borderTone}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-sm font-bold text-ink">{room.roomNumber}</span>
                      <div className="flex items-center gap-1">
                        <span className="max-w-[90px] truncate rounded border border-hairline bg-white px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-ink-secondary">
                          {room.type}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingRoomId(room.id);
                          }}
                          title={`Edit Tipe & Harga ${room.roomNumber}`}
                          aria-label={`Edit Tipe & Harga ${room.roomNumber}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded border border-hairline-strong bg-white text-ink-secondary transition hover:border-ink hover:text-ink"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClickDeleteRoom(room);
                          }}
                          title={
                            occupied
                              ? `Kamar ${room.roomNumber} terisi — Checkout dulu sebelum menghapus`
                              : `Hapus kamar ${room.roomNumber}`
                          }
                          aria-label={`Hapus kamar ${room.roomNumber}`}
                          className={`inline-flex h-6 w-6 items-center justify-center rounded border transition ${
                            occupied
                              ? 'border-hairline bg-alabaster/70 text-ink-muted/60 hover:border-terracotta-border hover:text-terracotta'
                              : 'border-hairline-strong bg-white text-ink-secondary hover:border-terracotta hover:text-terracotta'
                          }`}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-1.5 truncate text-xs font-semibold text-ink">
                      {room.activeTenant ? room.activeTenant.name : 'Tersedia (Kosong)'}
                    </p>

                    {Array.isArray(room.facilities) && room.facilities.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {room.facilities.slice(0, 3).map((fac) => (
                          <span
                            key={fac}
                            className="rounded bg-alabaster px-1.5 py-0.5 font-mono text-[9px] text-ink-secondary"
                          >
                            {fac}
                          </span>
                        ))}
                        {room.facilities.length > 3 && (
                          <span className="rounded bg-alabaster px-1.5 py-0.5 font-mono text-[9px] text-ink-muted">
                            +{room.facilities.length - 3}
                          </span>
                        )}
                      </div>
                    )}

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
                      <span className="text-ink-muted">Tarif Std:</span>
                      <span className="font-semibold text-ink">{formatRp(room.baseRent ?? room.monthlyRate)}</span>
                    </div>

                    {occupied &&
                      room.contractMonthlyRate &&
                      room.contractMonthlyRate !== (room.baseRent ?? room.monthlyRate) && (
                        <div className="flex justify-between text-[10px] text-amber-800">
                          <span>Kontrak Aktif:</span>
                          <span className="font-bold">{formatRp(room.contractMonthlyRate)}</span>
                        </div>
                      )}

                    {isOverdue && billing && (
                      <div className="flex justify-between text-terracotta">
                        <span>Est. Denda:</span>
                        <span className="font-bold">
                          {billing.isInGracePeriod
                            ? 'Rp 0 (Tenggang)'
                            : `+${formatRp(billing.accruedLateFee)}`}
                        </span>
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

                    {/* Quick Actions on Occupied Rooms (Bayar / 3-Level WA / Checkout) */}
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
                              className="relative flex-1 rounded-[6px] bg-[#e4f222] px-2 py-1.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                            >
                              Catat Bayar
                              {isOverdue && (
                                <span className="absolute -right-1 -top-1 inline-flex h-2 w-2 rounded-[2px] bg-[#0c0a08]" />
                              )}
                            </button>

                            <div
                              className="relative"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenWaDropdownKey((prev) =>
                                    prev === cardWaKey ? null : cardWaKey
                                  )
                                }
                                title="Pilih Template Pengingat WhatsApp (3 Level)"
                                className="inline-flex items-center gap-0.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-2 py-1.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                              >
                                WA <ChevronDown className="h-2.5 w-2.5" aria-hidden="true" />
                              </button>

                              {openWaDropdownKey === cardWaKey && (
                                <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded-md border border-ink bg-white p-1.5 font-sans shadow-lg">
                                  <div className="border-b border-hairline px-2 py-1 font-mono text-[9.5px] font-bold uppercase text-ink-muted">
                                    Pilih Level Pesan WA ({room.roomNumber})
                                  </div>
                                  {WA_TEMPLATE_LEVELS.map((item) => (
                                    <button
                                      key={item.level}
                                      type="button"
                                      onClick={() => onCopyTieredWhatsApp(room, item.level)}
                                      className="mt-0.5 block w-full rounded px-2 py-1.5 text-left transition hover:bg-alabaster"
                                    >
                                      <div className={`flex items-center justify-between text-[11px] font-bold ${item.toneClass}`}>
                                        <span>{item.shortLabel}</span>
                                        {recommendedLevel === item.level && (
                                          <span className="rounded bg-alabaster px-1 py-0.5 font-mono text-[9px] text-ink">
                                            Saran
                                          </span>
                                        )}
                                      </div>
                                      <span className="block text-[10px] text-ink-muted">
                                        {item.subtitle}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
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

                    {!occupied && (
                      <div className="mt-2 flex gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingRoomId(room.id);
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-hairline-strong bg-white px-2 py-1 text-[10px] font-semibold text-ink transition hover:border-ink"
                        >
                          <Pencil className="h-2.5 w-2.5" />
                          Edit Tipe &amp; Harga
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onClickDeleteRoom(room);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded border border-terracotta-border bg-white px-2 py-1 text-[10px] font-semibold text-terracotta transition hover:bg-terracotta hover:text-white"
                        >
                          <Trash2 className="h-2.5 w-2.5" />
                          Hapus
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </section>

        {/* ==================================================================
            2. PANEL ATAS PENAGIHAN: WIDGET AGING PIUTANG SEJAJAR ATUR KEBIJAKAN DENDA
           ================================================================== */}
        <section className="grid gap-5 md:grid-cols-12">
          {/* Kiri (7 Kolom): Widget Aging Piutang (Umur Tunggakan: 1-7 Hari, 8-30 Hari, > 30 Hari) */}
          <div className="group flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 md:col-span-7">
            <div>
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                <div className="flex items-center gap-3">
                  <IconBadge
                    icon={Clock}
                    tone="danger"
                    size="md"
                    ping={receivablesAging.summary.totalOverdueCount > 0}
                  />
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-rose-700">
                      AGING PIUTANG (UMUR TUNGGAKAN)
                    </span>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                      Ringkasan Tunggakan Sewa
                    </h3>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                {receivablesAging.buckets.map((bucket) => {
                  const hasArrears = bucket.count > 0;
                  return (
                    <div
                      key={bucket.key}
                      className={`rounded border p-3 ${
                        hasArrears
                          ? 'border-terracotta-border bg-terracotta-soft/50'
                          : 'border-hairline bg-alabaster'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-xs font-bold text-ink">{bucket.label}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            hasArrears
                              ? 'bg-terracotta text-white'
                              : 'border border-hairline bg-white text-ink-muted'
                          }`}
                        >
                          {bucket.count} kamar
                        </span>
                      </div>

                      <div className="mt-2 font-mono tabular-nums">
                        <strong
                          className={`block text-sm font-bold ${
                            hasArrears ? 'text-terracotta' : 'text-ink-muted'
                          }`}
                        >
                          {formatRp(bucket.grandTotal)}
                        </strong>
                        <span className="mt-0.5 block text-[10.5px] text-ink-secondary">
                          {bucket.rooms.length > 0
                            ? `Unit: ${bucket.rooms.join(', ')}`
                            : 'Tidak ada tunggakan'}
                        </span>
                      </div>

                      {hasArrears && (
                        <div className="mt-1.5 border-t border-terracotta-border/60 pt-1.5 font-mono text-[10px] text-ink-secondary tabular-nums">
                          <div>Pokok: {formatRp(bucket.principalTotal)}</div>
                          <div>Denda: {formatRp(bucket.lateFeeTotal)}</div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded border border-hairline-strong bg-alabaster px-3.5 py-2.5 font-mono text-xs tabular-nums">
              <div className="text-ink-secondary">
                Pokok Menunggak: <strong className="text-ink">{formatRp(receivablesAging.summary.totalPrincipalOverdue)}</strong>
              </div>
              <div className="text-terracotta">
                Denda Berjalan: <strong>{formatRp(receivablesAging.summary.totalAccruedLateFees)}</strong>
              </div>
              <div className="text-sm font-bold text-ink">
                Total Tertagih: <span>{formatRp(receivablesAging.summary.totalCollectibleOverdue)}</span>
              </div>
            </div>
          </div>

          {/* Kanan (5 Kolom, Sejajar): Panel "Atur Kebijakan Denda" */}
          <div className="group flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 md:col-span-5">
            <div>
              <div className="flex items-start justify-between gap-2 border-b border-slate-200/80 pb-3">
                <div className="flex items-center gap-3">
                  <IconBadge icon={Settings2} tone="analytics" size="md" />
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-amber-700">
                      ATUR KEBIJAKAN DENDA
                    </span>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                      Masa Tenggang &amp; Batas Maksimal
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPolicyOpen((v) => !v)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-transparent px-2.5 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                >
                  <Settings2 strokeWidth={1.75} className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
                  {isPolicyOpen ? 'Ringkas' : 'Ubah Aturan'}
                </button>
              </div>

              <form onSubmit={onSavePolicy} className="mt-3.5 space-y-3 text-xs">
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-secondary">
                      Masa Tenggang [Hari]
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step={1}
                      required
                      value={policyForm.gracePeriodDays}
                      onChange={(e) =>
                        setPolicyForm((f) => ({ ...f, gracePeriodDays: e.target.value }))
                      }
                      className="w-full rounded border border-hairline-strong bg-alabaster/60 px-2.5 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-secondary">
                      Denda / Hari [Rp]
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      required
                      value={policyForm.dailyFeeAmount}
                      onChange={(e) =>
                        setPolicyForm((f) => ({ ...f, dailyFeeAmount: e.target.value }))
                      }
                      className="w-full rounded border border-hairline-strong bg-alabaster/60 px-2.5 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-mono text-[10px] font-semibold uppercase text-ink-secondary">
                      Batas Maks [%]
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      required
                      value={policyForm.maxFeePercentage}
                      onChange={(e) =>
                        setPolicyForm((f) => ({ ...f, maxFeePercentage: e.target.value }))
                      }
                      className="w-full rounded border border-hairline-strong bg-alabaster/60 px-2.5 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                {isPolicyOpen && (
                  <p className="rounded border border-hairline bg-alabaster p-2.5 text-[11px] leading-relaxed text-ink-secondary">
                    Denda dihitung mulai hari ke-<strong>{Number(policyForm.gracePeriodDays) + 1}</strong> setelah jatuh tempo sebesar{' '}
                    <strong className="font-mono">{formatRp(policyForm.dailyFeeAmount)}/hari</strong>, terkunci maksimal{' '}
                    <strong className="font-mono">{policyForm.maxFeePercentage}%</strong> dari tarif sewa kamar bulanan.
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                    Aktif: {lateFeePolicy.gracePeriodDays} hr • {formatRp(lateFeePolicy.dailyFeeAmount)}/hr • Maks {lateFeePolicy.maxFeePercentage}%
                  </span>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                  >
                    Simpan Aturan
                  </button>
                </div>
              </form>
            </div>
          </div>
        </section>

        {/* ==================================================================
            2B. KALENDER & DAFTAR URUTAN JATUH TEMPO TERDEKAT
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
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
                Tenggang {lateFeePolicy.gracePeriodDays} hr • Maks {lateFeePolicy.maxFeePercentage}%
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
                    const isOverdue = Boolean(b.isOverdue);
                    const principalShow = room.monthlyRate;
                    const totalShow = principalShow + b.accruedLateFee;
                    const rowWaKey = `table-${room.id}`;
                    const recommendedLevel = getRecommendedWaLevel(b);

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
                            {b.accruedLateFee > 0 ? (
                              <span className="text-terracotta">
                                {' '}
                                + Denda {formatRp(b.accruedLateFee)}
                                {b.isMaxCapped ? ` (Cap ${b.maxFeePercentage}%)` : ` (${b.chargeableDays} hr)`}
                              </span>
                            ) : b.isInGracePeriod ? (
                              <span className="text-amber-700"> • Denda Rp 0 (Tenggang)</span>
                            ) : null}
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

                            {/* Dropdown Pilihan Cepat 3 Tingkat Pesan WA */}
                            <div
                              className="relative"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenWaDropdownKey((prev) =>
                                    prev === rowWaKey ? null : rowWaKey
                                  )
                                }
                                className="relative inline-flex min-h-[36px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                              >
                                <MessageSquareMore
                                  strokeWidth={1.75}
                                  className="h-3.5 w-3.5 text-[#0c0a08]"
                                  aria-hidden="true"
                                />
                                Pengingat WA
                                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                {isOverdue && (
                                  <span className="absolute -right-1 -top-1 inline-flex h-2 w-2 rounded-[2px] bg-[#0c0a08]" />
                                )}
                              </button>

                              {openWaDropdownKey === rowWaKey && (
                                <div className="absolute right-0 top-full z-30 mt-1 w-64 rounded-md border border-ink bg-white p-1.5 text-left font-sans shadow-lg">
                                  <div className="border-b border-hairline px-2 py-1 font-mono text-[9.5px] font-bold uppercase text-ink-muted">
                                    3 Tingkat Pesan WA — {room.roomNumber}
                                  </div>
                                  {WA_TEMPLATE_LEVELS.map((item) => (
                                    <button
                                      key={item.level}
                                      type="button"
                                      onClick={() => onCopyTieredWhatsApp(room, item.level)}
                                      className="mt-0.5 block w-full rounded px-2.5 py-1.5 text-left transition hover:bg-alabaster"
                                    >
                                      <div className={`flex items-center justify-between text-xs font-bold ${item.toneClass}`}>
                                        <span>{item.shortLabel}</span>
                                        {recommendedLevel === item.level && (
                                          <span className="rounded border border-hairline bg-alabaster px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-ink">
                                            Disarankan
                                          </span>
                                        )}
                                      </div>
                                      <span className="block text-[10.5px] text-ink-muted">
                                        {item.subtitle}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openPaymentModal(room)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                            >
                              <CreditCard strokeWidth={1.75} className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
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
        </section>

        {/* ==================================================================
            3. FORMS GRID: CHECK-IN, CHECK-OUT, EXPENSE + FAIR BILL SPLIT
           ================================================================== */}
        <section className="grid gap-5 lg:grid-cols-3">
          {/* Form 1: Check-In & Jurnal Akrual Otomatis */}
          <form
            onSubmit={onSubmitCheckIn}
            className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5"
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
                        selectedLauncherRoom.billing?.isOverdue
                          ? 'text-terracotta'
                          : 'text-ink'
                      }
                    >
                      {selectedLauncherRoom.billing?.isOverdue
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
            className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5"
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

        {/* ==================================================================
            4. RIWAYAT PEMBAYARAN SEWA & KUITANSI DIGITAL OTOMATIS (`paymentReceipts`)
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="group flex items-center gap-3">
              <IconBadge icon={FileCheck2} tone="finance" size="md" />
              <h3 className="font-display text-base font-bold text-ink">
                Riwayat Pembayaran Sewa &amp; Kuitansi Digital ({paymentReceipts.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Otomatis diterbitkan setiap Catat Bayar • Siap Kirim WA &amp; Cetak PDF
            </span>
          </div>

          {paymentReceipts.length === 0 ? (
            <div className="rounded border border-dashed border-hairline-strong bg-alabaster px-4 py-5 text-center text-xs text-ink-muted">
              Belum ada kuitansi pembayaran tercatat.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                    <th className="px-3 py-2.5">No. Kuitansi</th>
                    <th className="px-3 py-2.5">Tgl Bayar</th>
                    <th className="px-3 py-2.5">Kamar &amp; Penyewa</th>
                    <th className="px-3 py-2.5">Periode Tagihan</th>
                    <th className="px-3 py-2.5 text-right">Pokok + Denda</th>
                    <th className="px-3 py-2.5 text-right">Total Lunas</th>
                    <th className="px-3 py-2.5 text-right">Dokumen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {paymentReceipts.map((rcp) => (
                    <tr key={rcp.id} className="hover:bg-alabaster/60">
                      <td className="px-3 py-2.5 font-mono font-bold text-ink">
                        {rcp.receiptNumber}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-ink-secondary">
                        {rcp.paymentDate}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="mr-1.5 rounded bg-ink px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-white">
                          {rcp.roomNumber}
                        </span>
                        <strong className="text-ink">{rcp.tenantName}</strong>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-ink-secondary">
                        {rcp.billingPeriod}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-[11px] tabular-nums text-ink-secondary">
                        {formatRp(rcp.baseRentAmount)}
                        {Number(rcp.lateFeePaid) > 0 && (
                          <span className="text-terracotta">
                            {' '}
                            + {formatRp(rcp.lateFeePaid)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-forest tabular-nums">
                        {formatRp(rcp.totalPaid)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveReceiptId(rcp.id)}
                          className="inline-flex items-center gap-1 rounded border border-emerald-border bg-emerald-soft px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-forest transition hover:bg-emerald-forest hover:text-white"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          Kuitansi
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ==================================================================
            5. DAFTAR PENGHUNI AKTIF LENGKAP
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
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

        {/* ==================================================================
            6. RIWAYAT CHECKOUT & AUDIT REKONSILIASI DEPOSIT (`checkoutHistory`)
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-ink" />
              <h3 className="font-display text-base font-bold text-ink">
                Riwayat Checkout &amp; Audit Rekonsiliasi Deposit ({checkoutHistory.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Tersimpan persisten di localStorage • Audit Akun 201 &amp; Berita Acara PDF
            </span>
          </div>

          {checkoutHistory.length === 0 ? (
            <div className="rounded border border-dashed border-hairline-strong bg-alabaster px-4 py-5 text-center text-xs text-ink-muted">
              Belum ada riwayat checkout penghuni. Klik tombol <strong>Checkout</strong> pada salah satu kamar terisi untuk menguji rekonsiliasi deposit, tenggat transfer, &amp; Berita Acara PDF.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                    <th className="px-3 py-2.5">Tgl Keluar / BA</th>
                    <th className="px-3 py-2.5">Kamar &amp; Penghuni</th>
                    <th className="px-3 py-2.5 text-right">Deposit &amp; Potongan</th>
                    <th className="px-3 py-2.5 text-right">Penyelesaian Kas</th>
                    <th className="px-3 py-2.5">Tenggat &amp; Status Transfer</th>
                    <th className="px-3 py-2.5">Catatan &amp; Bukti</th>
                    <th className="px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {checkoutHistory.map((item) => {
                    const isWaitingTransfer = item.refundStatus === 'Menunggu Transfer';
                    return (
                      <tr key={item.id} className="hover:bg-alabaster/60">
                        <td className="px-3 py-2.5 font-mono text-ink-secondary">
                          <div className="font-semibold text-ink">{item.checkoutDate}</div>
                          <span className="block text-[10px] text-ink-muted">
                            {item.handoverNumber || `#CO-${item.id}`}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="mr-1.5 rounded bg-ink px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-white">
                            {item.roomNumber}
                          </span>
                          <strong className="text-ink">{item.tenantName}</strong>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          <div className="font-semibold text-ink">Dep: {formatRp(item.depositAmount)}</div>
                          <div className="text-[10.5px] text-terracotta">
                            Pot: {formatRp((item.totalDeductions || 0) + (item.unpaidRentSettlement || 0))}
                          </div>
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
                        <td className="px-3 py-2.5 font-mono">
                          <div className="text-[11px] text-ink-secondary">
                            Tenggat: <strong className="text-ink">{item.refundDeadlineDate || '—'}</strong>
                          </div>
                          <span
                            className={`mt-1 inline-block rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                              isWaitingTransfer
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-emerald-border bg-emerald-soft text-emerald-forest'
                            }`}
                          >
                            {item.refundStatus || (item.netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-ink-secondary">
                          <div>{item.notes || '—'}</div>
                          {item.evidencePhotoUrl && (
                            <a
                              href={item.evidencePhotoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-emerald-forest hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Link Bukti Foto
                            </a>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex flex-col items-end gap-1.5">
                            {isWaitingTransfer && (
                              <button
                                type="button"
                                onClick={() => markCheckoutRefundTransferred(item.id)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-forest px-2.5 py-1 text-[10.5px] font-semibold text-white transition hover:bg-emerald-hover"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Tandai Sudah Ditransfer
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setHandoverPrintEntry(item)}
                              className="inline-flex items-center gap-1 rounded border border-ink bg-white px-2.5 py-1 font-mono text-[10.5px] font-semibold text-ink transition hover:bg-ink hover:text-white"
                            >
                              <Printer className="h-3 w-3" />
                              Cetak Berita Acara (PDF)
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ==================================================================
            6B. RIWAYAT PERUBAHAN HARGA KAMAR (`roomPriceHistory`)
           ================================================================== */}
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-emerald-forest" />
              <h3 className="font-display text-base font-bold text-ink">
                Riwayat Perubahan Harga &amp; Spesifikasi Kamar ({roomPriceHistory.length})
              </h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Log Audit Tarif Standar • Aman Terhadap Kontrak Akrual Berjalan
            </span>
          </div>

          {roomPriceHistory.length === 0 ? (
            <div className="rounded border border-dashed border-hairline-strong bg-alabaster px-4 py-4 text-center text-xs text-ink-muted">
              Belum ada riwayat perubahan tarif kamar. Klik ikon <strong>Edit (Pensil)</strong> pada kartu kamar di atas untuk mengubah fasilitas atau tarif standar kamar.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                    <th className="px-3 py-2.5">Tanggal</th>
                    <th className="px-3 py-2.5">Kamar</th>
                    <th className="px-3 py-2.5 text-right">Harga Lama</th>
                    <th className="px-3 py-2.5 text-right">Harga Baru</th>
                    <th className="px-3 py-2.5">Alasan Perubahan</th>
                    <th className="px-3 py-2.5 text-right">Cakupan Kontrak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {roomPriceHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-alabaster/60">
                      <td className="px-3 py-2.5 font-mono text-ink-secondary">{h.date}</td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-ink px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-white">
                          {h.roomNumber}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-ink-muted tabular-nums">
                        {formatRp(h.oldPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-forest tabular-nums">
                        {formatRp(h.newPrice)}
                      </td>
                      <td className="px-3 py-2.5 text-ink-secondary">{h.reason}</td>
                      <td className="px-3 py-2.5 text-right font-mono text-[10.5px]">
                        {h.appliedToCurrentTenant ? (
                          <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                            Tagihan Bulan Depan
                          </span>
                        ) : (
                          <span className="rounded border border-emerald-border bg-emerald-soft px-2 py-0.5 font-semibold text-emerald-forest">
                            Kontrak Baru / Perpanjangan
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* ==================================================================
            7. MODAL CHECKOUT & REKONSILIASI DEPOSIT (TAHAP 2 + PAKET B)
           ================================================================== */}
        {checkoutModalRoom && (
          <CheckoutReconciliationModal
            room={checkoutModalRoom}
            onClose={() => setCheckoutModalRoomId(null)}
            onConfirm={onConfirmCheckout}
            onOpenPrintPreview={(draftEntry) => setHandoverPrintEntry(draftEntry)}
          />
        )}

        {/* ==================================================================
            7B. MODAL EDITOR SPESIFIKASI FASILITAS & HARGA KAMAR
           ================================================================== */}
        {editingRoom && (
          <RoomEditorModal
            room={editingRoom}
            priceHistory={roomPriceHistory}
            onClose={() => setEditingRoomId(null)}
            onSave={onSaveRoomSpecs}
          />
        )}

        {/* ==================================================================
            7C. MODAL TAMBAH KAMAR (SINGLE & BATCH SETUP)
           ================================================================== */}
        {isAddRoomModalOpen && (
          <AddRoomModal
            existingRoomsCount={rooms.length}
            onClose={() => setIsAddRoomModalOpen(false)}
            onAddSingle={addRoom}
            onAddBulk={addBulkRooms}
          />
        )}

        {/* ==================================================================
            8. MODAL KONFIRMASI PEMBAYARAN SEWA & DENDA (CATAT BAYAR)
           ================================================================== */}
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
                    KONFIRMASI PEMBAYARAN SEWA &amp; TERBITKAN KUITANSI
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
                          ? paymentModalPreview.isInGracePeriod
                            ? 'text-amber-700'
                            : 'text-terracotta'
                          : 'text-emerald-forest'
                      }
                    >
                      {paymentModalPreview.daysOverdue > 0
                        ? paymentModalPreview.isInGracePeriod
                          ? `Telat ${paymentModalPreview.daysOverdue} hr (Masa Tenggang)`
                          : `Menunggak ${paymentModalPreview.daysOverdue} hr (${paymentModalPreview.chargeableDays} hr efektif)`
                        : paymentModalRoom.billing.paymentStatus}
                    </strong>
                  </div>
                </div>

                {/* Metode Pembayaran */}
                <div className="flex items-center justify-between gap-3 text-xs">
                  <label className="font-medium text-ink-secondary">Metode Pembayaran:</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="rounded border border-hairline-strong bg-white px-3 py-1.5 font-mono text-xs font-semibold text-ink focus:border-emerald-forest focus:outline-none"
                  >
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS / E-Wallet">QRIS / E-Wallet</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer / Tunai">Transfer / Tunai</option>
                  </select>
                </div>

                {/* Rincian Pokok & Opsi Denda */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between font-mono tabular-nums">
                    <span className="text-ink-secondary">Pokok Sewa Bulanan</span>
                    <strong className="text-sm text-ink">{formatRp(paymentModalPreview.principal)}</strong>
                  </div>

                  {paymentModalPreview.daysOverdue > 0 && (
                    <div className="space-y-2 rounded border border-terracotta-border bg-terracotta-soft/50 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
                          <input
                            type="checkbox"
                            checked={includeLateFee}
                            onChange={(e) => setIncludeLateFee(e.target.checked)}
                            className="h-4 w-4 accent-emerald-forest"
                          />
                          <span>
                            Sertakan Denda Keterlambatan
                            {paymentModalPreview.isMaxCapped
                              ? ` (Cap Maks ${lateFeePolicy.maxFeePercentage}%)`
                              : ''}
                          </span>
                        </label>
                        <strong className="font-mono text-terracotta tabular-nums">
                          {formatRp(paymentModalPreview.lateFeeToCharge)}
                        </strong>
                      </div>

                      {paymentModalPreview.isInGracePeriod ? (
                        <p className="font-mono text-[10.5px] text-amber-800">
                          Masih dalam masa tenggang ({lateFeePolicy.gracePeriodDays} hari) — denda berjalan Rp 0.
                        </p>
                      ) : (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-secondary">
                          <span>
                            {paymentModalPreview.chargeableDays} hr setelah tenggang × tarif/hari (maks{' '}
                            {formatRp(paymentModalPreview.maxCap)}):
                          </span>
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
                      )}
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
                  Konfirmasi Bayar &amp; Terbitkan Kuitansi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ====================================================================
          9. MODAL KUITANSI DIGITAL RESMI (Printable Isolated Card)
         ==================================================================== */}
      {activeReceipt && (
        <PaymentReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceiptId(null)}
          onShowToast={showToast}
        />
      )}

      {/* ====================================================================
          10. MODAL BERITA ACARA CHECKOUT PDF (Printable Isolated Card)
         ==================================================================== */}
      {handoverPrintEntry && (
        <CheckoutHandoverPrintModal
          entry={handoverPrintEntry}
          onClose={() => setHandoverPrintEntry(null)}
        />
      )}
    </div>
  );
}
