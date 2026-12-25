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
  QrCode,
  ExternalLink,
  Tag,
  Plus,
  Trash2,
  X,
  Building2,
  ArrowLeftRight,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import AddRoomModal from '../components/AddRoomModal';
import CheckoutReconciliationModal from '../components/CheckoutReconciliationModal';
import CheckoutHandoverPrintModal from '../components/CheckoutHandoverPrintModal';
import PaymentReceiptModal from '../components/PaymentReceiptModal';
import QrisModal from '../components/QrisModal';
import ReceiptWhatsAppModal from '../components/ReceiptWhatsAppModal';
import RoomEditorModal from '../components/RoomEditorModal';
import WhatsAppReminderModal from '../components/WhatsAppReminderModal';
import IconBadge from '../components/IconBadge';
import {
  calculateFlexibleLateFee,
  DEFAULT_LATE_FEE_PER_DAY,
  getRecommendedWaLevel,
} from '../engine/kostEngine';
import { formatRp, formatDateId } from '../utils/formatters';
import {
  formatBankTransferSummary,
  getDefaultPaymentMethod,
  hasBankPaymentInfo,
  hasQrisImage,
  PAYMENT_METHOD_OPTIONS,
  resolveReceiptPaymentInfo,
} from '../utils/paymentUtils';

const OPERATIONS_TABS = [
  { id: 'rooms', label: 'Kamar', icon: Building2 },
  { id: 'billing', label: 'Tagihan & Denda', icon: CalendarClock },
  { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { id: 'history', label: 'Riwayat', icon: History },
];

function getPaymentBadge(billing) {
  if (!billing) return null;
  if (billing.paymentStatus === 'Menunggak (Masa Tenggang)') {
    return {
      label: `Menunggak ${billing.daysOverdue} Hr (Masa Tenggang)`,
      shortLabel: `Tenggang ${billing.daysOverdue} Hr`,
      className: 'border-amber-400 bg-amber-50 text-amber-900',
    };
  }
  if (billing.paymentStatus === 'Menunggak') {
    return {
      label: `Menunggak ${billing.daysOverdue} Hari${billing.isMaxCapped ? ' (Maks)' : ''}`,
      shortLabel: `Telat ${billing.daysOverdue} Hr`,
      className: 'border-[#fecaca] bg-[#fef2f2] text-[#991b1b]',
    };
  }
  if (billing.paymentStatus === 'Mendekati Jatuh Tempo') {
    const dayTag =
      billing.daysUntilDue === 0
        ? 'Jatuh Tempo Hari Ini'
        : `Jatuh Tempo ≤ 3 Hari (H-${billing.daysUntilDue})`;
    const shortTag = billing.daysUntilDue === 0 ? 'Jatuh Tempo' : `H-${billing.daysUntilDue}`;
    return {
      label: dayTag,
      shortLabel: shortTag,
      className: 'border-amber-300 bg-amber-50 text-amber-800',
    };
  }
  return {
    label: 'Lunas',
    shortLabel: 'Lunas',
    className: 'border-emerald-border bg-emerald-soft text-emerald-forest',
  };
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

  // Active sub-tab state to keep mobile and desktop views compact
  const [activeSubTab, setActiveSubTab] = useState('rooms');
  const [roomStatusFilter, setRoomStatusFilter] = useState('ALL');
  const [expandedMobileRoomId, setExpandedMobileRoomId] = useState(null);

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.status === 'AVAILABLE'),
    [rooms]
  );

  const roomFilterOptions = useMemo(
    () => [
      { id: 'ALL', label: 'Semua', count: rooms.length, dotClass: null },
      {
        id: 'PAID',
        label: 'Lunas',
        count: receivablesAging.summary.totalPaidCount,
        dotClass: 'bg-[#0c0a08]',
      },
      {
        id: 'APPROACHING',
        label: 'H-3 Jatuh Tempo',
        count: receivablesAging.summary.totalApproachingCount,
        dotClass: 'bg-amber-500',
      },
      {
        id: 'OVERDUE',
        label: 'Menunggak',
        count: receivablesAging.summary.totalOverdueCount,
        dotClass: 'bg-[#dc2626]',
      },
      {
        id: 'VACANT',
        label: 'Kosong',
        count: availableRooms.length,
        dotClass: 'border border-[#8c8b89] bg-[#f4f2f0]',
      },
    ],
    [rooms.length, receivablesAging.summary, availableRooms.length]
  );

  const filteredRooms = useMemo(() => {
    if (roomStatusFilter === 'ALL') return rooms;
    return rooms.filter((room) => {
      const occupied = room.status === 'OCCUPIED';
      const billing = room.billing;
      if (roomStatusFilter === 'VACANT') return !occupied;
      if (!occupied || !billing) return false;
      if (roomStatusFilter === 'OVERDUE') {
        return Boolean(
          billing.isOverdue ||
            billing.paymentStatus === 'Menunggak' ||
            billing.paymentStatus === 'Menunggak (Masa Tenggang)'
        );
      }
      if (roomStatusFilter === 'APPROACHING') {
        return billing.paymentStatus === 'Mendekati Jatuh Tempo';
      }
      if (roomStatusFilter === 'PAID') {
        return billing.paymentStatus === 'Lunas';
      }
      return true;
    });
  }, [rooms, roomStatusFilter]);
  const activeTenants = useMemo(
    () => tenants.filter((t) => t.status === 'ACTIVE'),
    [tenants]
  );

  // Kebijakan Denda Fleksibel form state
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

  // Modal Pratinjau Pengingat WhatsApp 3 Tingkat (`{ roomId, initialLevel }` atau null)
  const [waReminderTarget, setWaReminderTarget] = useState(null);

  // Payment Confirmation Modal State
  const [paymentModalRoomId, setPaymentModalRoomId] = useState(null);
  const [includeLateFee, setIncludeLateFee] = useState(true);
  const [customLateFeePerDay, setCustomLateFeePerDay] = useState(lateFeePolicy.dailyFeeAmount);
  const [paymentMethod, setPaymentMethod] = useState(() => getDefaultPaymentMethod(kostProfile));
  const [isPaymentQrisOpen, setIsPaymentQrisOpen] = useState(false);

  useEffect(() => {
    if (!paymentModalRoomId || isPaymentQrisOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPaymentModalRoomId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paymentModalRoomId, isPaymentQrisOpen]);

  // Official Digital Payment Receipt Modal State + Direct WA Receipt Modal State
  const [activeReceiptId, setActiveReceiptId] = useState(null);
  const [waReceiptId, setWaReceiptId] = useState(null);
  const activeReceipt = useMemo(
    () => paymentReceipts.find((r) => r.id === activeReceiptId) || null,
    [paymentReceipts, activeReceiptId]
  );
  const waReceipt = useMemo(
    () => paymentReceipts.find((r) => r.id === waReceiptId) || null,
    [paymentReceipts, waReceiptId]
  );
  const waReceiptPhone = useMemo(() => {
    if (!waReceipt) return '';
    if (waReceipt.tenantPhone) return waReceipt.tenantPhone;
    const matchedTenant = tenants.find((t) => t.id === waReceipt.tenantId);
    return matchedTenant?.phone || '';
  }, [waReceipt, tenants]);

  // Checkout & Deposit Reconciliation Modal State
  const [checkoutModalRoomId, setCheckoutModalRoomId] = useState(null);
  const [handoverPrintEntry, setHandoverPrintEntry] = useState(null);

  // Room Specification & Pricing Editor Modal State + Add Room Modal State
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [isAddRoomModalOpen, setIsAddRoomModalOpen] = useState(false);

  useEffect(() => {
    if (!autoOpenAddRoom) return;
    setActiveSubTab('rooms');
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

  const waReminderRoom = useMemo(
    () =>
      waReminderTarget
        ? rooms.find((r) => r.id === waReminderTarget.roomId) || null
        : null,
    [rooms, waReminderTarget]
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
    setPaymentMethod(getDefaultPaymentMethod(kostProfile));
    setIsPaymentQrisOpen(false);
  };

  const closePaymentModal = () => {
    setPaymentModalRoomId(null);
    setIsPaymentQrisOpen(false);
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
    updateLateFeePolicy({
      gracePeriodDays: Number(policyForm.gracePeriodDays),
      dailyFeeAmount: Number(policyForm.dailyFeeAmount),
      maxFeePercentage: Number(policyForm.maxFeePercentage),
    });
  };

  const openWaReminderModal = (room, level) => {
    if (!room) return;
    setWaReminderTarget({
      roomId: room.id,
      initialLevel: level ?? getRecommendedWaLevel(room.billing),
    });
  };

  const onStartCheckInForRoom = (roomId) => {
    setCheckInForm((f) => ({ ...f, roomId: String(roomId) }));
    setActiveSubTab('transactions');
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
      <div className={activeReceipt || handoverPrintEntry ? 'space-y-5 print:hidden' : 'space-y-5'}>
        {/* ==================================================================
            SUB-TAB STRIP (RAMP STYLE, HORIZONTALLY SCROLLABLE ON MOBILE)
           ================================================================== */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Sub-menu Operasional dan Kamar"
            className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-1.5"
          >
            {OPERATIONS_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;
              const showOverdueDot =
                tab.id === 'billing' && receivablesAging.summary.totalOverdueCount > 0;

              return (
                <button
                  key={tab.id}
                  id={`ops-tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls={`ops-panel-${tab.id}`}
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-3.5 text-[13px] transition-colors ${
                    isActive
                      ? 'bg-[#e4f222] text-[#0c0a08]'
                      : 'text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]'
                  }`}
                >
                  <Icon
                    strokeWidth={1.75}
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0c0a08]' : 'text-[#6d6c6b]'}`}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {tab.id === 'rooms' && (
                    <span
                      className={`rounded-[6px] px-1.5 py-0.5 text-[11px] tabular-nums ${
                        isActive
                          ? 'bg-[#0c0a08]/10 text-[#0c0a08]'
                          : 'bg-[#f4f2f0] text-[#6d6c6b]'
                      }`}
                    >
                      {rooms.length}
                    </span>
                  )}
                  {showOverdueDot && (
                    <span
                      className="inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-[6px] bg-[#dc2626] px-1.5 py-0.5 text-[11px] leading-none text-[#ffffff] tabular-nums"
                      title={`${receivablesAging.summary.totalOverdueCount} kamar menunggak`}
                      aria-label={`${receivablesAging.summary.totalOverdueCount} kamar menunggak`}
                    >
                      {receivablesAging.summary.totalOverdueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <p className="hidden text-[12px] text-[#6d6c6b] tabular-nums lg:block">
            {occupiedRooms.length}/{rooms.length} kamar terisi •{' '}
            {receivablesAging.summary.totalOverdueCount} menunggak
          </p>
        </div>

        {/* ==================================================================
            TAB 1: KAMAR (STATUS & GRID KAMAR RINGKAS DI MOBILE)
           ================================================================== */}
        {activeSubTab === 'rooms' && (
          <section
            id="ops-panel-rooms"
            role="tabpanel"
            aria-labelledby="ops-tab-rooms"
            className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6"
          >
            <div className="flex flex-col gap-3 border-b border-[#e5e7eb] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <IconBadge icon={Users} tone="sage" size="md" />
                <div className="min-w-0">
                  <span className="ramp-caption block text-[#6d6c6b]">
                    KELOLA UNIT KAMAR • PETA OKUPANSI
                  </span>
                  <h2 className="text-[18px] leading-[1.25] text-[#0c0a08] tabular-nums sm:text-[20px]">
                    Status {rooms.length} Kamar Kos ({occupiedRooms.length}/{rooms.length} Terisi)
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsAddRoomModalOpen(true)}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:w-auto"
              >
                <Plus strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                <span>Tambah Kamar</span>
              </button>
            </div>

            {/* Interactive Status Filter Legend */}
            <div
              role="group"
              aria-label="Filter status kamar"
              className="mt-4 flex flex-wrap gap-2 text-[12px] tabular-nums"
            >
              {roomFilterOptions.map((opt) => {
                const isActive = roomStatusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setRoomStatusFilter(opt.id)}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[6px] border px-3 py-1.5 transition-colors sm:min-h-[36px] ${
                      isActive
                        ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                        : 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08] hover:border-[#0c0a08] hover:bg-[#ffffff]'
                    }`}
                  >
                    {opt.dotClass && (
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-[2px] ${
                          isActive && opt.id === 'PAID' ? 'bg-[#e4f222]' : opt.dotClass
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{opt.label}</span>
                    <span
                      className={`rounded-[6px] px-1.5 py-0.5 text-[11px] leading-none ${
                        isActive
                          ? 'bg-[#ffffff]/15 text-[#ffffff]'
                          : 'bg-[#ffffff] text-[#6d6c6b]'
                      }`}
                    >
                      {opt.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {rooms.length === 0 ? (
              <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-[12px] bg-[#f4f2f0] p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-start gap-3.5 text-left">
                  <IconBadge icon={Plus} tone="property" size="md" />
                  <div>
                    <p className="ramp-caption text-[#6d6c6b]">DAFTAR UNIT KAMAR KOSONG</p>
                    <h3 className="mt-0.5 text-[18px] leading-[1.3] text-[#0c0a08] sm:text-[20px]">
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
                  className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:w-auto"
                >
                  <Plus strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <span>Tambah Kamar Pertama Anda</span>
                </button>
              </div>
            ) : filteredRooms.length === 0 ? (
              <div className="mt-5 flex flex-col items-start justify-between gap-3 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-5 sm:flex-row sm:items-center">
                <div className="text-left">
                  <p className="text-[14px] text-[#0c0a08]">
                    Tidak ada kamar pada kategori{' '}
                    {roomFilterOptions.find((f) => f.id === roomStatusFilter)?.label || 'ini'}.
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#6d6c6b]">
                    Pilih filter lain atau tampilkan semua unit kamar.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoomStatusFilter('ALL')}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                >
                  Tampilkan Semua Kamar
                </button>
              </div>
            ) : (
              <>
                {/* MOBILE COMPACT VIEW (< 640px): Nomor Kamar, Status, Tarif, Edit/Hapus + Expandable Details */}
                <div className="mt-4 space-y-2.5 sm:hidden">
                  {filteredRooms.map((room) => {
                    const occupied = room.status === 'OCCUPIED';
                    const vampire = room.unitEconomics?.isVampireRoomWarning;
                    const billing = room.billing;
                    const badge = getPaymentBadge(billing);
                    const isOverdue = Boolean(billing?.isOverdue);
                    const isInGrace = Boolean(billing?.isInGracePeriod);
                    const isApproaching = billing?.paymentStatus === 'Mendekati Jatuh Tempo';
                    const isExpanded = expandedMobileRoomId === room.id;

                    const statusDotClass = !occupied
                      ? 'border border-[#d3d3d3] bg-[#f4f2f0]'
                      : isOverdue && !isInGrace
                      ? 'bg-[#dc2626]'
                      : isOverdue && isInGrace
                      ? 'bg-amber-600'
                      : isApproaching
                      ? 'bg-amber-500'
                      : 'bg-[#0c0a08]';

                    const mobileStatusLabel = !occupied
                      ? 'Kosong'
                      : badge?.shortLabel || 'Terisi';

                    const mobileStatusPillClass = !occupied
                      ? 'border-[#e5e7eb] bg-[#f4f2f0] text-[#6d6c6b]'
                      : badge?.className || 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]';

                    return (
                      <div
                        key={room.id}
                        className={`rounded-[12px] border p-3 transition-colors ${
                          isOverdue && !isInGrace
                            ? 'border-[#fecaca] border-t-4 border-t-[#dc2626] bg-[#fef2f2]/35'
                            : isOverdue && isInGrace
                            ? 'border-amber-400 border-t-4 border-t-amber-600 bg-amber-50/35'
                            : isApproaching
                            ? 'border-amber-300 border-t-4 border-t-amber-500 bg-amber-50/30'
                            : !occupied
                            ? 'border-[#e5e7eb] border-t-4 border-t-[#d3d3d3] bg-[#ffffff]'
                            : 'border-[#e5e7eb] border-t-4 border-t-[#0c0a08] bg-[#ffffff]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMobileRoomId((prev) =>
                                prev === room.id ? null : room.id
                              )
                            }
                            aria-expanded={isExpanded}
                            className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 rounded-[6px] pr-1 text-left transition-colors active:bg-[#f4f2f0]"
                          >
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-[2px] ${statusDotClass}`}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="shrink-0 whitespace-nowrap text-[14px] text-[#0c0a08] tabular-nums">
                                  {room.roomNumber}
                                </span>
                                <span
                                  className={`inline-block rounded-[6px] border px-1.5 py-0.5 text-[10px] leading-none ${mobileStatusPillClass}`}
                                >
                                  {mobileStatusLabel}
                                </span>
                                <ChevronDown
                                  className={`ml-auto h-3.5 w-3.5 shrink-0 text-[#6d6c6b] transition-transform ${
                                    isExpanded ? 'rotate-180' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </div>
                              <div className="mt-1 flex items-center gap-1.5 truncate text-[12px] tabular-nums">
                                <span className="shrink-0 text-[#0c0a08]">
                                  {formatRp(room.baseRent ?? room.monthlyRate)}
                                </span>
                                <span className="text-[#d3d3d3]" aria-hidden="true">
                                  •
                                </span>
                                <span className="truncate text-[#6d6c6b]">
                                  {room.activeTenant ? room.activeTenant.name : room.type}
                                </span>
                              </div>
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingRoomId(room.id)}
                              title={`Edit Tipe & Harga ${room.roomNumber}`}
                              aria-label={`Edit Tipe & Harga ${room.roomNumber}`}
                              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onClickDeleteRoom(room)}
                              title={
                                occupied
                                  ? `Kamar ${room.roomNumber} terisi. Checkout dulu sebelum menghapus`
                                  : `Hapus kamar ${room.roomNumber}`
                              }
                              aria-label={`Hapus kamar ${room.roomNumber}`}
                              className={`inline-flex h-11 w-11 items-center justify-center rounded-[6px] border transition-colors ${
                                occupied
                                  ? 'border-[#e5e7eb] bg-[#f4f2f0]/70 text-[#6d6c6b] hover:border-[#0c0a08] hover:text-[#0c0a08]'
                                  : 'border-[#e5e7eb] bg-[#ffffff] text-[#0c0a08] hover:border-[#0c0a08] hover:bg-[#f4f2f0]'
                              }`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Expandable Mobile Details & Actions */}
                        {isExpanded && (
                          <div className="mt-2.5 space-y-2.5 rounded-[10px] bg-[#f4f2f0] p-3 text-[12px]">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[#6d6c6b]">
                              <span>Tipe: {room.type}</span>
                              {occupied && billing && (
                                <span className="text-[#0c0a08] tabular-nums">
                                  Jatuh tempo: {formatDateId(billing.dueDate)}
                                </span>
                              )}
                            </div>

                            {Array.isArray(room.facilities) && room.facilities.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {room.facilities.map((fac) => (
                                  <span
                                    key={fac}
                                    className="rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] px-2 py-0.5 text-[10px] text-[#6d6c6b]"
                                  >
                                    {fac}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="space-y-1 border-t border-[#e5e7eb] pt-2 tabular-nums">
                              {occupied &&
                                room.contractMonthlyRate &&
                                room.contractMonthlyRate !== (room.baseRent ?? room.monthlyRate) && (
                                  <div className="flex justify-between text-amber-800">
                                    <span>Kontrak Aktif:</span>
                                    <span>{formatRp(room.contractMonthlyRate)}</span>
                                  </div>
                                )}
                              {isOverdue && billing && (
                                <div className="flex justify-between text-[#0c0a08]">
                                  <span>Est. Denda:</span>
                                  <span>
                                    {billing.isInGracePeriod
                                      ? 'Rp 0 (Tenggang)'
                                      : `+${formatRp(billing.accruedLateFee)}`}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between text-[#6d6c6b]">
                                <span>Perawatan:</span>
                                <span className="text-[#0c0a08]">
                                  {formatRp(room.totalMaintenanceCost)}
                                </span>
                              </div>
                              {occupied && (
                                <div className="flex justify-between text-[#6d6c6b]">
                                  <span>Deposit:</span>
                                  <span className="text-[#0c0a08]">
                                    {formatRp(room.depositAmount)}
                                  </span>
                                </div>
                              )}
                              {vampire && (
                                <div className="flex items-center gap-1.5 text-[11px] text-[#991b1b]">
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    Perawatan {room.unitEconomics.maintenanceRatioPercent}% dari tarif
                                  </span>
                                </div>
                              )}
                            </div>

                            {occupied ? (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {(isOverdue || isApproaching) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openPaymentModal(room)}
                                      className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                                    >
                                      Catat Bayar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openWaReminderModal(room)}
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                                    >
                                      <MessageSquareMore
                                        strokeWidth={1.75}
                                        className="h-3.5 w-3.5 text-[#0c0a08]"
                                        aria-hidden="true"
                                      />
                                      <span>Kirim WA</span>
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setCheckoutModalRoomId(room.id)}
                                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff]"
                                >
                                  Checkout &amp; Rekonsiliasi
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onStartCheckInForRoom(room.id)}
                                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                              >
                                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                Check-In Kamar {room.roomNumber}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* TABLET & DESKTOP GRID (>= 640px): Max 3 Spacious Columns */}
                <div className="mt-4 hidden grid-cols-1 gap-4 sm:grid md:grid-cols-2 lg:grid-cols-3">
                  {filteredRooms.map((room) => {
                    const occupied = room.status === 'OCCUPIED';
                    const vampire = room.unitEconomics?.isVampireRoomWarning;
                    const billing = room.billing;
                    const badge = getPaymentBadge(billing);
                    const isOverdue = Boolean(billing?.isOverdue);
                    const isInGrace = Boolean(billing?.isInGracePeriod);
                    const isApproaching = billing?.paymentStatus === 'Mendekati Jatuh Tempo';
                    const isSelectedVacant =
                      !occupied && String(selectedCheckInRoom?.id) === String(room.id);

                    const borderTone = !occupied
                      ? isSelectedVacant
                        ? 'border-[#0c0a08] border-t-4 border-t-[#0c0a08] bg-[#f4f2f0]/60'
                        : 'border-[#e5e7eb] border-t-4 border-t-[#d3d3d3] bg-[#f4f2f0]/50 hover:border-[#0c0a08]'
                      : isOverdue && !isInGrace
                      ? 'border-[#fecaca] border-t-4 border-t-[#dc2626] bg-[#fef2f2]/40'
                      : isOverdue && isInGrace
                      ? 'border-amber-400 border-t-4 border-t-amber-600 bg-amber-50/45'
                      : isApproaching
                      ? 'border-amber-300 border-t-4 border-t-amber-500 bg-amber-50/40'
                      : 'border-[#e5e7eb] border-t-4 border-t-[#0c0a08] bg-[#ffffff]';

                    return (
                      <div
                        key={room.id}
                        className={`flex flex-col justify-between rounded-[12px] border p-4 transition-colors ${borderTone}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="shrink-0 whitespace-nowrap text-[16px] leading-[1.3] text-[#0c0a08] tabular-nums">
                                {room.roomNumber}
                              </span>
                              <span className="rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] px-2 py-0.5 text-[11px] leading-[1.3] text-[#6d6c6b]">
                                {room.type}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingRoomId(room.id)}
                                title={`Edit Tipe & Harga ${room.roomNumber}`}
                                aria-label={`Edit Tipe & Harga ${room.roomNumber}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onClickDeleteRoom(room)}
                                title={
                                  occupied
                                    ? `Kamar ${room.roomNumber} terisi. Checkout dulu sebelum menghapus`
                                    : `Hapus kamar ${room.roomNumber}`
                                }
                                aria-label={`Hapus kamar ${room.roomNumber}`}
                                className={`inline-flex h-9 w-9 items-center justify-center rounded-[6px] border transition-colors ${
                                  occupied
                                    ? 'border-[#e5e7eb] bg-[#f4f2f0]/70 text-[#6d6c6b] hover:border-[#0c0a08] hover:text-[#0c0a08]'
                                    : 'border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] hover:border-[#0c0a08] hover:bg-[#f4f2f0]'
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <p className="mt-2 truncate text-[14px] text-[#0c0a08]">
                            {room.activeTenant ? room.activeTenant.name : 'Tersedia (Kosong)'}
                          </p>

                          {Array.isArray(room.facilities) && room.facilities.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {room.facilities.slice(0, 4).map((fac) => (
                                <span
                                  key={fac}
                                  className="rounded-[6px] bg-[#f4f2f0] px-2 py-0.5 text-[11px] text-[#6d6c6b]"
                                >
                                  {fac}
                                </span>
                              ))}
                              {room.facilities.length > 4 && (
                                <span className="rounded-[6px] bg-[#f4f2f0] px-2 py-0.5 text-[11px] text-[#6d6c6b]">
                                  +{room.facilities.length - 4}
                                </span>
                              )}
                            </div>
                          )}

                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            {occupied && badge && (
                              <span
                                className={`inline-block rounded-[6px] border px-2 py-0.5 text-[11px] ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            )}
                            {room.activeTenant?.prepaidMonthsRemaining > 0 && (
                              <span className="inline-block rounded-[6px] bg-[#f4f2f0] px-2 py-0.5 text-[11px] text-[#0c0a08]">
                                Sewa Muka: {room.activeTenant.prepaidMonthsRemaining} bln
                              </span>
                            )}
                          </div>

                          {occupied && billing && (
                            <p className="mt-1.5 text-[12px] text-[#6d6c6b] tabular-nums">
                              Jatuh tempo:{' '}
                              <span className="text-[#0c0a08]">{formatDateId(billing.dueDate)}</span>
                            </p>
                          )}
                        </div>

                        <div className="mt-3.5 space-y-1.5 border-t border-[#e5e7eb] pt-3 text-[12px] tabular-nums">
                          <div className="flex justify-between gap-2">
                            <span className="text-[#6d6c6b]">Tarif Std:</span>
                            <span className="text-[#0c0a08]">
                              {formatRp(room.baseRent ?? room.monthlyRate)}
                            </span>
                          </div>

                          {occupied &&
                            room.contractMonthlyRate &&
                            room.contractMonthlyRate !== (room.baseRent ?? room.monthlyRate) && (
                              <div className="flex justify-between gap-2 text-[11px] text-amber-800">
                                <span>Kontrak Aktif:</span>
                                <span>{formatRp(room.contractMonthlyRate)}</span>
                              </div>
                            )}

                          {isOverdue && billing && (
                            <div className="flex justify-between gap-2 text-[#991b1b]">
                              <span>Est. Denda:</span>
                              <span>
                                {billing.isInGracePeriod
                                  ? 'Rp 0 (Tenggang)'
                                  : `+${formatRp(billing.accruedLateFee)}`}
                              </span>
                            </div>
                          )}

                          <div className="flex justify-between gap-2">
                            <span className="text-[#6d6c6b]">Perawatan:</span>
                            <span className={vampire ? 'text-[#991b1b]' : 'text-[#6d6c6b]'}>
                              {formatRp(room.totalMaintenanceCost)}
                            </span>
                          </div>

                          {occupied && (
                            <div className="flex justify-between gap-2">
                              <span className="text-[#6d6c6b]">Deposit:</span>
                              <span className="text-[#0c0a08]">{formatRp(room.depositAmount)}</span>
                            </div>
                          )}

                          {vampire && (
                            <div className="flex items-center gap-1.5 text-[11px] text-[#991b1b]">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                Perawatan {room.unitEconomics.maintenanceRatioPercent}% dari tarif
                              </span>
                            </div>
                          )}

                          {/* Quick Actions on Occupied Rooms */}
                          {occupied && (
                            <div className="mt-3 space-y-2 pt-1">
                              {(isOverdue || isApproaching) && (
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openPaymentModal(room)}
                                    className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                                  >
                                    Catat Bayar
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openWaReminderModal(room)}
                                    title={`Buka pratinjau pengingat WhatsApp ${room.roomNumber}`}
                                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                                  >
                                    <MessageSquareMore
                                      strokeWidth={1.75}
                                      className="h-3.5 w-3.5 text-[#0c0a08]"
                                      aria-hidden="true"
                                    />
                                    <span>Kirim WA</span>
                                  </button>
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => setCheckoutModalRoomId(room.id)}
                                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff]"
                              >
                                Checkout
                              </button>
                            </div>
                          )}

                          {!occupied && (
                            <div className="mt-3 grid grid-cols-2 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onStartCheckInForRoom(room.id)}
                                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                              >
                                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Check-In</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingRoomId(room.id)}
                                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] border border-[#8c8b89] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Edit</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* ==================================================================
            TAB 2: TAGIHAN & DENDA (AGING PIUTANG, KEBIJAKAN DENDA, JATUH TEMPO)
           ================================================================== */}
        {activeSubTab === 'billing' && (
          <div
            id="ops-panel-billing"
            role="tabpanel"
            aria-labelledby="ops-tab-billing"
            className="space-y-5"
          >
            {/* Panel Atas: Aging Piutang + Atur Kebijakan Denda */}
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Kiri (7 Kolom di Desktop): Widget Aging Piutang */}
              <div className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-5 lg:col-span-7">
                <div>
                  <div className="flex items-center gap-3 border-b border-[#e5e7eb] pb-3.5">
                    <IconBadge
                      icon={Clock}
                      tone="danger"
                      size="md"
                      ping={receivablesAging.summary.totalOverdueCount > 0}
                    />
                    <div className="min-w-0">
                      <span className="ramp-caption block text-[#6d6c6b]">
                        AGING PIUTANG (UMUR TUNGGAKAN)
                      </span>
                      <h3 className="text-[18px] leading-[1.25] text-[#0c0a08]">
                        Ringkasan Tunggakan Sewa
                      </h3>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {receivablesAging.buckets.map((bucket) => {
                      const hasArrears = bucket.count > 0;
                      return (
                        <div
                          key={bucket.key}
                          className={`rounded-[12px] border p-3 ${
                            hasArrears
                              ? 'border-[#0c0a08] bg-[#f4f2f0]'
                              : 'border-[#e5e7eb] bg-[#f4f2f0]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[12px] text-[#0c0a08]">{bucket.label}</span>
                            <span
                              className={`rounded-[6px] px-1.5 py-0.5 text-[10px] tabular-nums ${
                                hasArrears
                                  ? 'bg-[#1a1919] text-[#ffffff]'
                                  : 'border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b]'
                              }`}
                            >
                              {bucket.count} kamar
                            </span>
                          </div>

                          <div className="mt-2 tabular-nums">
                            <strong
                              className={`block text-[15px] ${
                                hasArrears ? 'text-[#0c0a08]' : 'text-[#6d6c6b]'
                              }`}
                            >
                              {formatRp(bucket.grandTotal)}
                            </strong>
                            <span className="mt-0.5 block text-[11px] text-[#6d6c6b]">
                              {bucket.rooms.length > 0
                                ? `Unit: ${bucket.rooms.join(', ')}`
                                : 'Tidak ada tunggakan'}
                            </span>
                          </div>

                          {hasArrears && (
                            <div className="mt-2 border-t border-[#d3d3d3] pt-1.5 text-[11px] text-[#6d6c6b] tabular-nums">
                              <div>Pokok: {formatRp(bucket.principalTotal)}</div>
                              <div>Denda: {formatRp(bucket.lateFeeTotal)}</div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] px-3.5 py-2.5 text-[12px] tabular-nums">
                  <div className="text-[#6d6c6b]">
                    Pokok Menunggak:{' '}
                    <span className="text-[#0c0a08]">
                      {formatRp(receivablesAging.summary.totalPrincipalOverdue)}
                    </span>
                  </div>
                  <div className="text-[#6d6c6b]">
                    Denda Berjalan:{' '}
                    <span className="text-[#0c0a08]">
                      {formatRp(receivablesAging.summary.totalAccruedLateFees)}
                    </span>
                  </div>
                  <div className="text-[13px] text-[#0c0a08]">
                    Total Tertagih:{' '}
                    <span>{formatRp(receivablesAging.summary.totalCollectibleOverdue)}</span>
                  </div>
                </div>
              </div>

              {/* Kanan (5 Kolom di Desktop): Panel "Atur Kebijakan Denda" */}
              <div className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-5 lg:col-span-5">
                <div className="flex items-center gap-3 border-b border-[#e5e7eb] pb-3.5">
                  <IconBadge icon={Settings2} tone="analytics" size="md" />
                  <div className="min-w-0">
                    <span className="ramp-caption block text-[#6d6c6b]">
                      ATUR KEBIJAKAN DENDA
                    </span>
                    <h3 className="text-[18px] leading-[1.25] text-[#0c0a08]">
                      Masa Tenggang &amp; Batas Maksimal
                    </h3>
                  </div>
                </div>

                <form onSubmit={onSavePolicy} className="mt-4 flex flex-1 flex-col justify-between gap-4">
                  <div className="space-y-3">
                    {/* 3 Input Sejajar Horizontal (items-end + min-h label seragam) */}
                    <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">
                      <div className="min-w-0">
                        <label
                          htmlFor="policyGracePeriodInput"
                          className="mb-1.5 flex min-h-[28px] items-end text-[11px] leading-[1.25] text-[#6d6c6b]"
                        >
                          Masa Tenggang (Hari)
                        </label>
                        <input
                          id="policyGracePeriodInput"
                          type="number"
                          min={0}
                          max={60}
                          step={1}
                          required
                          value={policyForm.gracePeriodDays}
                          onChange={(e) =>
                            setPolicyForm((f) => ({ ...f, gracePeriodDays: e.target.value }))
                          }
                          className="min-h-[44px] w-full min-w-0 rounded-[10px] border border-[#d3d3d3] bg-[#f4f2f0]/70 px-2.5 py-2 text-[13px] text-[#0c0a08] tabular-nums transition-colors focus:border-[#0c0a08] focus:bg-[#ffffff] focus:outline-none"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="policyDailyFeeInput"
                          className="mb-1.5 flex min-h-[28px] items-end text-[11px] leading-[1.25] text-[#6d6c6b]"
                        >
                          Denda / Hari (Rp)
                        </label>
                        <input
                          id="policyDailyFeeInput"
                          type="number"
                          min={0}
                          step={1}
                          required
                          value={policyForm.dailyFeeAmount}
                          onChange={(e) =>
                            setPolicyForm((f) => ({ ...f, dailyFeeAmount: e.target.value }))
                          }
                          className="min-h-[44px] w-full min-w-0 rounded-[10px] border border-[#d3d3d3] bg-[#f4f2f0]/70 px-2.5 py-2 text-[13px] text-[#0c0a08] tabular-nums transition-colors focus:border-[#0c0a08] focus:bg-[#ffffff] focus:outline-none"
                        />
                      </div>

                      <div className="min-w-0">
                        <label
                          htmlFor="policyMaxPctInput"
                          className="mb-1.5 flex min-h-[28px] items-end text-[11px] leading-[1.25] text-[#6d6c6b]"
                        >
                          Batas Maks (%)
                        </label>
                        <input
                          id="policyMaxPctInput"
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          required
                          value={policyForm.maxFeePercentage}
                          onChange={(e) =>
                            setPolicyForm((f) => ({ ...f, maxFeePercentage: e.target.value }))
                          }
                          className="min-h-[44px] w-full min-w-0 rounded-[10px] border border-[#d3d3d3] bg-[#f4f2f0]/70 px-2.5 py-2 text-[13px] text-[#0c0a08] tabular-nums transition-colors focus:border-[#0c0a08] focus:bg-[#ffffff] focus:outline-none"
                        />
                      </div>
                    </div>

                    <p className="rounded-[10px] bg-[#f4f2f0] px-3 py-2.5 text-[12px] leading-relaxed text-[#6d6c6b] tabular-nums">
                      Denda dihitung mulai hari ke-
                      <span className="text-[#0c0a08]">{Number(policyForm.gracePeriodDays) + 1}</span>{' '}
                      setelah jatuh tempo sebesar{' '}
                      <span className="text-[#0c0a08]">{formatRp(policyForm.dailyFeeAmount)}/hr</span>,
                      maksimal{' '}
                      <span className="text-[#0c0a08]">{policyForm.maxFeePercentage}%</span> dari tarif
                      sewa kamar.
                    </p>
                  </div>

                  {/* Baris Ringkasan Aktif + Tombol Simpan Aturan dengan jarak nyaman */}
                  <div className="flex flex-col gap-3 border-t border-[#e5e7eb] pt-3.5 sm:flex-row sm:items-center sm:justify-between lg:flex-col lg:items-stretch xl:flex-row xl:items-center xl:justify-between">
                    <span className="text-[12px] leading-relaxed text-[#6d6c6b] tabular-nums">
                      Aktif: {lateFeePolicy.gracePeriodDays} hr •{' '}
                      {formatRp(lateFeePolicy.dailyFeeAmount)}/hr • Maks{' '}
                      {lateFeePolicy.maxFeePercentage}%
                    </span>
                    <button
                      type="submit"
                      className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:w-auto lg:w-full xl:w-auto"
                    >
                      Simpan Aturan
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {/* Kalender & Daftar Urutan Jatuh Tempo Terdekat */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3.5">
                <div>
                  <span className="ramp-caption block text-[#6d6c6b]">
                    KALENDER &amp; PRIORITAS PENAGIHAN
                  </span>
                  <h3 className="text-[18px] leading-[1.25] text-[#0c0a08] tabular-nums">
                    Urutan Jatuh Tempo Terdekat ({receivablesAging.upcomingSchedule.length} Kamar Terisi)
                  </h3>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#e5e7eb] bg-[#f4f2f0] px-2.5 py-1.5 text-[11px] text-[#6d6c6b] tabular-nums">
                  <CalendarClock className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
                  Tenggang {lateFeePolicy.gracePeriodDays} hr • Maks {lateFeePolicy.maxFeePercentage}%
                </div>
              </div>

              {receivablesAging.upcomingSchedule.length === 0 ? (
                <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-[12px] bg-[#f4f2f0] p-5 sm:flex-row sm:items-center">
                  <p className="text-[13px] text-[#6d6c6b]">
                    Belum ada kamar terisi dengan jadwal jatuh tempo aktif. Lakukan Check-In penghuni di tab Transaksi.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('transactions')}
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                  >
                    Buka Form Check-In
                  </button>
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-y border-[#e5e7eb] bg-[#f4f2f0] text-[11px] uppercase text-[#6d6c6b]">
                        <th className="px-3 py-2.5">Kamar &amp; Penghuni</th>
                        <th className="px-3 py-2.5">Jatuh Tempo &amp; Status</th>
                        <th className="px-3 py-2.5 text-right">Pokok + Denda</th>
                        <th className="px-3 py-2.5 text-right">Aksi Penagihan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {receivablesAging.upcomingSchedule.map((room) => {
                        const b = room.billing;
                        const badge = getPaymentBadge(b);
                        const isOverdue = Boolean(b.isOverdue);
                        const principalShow = room.monthlyRate;
                        const totalShow = principalShow + b.accruedLateFee;

                        return (
                          <tr key={room.id} className="hover:bg-[#f4f2f0]/60">
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <span className="rounded-[6px] bg-[#1a1919] px-1.5 py-0.5 text-[11px] text-[#ffffff] tabular-nums">
                                  {room.roomNumber}
                                </span>
                                <div>
                                  <div className="text-[13px] text-[#0c0a08]">
                                    {room.activeTenant.name}
                                  </div>
                                  <div className="text-[11px] text-[#6d6c6b] tabular-nums">
                                    {room.activeTenant.phone}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="px-3 py-3">
                              <div className="text-[12px] text-[#0c0a08] tabular-nums">{b.dueDate}</div>
                              {badge && (
                                <span
                                  className={`mt-1 inline-block rounded-[6px] border px-1.5 py-0.5 text-[10px] ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              )}
                            </td>

                            <td className="px-3 py-3 text-right tabular-nums">
                              <div className="text-[13px] text-[#0c0a08]">{formatRp(totalShow)}</div>
                              <div className="text-[11px] text-[#6d6c6b]">
                                Pokok {formatRp(principalShow)}
                                {b.accruedLateFee > 0 ? (
                                  <span className="text-[#0c0a08]">
                                    {' '}
                                    + Denda {formatRp(b.accruedLateFee)}
                                    {b.isMaxCapped
                                      ? ` (Cap ${b.maxFeePercentage}%)`
                                      : ` (${b.chargeableDays} hr)`}
                                  </span>
                                ) : b.isInGracePeriod ? (
                                  <span className="text-amber-700"> • Denda Rp 0 (Tenggang)</span>
                                ) : null}
                              </div>
                              {isOverdue && b.assessedLateFee > 0 && (
                                <span className="inline-block text-[10px] text-[#0c0a08]">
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
                                    className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-[#f4f2f0] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff] sm:min-h-[36px]"
                                    title="Akui denda secara akrual ke Piutang (102) & Pendapatan Denda (402)"
                                  >
                                    <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                                    Akui Denda
                                  </button>
                                )}

                                {/* Tombol Modal Pratinjau Pengingat WhatsApp 3 Tingkat */}
                                <button
                                  type="button"
                                  onClick={() => openWaReminderModal(room)}
                                  className="relative inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] sm:min-h-[36px]"
                                >
                                  <MessageSquareMore
                                    strokeWidth={1.75}
                                    className="h-3.5 w-3.5 text-[#0c0a08]"
                                    aria-hidden="true"
                                  />
                                  <span>Kirim WA</span>
                                  {isOverdue && (
                                    <span
                                      className="absolute -right-1 -top-1 inline-flex h-2 w-2 rounded-[2px] bg-[#0c0a08]"
                                      aria-hidden="true"
                                    />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openPaymentModal(room)}
                                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:min-h-[36px]"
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
              )}
            </section>
          </div>
        )}

        {/* ==================================================================
            TAB 3: TRANSAKSI (CHECK-IN, CHECK-OUT & DEPOSIT, PENGELUARAN)
           ================================================================== */}
        {activeSubTab === 'transactions' && (
          <section
            id="ops-panel-transactions"
            role="tabpanel"
            aria-labelledby="ops-tab-transactions"
            className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          >
            {/* Form 1: Check-In & Jurnal Akrual Otomatis */}
            <form
              onSubmit={onSubmitCheckIn}
              className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-5"
            >
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 border-b border-[#e5e7eb] pb-3">
                  <UserPlus className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <h3 className="text-[16px] text-[#0c0a08]">
                    Form Check-In &amp; Sewa Akrual
                  </h3>
                </div>

                <div>
                  <label
                    htmlFor="checkInRoomSelect"
                    className="mb-1 block text-[12px] text-[#6d6c6b]"
                  >
                    Pilih Kamar Tersedia
                  </label>
                  <select
                    id="checkInRoomSelect"
                    value={selectedCheckInRoom?.id || ''}
                    onChange={(e) => setCheckInForm((f) => ({ ...f, roomId: e.target.value }))}
                    disabled={availableRooms.length === 0}
                    className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none disabled:bg-[#f4f2f0] disabled:text-[#6d6c6b]"
                  >
                    {availableRooms.length === 0 ? (
                      <option value="">Semua kamar penuh</option>
                    ) : (
                      availableRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber} ({r.type}) - {formatRp(r.monthlyRate)}/bln
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkInNameInput"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      Nama Penghuni
                    </label>
                    <input
                      id="checkInNameInput"
                      type="text"
                      required
                      minLength={2}
                      placeholder="cth. Bagas Pratama"
                      value={checkInForm.name}
                      onChange={(e) => setCheckInForm((f) => ({ ...f, name: e.target.value }))}
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="checkInPhoneInput"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      No. WhatsApp
                    </label>
                    <input
                      id="checkInPhoneInput"
                      type="text"
                      required
                      minLength={8}
                      placeholder="0812xxxxxxxx"
                      value={checkInForm.phone}
                      onChange={(e) => setCheckInForm((f) => ({ ...f, phone: e.target.value }))}
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] px-3 py-2 text-[13px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkInDurationSelect"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      Termin Bayar
                    </label>
                    <select
                      id="checkInDurationSelect"
                      value={checkInForm.durationMonths}
                      onChange={(e) =>
                        setCheckInForm((f) => ({ ...f, durationMonths: Number(e.target.value) }))
                      }
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                    >
                      <option value={1}>1 Bulan (Langsung 401)</option>
                      <option value={3}>3 Bulan (Akrual 202)</option>
                      <option value={6}>6 Bulan (Akrual 202)</option>
                      <option value={12}>12 Bulan (Akrual 202)</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="checkInDepositInput"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      Uang Deposit (Rp)
                    </label>
                    <input
                      id="checkInDepositInput"
                      type="number"
                      min={0}
                      step={1}
                      value={checkInForm.depositAmount}
                      onChange={(e) =>
                        setCheckInForm((f) => ({ ...f, depositAmount: Number(e.target.value) }))
                      }
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] px-3 py-2 text-[13px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Auto Journal Preview */}
                <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3 text-[12px] tabular-nums">
                  <div className="ramp-caption mb-1 text-[#6d6c6b]">PRATINJAU JURNAL OTOMATIS:</div>
                  <div className="flex items-baseline justify-between gap-2 text-[#0c0a08]">
                    <span>Dr 101 Kas</span>
                    <span className="shrink-0 whitespace-nowrap">
                      {formatRp(checkInPreview.totalCash)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pl-3 text-[#6d6c6b]">
                    <span>Cr {checkInPreview.creditAccount}</span>
                    <span className="shrink-0 whitespace-nowrap text-[#0c0a08]">
                      {formatRp(checkInPreview.rentTotal)}
                    </span>
                  </div>
                  {checkInPreview.deposit > 0 && (
                    <div className="flex items-baseline justify-between gap-2 pl-3 text-[#6d6c6b]">
                      <span>Cr 201 Utang Deposit</span>
                      <span className="shrink-0 whitespace-nowrap text-[#0c0a08]">
                        {formatRp(checkInPreview.deposit)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={availableRooms.length === 0 || activeAction === 'checkin'}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] disabled:opacity-50"
              >
                {activeAction === 'checkin' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Catat Check-In &amp; Posting Jurnal
              </button>
            </form>

            {/* Form 2: Launcher Modal Check-Out & Rekonsiliasi Deposit */}
            <div className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-5">
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 border-b border-[#e5e7eb] pb-3">
                  <LogOut className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <h3 className="text-[16px] text-[#0c0a08]">
                    Check-Out &amp; Rekonsiliasi Deposit
                  </h3>
                </div>

                <p className="text-[13px] leading-relaxed text-[#6d6c6b]">
                  Pilih kamar terisi untuk membuka modal rekonsiliasi deposit (Akun 201), rincian potongan kerusakan/kebersihan, offset tunggakan, dan pratinjau jurnal majemuk otomatis.
                </p>

                <div>
                  <label
                    htmlFor="checkoutLauncherRoomSelect"
                    className="mb-1 block text-[12px] text-[#6d6c6b]"
                  >
                    Pilih Kamar &amp; Penghuni Aktif
                  </label>
                  <select
                    id="checkoutLauncherRoomSelect"
                    value={selectedLauncherRoom?.id || ''}
                    onChange={(e) => setSelectedCheckoutLauncherRoomId(e.target.value)}
                    disabled={occupiedRooms.length === 0}
                    className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none disabled:bg-[#f4f2f0] disabled:text-[#6d6c6b]"
                  >
                    {occupiedRooms.length === 0 ? (
                      <option value="">Tidak ada kamar terisi</option>
                    ) : (
                      occupiedRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber} - {r.activeTenant.name} (Deposit {formatRp(r.depositAmount)})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {selectedLauncherRoom && (
                  <div className="space-y-1.5 rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5 text-[12px] tabular-nums">
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6d6c6b]">Saldo Deposit (Akun 201):</span>
                      <span className="text-[#0c0a08]">
                        {formatRp(selectedLauncherRoom.depositAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[#6d6c6b]">Status Sewa:</span>
                      <span className="text-[#0c0a08]">
                        {selectedLauncherRoom.billing?.isOverdue
                          ? `Menunggak ${selectedLauncherRoom.billing.daysOverdue} hari`
                          : selectedLauncherRoom.billing?.paymentStatus || 'Lunas'}
                      </span>
                    </div>
                    {selectedLauncherRoom.billing?.totalAmountDue > 0 && (
                      <div className="flex justify-between gap-2 text-[#0c0a08]">
                        <span>Tunggakan + Est. Denda:</span>
                        <span>{formatRp(selectedLauncherRoom.billing.totalAmountDue)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!selectedLauncherRoom}
                onClick={() => selectedLauncherRoom && setCheckoutModalRoomId(selectedLauncherRoom.id)}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#1a1919] px-4 text-[13px] text-[#ffffff] transition-colors hover:bg-[#0c0a08] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4 text-[#e4f222]" aria-hidden="true" />
                Buka Modal Rekonsiliasi &amp; Checkout
              </button>
            </div>

            {/* Form 3: Pengeluaran & Fair Bill Split */}
            <form
              onSubmit={onSubmitExpense}
              className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-5 md:col-span-2 lg:col-span-1"
            >
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 border-b border-[#e5e7eb] pb-3">
                  <Receipt className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <h3 className="text-[16px] text-[#0c0a08]">
                    Pengeluaran &amp; Fair Bill Split
                  </h3>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="expenseCategorySelect"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      Kategori Akun
                    </label>
                    <select
                      id="expenseCategorySelect"
                      value={expenseForm.category}
                      onChange={(e) => setExpenseForm((f) => ({ ...f, category: e.target.value }))}
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                    >
                      <option value="MAINTENANCE">502 Maintenance</option>
                      <option value="UTILITY">501 Utilitas (Fair Bill)</option>
                      <option value="OPERATIONAL">503 Operasional</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="expenseRoomSelect"
                      className="mb-1 block text-[12px] text-[#6d6c6b]"
                    >
                      Ikat ke Kamar
                    </label>
                    <select
                      id="expenseRoomSelect"
                      value={expenseForm.roomId}
                      disabled={expenseForm.category !== 'MAINTENANCE'}
                      onChange={(e) => setExpenseForm((f) => ({ ...f, roomId: e.target.value }))}
                      className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 py-2 text-[13px] text-[#0c0a08] disabled:bg-[#f4f2f0] disabled:text-[#6d6c6b]"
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
                  <label
                    htmlFor="expenseDescInput"
                    className="mb-1 block text-[12px] text-[#6d6c6b]"
                  >
                    Deskripsi Pengeluaran
                  </label>
                  <input
                    id="expenseDescInput"
                    type="text"
                    required
                    minLength={3}
                    placeholder="cth. Servis AC kamar atau Tagihan Listrik Bersama"
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm((f) => ({ ...f, description: e.target.value }))}
                    className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] px-3 py-2 text-[13px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="expenseAmountInput"
                    className="mb-1 block text-[12px] text-[#6d6c6b]"
                  >
                    Nominal (Rp)
                  </label>
                  <input
                    id="expenseAmountInput"
                    type="number"
                    required
                    min={1000}
                    step={1}
                    placeholder="cth. 800000"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm((f) => ({ ...f, amount: e.target.value }))}
                    className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] px-3 py-2 text-[13px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
                  />
                </div>

                {expenseForm.category === 'UTILITY' && Number(expenseForm.amount) > 0 && (
                  <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3 text-[12px] text-[#0c0a08] tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      Estimasi Fair Bill Split ({activeTenants.length} penghuni aktif):
                    </div>
                    <p className="mt-1 text-[#6d6c6b]">
                      {activeTenants.length > 0
                        ? `${formatRp(Number(expenseForm.amount) / activeTenants.length)} / penghuni`
                        : 'Belum ada penghuni aktif'}
                    </p>
                  </div>
                )}

                {lastFairBillSplit && (
                  <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3 text-[12px] text-[#6d6c6b] tabular-nums">
                    <span className="text-[#0c0a08]">Fair Bill Terakhir:</span>{' '}
                    {formatRp(lastFairBillSplit.totalUtilityAmount)} ÷{' '}
                    {lastFairBillSplit.activeTenantsCount} ={' '}
                    <span className="text-[#0c0a08]">
                      {formatRp(lastFairBillSplit.fairSharePerTenant)}/penghuni
                    </span>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={activeAction === 'expense'}
                className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] disabled:opacity-50"
              >
                {activeAction === 'expense' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Catat Pengeluaran &amp; Jurnal Kas
              </button>
            </form>
          </section>
        )}

        {/* ==================================================================
            TAB 4: RIWAYAT (KUITANSI, PENGHUNI AKTIF, CHECKOUT, HARGA KAMAR)
           ================================================================== */}
        {activeSubTab === 'history' && (
          <div
            id="ops-panel-history"
            role="tabpanel"
            aria-labelledby="ops-tab-history"
            className="space-y-5"
          >
            {/* 4A. Riwayat Pembayaran Sewa & Kuitansi Digital */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <IconBadge icon={FileCheck2} tone="finance" size="md" />
                  <h3 className="text-[16px] text-[#0c0a08] tabular-nums">
                    Riwayat Pembayaran Sewa &amp; Kuitansi Digital ({paymentReceipts.length})
                  </h3>
                </div>
                <span className="text-[11px] text-[#6d6c6b]">
                  Otomatis diterbitkan setiap Catat Bayar • Siap Kirim WA &amp; Cetak PDF
                </span>
              </div>

              {paymentReceipts.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-[#d3d3d3] bg-[#f4f2f0] px-4 py-5 text-center text-[13px] text-[#6d6c6b]">
                  Belum ada kuitansi pembayaran tercatat.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-y border-[#e5e7eb] bg-[#f4f2f0] text-[11px] uppercase text-[#6d6c6b]">
                        <th className="px-3 py-2.5">No. Kuitansi</th>
                        <th className="px-3 py-2.5">Tgl Bayar</th>
                        <th className="px-3 py-2.5">Kamar &amp; Penyewa</th>
                        <th className="px-3 py-2.5">Periode Tagihan</th>
                        <th className="px-3 py-2.5 text-right">Pokok + Denda</th>
                        <th className="px-3 py-2.5 text-right">Total Lunas</th>
                        <th className="px-3 py-2.5 text-right">Dokumen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {paymentReceipts.map((rcp) => {
                        const receiptPayment = resolveReceiptPaymentInfo(rcp, kostProfile);
                        return (
                        <tr key={rcp.id} className="hover:bg-[#f4f2f0]/60">
                          <td className="px-3 py-2.5 text-[#0c0a08] tabular-nums">
                            <div>{rcp.receiptNumber}</div>
                            <div className="text-[11px] text-[#6d6c6b]">
                              {receiptPayment.methodLabel}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#6d6c6b] tabular-nums">
                            {rcp.paymentDate}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="mr-1.5 rounded-[6px] bg-[#1a1919] px-1.5 py-0.5 text-[11px] text-[#ffffff]">
                              {rcp.roomNumber}
                            </span>
                            <span className="text-[#0c0a08]">{rcp.tenantName}</span>
                          </td>
                          <td className="px-3 py-2.5 text-[11px] text-[#6d6c6b]">
                            {rcp.billingPeriod}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[11px] text-[#6d6c6b] tabular-nums">
                            {formatRp(rcp.baseRentAmount)}
                            {Number(rcp.lateFeePaid) > 0 && (
                              <span className="text-[#0c0a08]">
                                {' '}
                                + {formatRp(rcp.lateFeePaid)}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#0c0a08] tabular-nums">
                            {formatRp(rcp.totalPaid)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setWaReceiptId(rcp.id)}
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] sm:min-h-[34px]"
                              >
                                <MessageSquareMore className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Kirim WA</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveReceiptId(rcp.id)}
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff] sm:min-h-[34px]"
                              >
                                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Kuitansi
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

            {/* 4B. Daftar Penghuni Aktif */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6">
              <div className="mb-4 flex items-center gap-2">
                <Users className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                <h3 className="text-[16px] text-[#0c0a08] tabular-nums">
                  Daftar Penghuni Aktif ({activeTenants.length})
                </h3>
              </div>

              {activeTenants.length === 0 ? (
                <div className="flex flex-col items-start justify-between gap-3 rounded-[12px] border border-dashed border-[#d3d3d3] bg-[#f4f2f0] p-4 sm:flex-row sm:items-center">
                  <p className="text-[13px] text-[#6d6c6b]">
                    Belum ada penghuni aktif terdaftar.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('transactions')}
                    className="inline-flex min-h-[44px] shrink-0 items-center rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                  >
                    Catat Check-In Baru
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-y border-[#e5e7eb] bg-[#f4f2f0] text-[11px] uppercase text-[#6d6c6b]">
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
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {activeTenants.map((t) => {
                        const roomObj = rooms.find((r) => r.id === t.roomId);
                        const badge = getPaymentBadge(roomObj?.billing);
                        return (
                          <tr key={t.id} className="hover:bg-[#f4f2f0]/60">
                            <td className="px-3 py-2.5 text-[#0c0a08] tabular-nums">
                              {t.room?.roomNumber}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="text-[#0c0a08]">{t.name}</div>
                              <div className="text-[11px] text-[#6d6c6b] tabular-nums">{t.phone}</div>
                            </td>
                            <td className="px-3 py-2.5 text-[#6d6c6b] tabular-nums">
                              {formatDateId(t.checkInDate)}
                            </td>
                            <td className="px-3 py-2.5 text-[#0c0a08] tabular-nums">
                              {t.dueDate || '-'}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {t.prepaidMonthsRemaining > 0 ? (
                                <span className="rounded-[6px] bg-[#f4f2f0] px-1.5 py-0.5 text-[#0c0a08]">
                                  {t.prepaidMonthsRemaining} bulan
                                </span>
                              ) : (
                                <span className="text-[#6d6c6b]">Bulanan</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right text-[#0c0a08] tabular-nums">
                              {formatRp(t.depositAmount)}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {badge && (
                                <span
                                  className={`inline-block rounded-[6px] border px-2 py-0.5 text-[10.5px] ${badge.className}`}
                                >
                                  {badge.label}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => roomObj && setCheckoutModalRoomId(roomObj.id)}
                                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff] sm:min-h-[34px]"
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
              )}
            </section>

            {/* 4C. Riwayat Checkout & Audit Rekonsiliasi Deposit */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <h3 className="text-[16px] text-[#0c0a08] tabular-nums">
                    Riwayat Checkout &amp; Audit Rekonsiliasi Deposit ({checkoutHistory.length})
                  </h3>
                </div>
                <span className="text-[11px] text-[#6d6c6b]">
                  Tersimpan persisten di localStorage • Audit Akun 201 &amp; Berita Acara PDF
                </span>
              </div>

              {checkoutHistory.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-[#d3d3d3] bg-[#f4f2f0] px-4 py-5 text-center text-[13px] text-[#6d6c6b]">
                  Belum ada riwayat checkout penghuni. Klik tombol Checkout pada kamar terisi untuk
                  menguji rekonsiliasi deposit, tenggat transfer, dan Berita Acara PDF.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-y border-[#e5e7eb] bg-[#f4f2f0] text-[11px] uppercase text-[#6d6c6b]">
                        <th className="px-3 py-2.5">Tgl Keluar / BA</th>
                        <th className="px-3 py-2.5">Kamar &amp; Penghuni</th>
                        <th className="px-3 py-2.5 text-right">Deposit &amp; Potongan</th>
                        <th className="px-3 py-2.5 text-right">Penyelesaian Kas</th>
                        <th className="px-3 py-2.5">Tenggat &amp; Status Transfer</th>
                        <th className="px-3 py-2.5">Catatan &amp; Bukti</th>
                        <th className="px-3 py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {checkoutHistory.map((item) => {
                        const isWaitingTransfer = item.refundStatus === 'Menunggu Transfer';
                        return (
                          <tr key={item.id} className="hover:bg-[#f4f2f0]/60">
                            <td className="px-3 py-2.5 text-[#6d6c6b] tabular-nums">
                              <div className="text-[#0c0a08]">{item.checkoutDate}</div>
                              <span className="block text-[10px] text-[#6d6c6b]">
                                {item.handoverNumber || `#CO-${item.id}`}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="mr-1.5 rounded-[6px] bg-[#1a1919] px-1.5 py-0.5 text-[11px] text-[#ffffff]">
                                {item.roomNumber}
                              </span>
                              <span className="text-[#0c0a08]">{item.tenantName}</span>
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              <div className="text-[#0c0a08]">Dep: {formatRp(item.depositAmount)}</div>
                              <div className="text-[11px] text-[#6d6c6b]">
                                Pot: {formatRp((item.totalDeductions || 0) + (item.unpaidRentSettlement || 0))}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              {item.extraCashCollected > 0 ? (
                                <span className="text-[#0c0a08]">
                                  +Bayar {formatRp(item.extraCashCollected)}
                                </span>
                              ) : (
                                <span className="text-[#0c0a08]">
                                  Refund {formatRp(item.netRefund)}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              <div className="text-[11px] text-[#6d6c6b]">
                                Tenggat:{' '}
                                <span className="text-[#0c0a08]">{item.refundDeadlineDate || '-'}</span>
                              </div>
                              <span
                                className={`mt-1 inline-block rounded-[6px] border px-1.5 py-0.5 text-[10px] ${
                                  isWaitingTransfer
                                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                                    : 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]'
                                }`}
                              >
                                {item.refundStatus || (item.netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil')}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[#6d6c6b]">
                              <div>{item.notes || '-'}</div>
                              {item.evidencePhotoUrl && (
                                <a
                                  href={item.evidencePhotoUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#0c0a08] underline"
                                >
                                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
                                    className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] bg-[#e4f222] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:min-h-[34px]"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    Tandai Sudah Ditransfer
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setHandoverPrintEntry(item)}
                                  className="inline-flex min-h-[44px] items-center gap-1 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-2.5 text-[11px] text-[#0c0a08] transition-colors hover:bg-[#1a1919] hover:text-[#ffffff] sm:min-h-[34px]"
                                >
                                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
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

            {/* 4D. Riwayat Perubahan Harga & Spesifikasi Kamar */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
                  <h3 className="text-[16px] text-[#0c0a08] tabular-nums">
                    Riwayat Perubahan Harga &amp; Spesifikasi Kamar ({roomPriceHistory.length})
                  </h3>
                </div>
                <span className="text-[11px] text-[#6d6c6b]">
                  Log Audit Tarif Standar • Aman Terhadap Kontrak Akrual Berjalan
                </span>
              </div>

              {roomPriceHistory.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-[#d3d3d3] bg-[#f4f2f0] px-4 py-5 text-center text-[13px] text-[#6d6c6b]">
                  Belum ada riwayat perubahan tarif kamar. Klik ikon Edit (Pensil) pada kartu kamar di
                  tab Kamar untuk mengubah fasilitas atau tarif standar kamar.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-y border-[#e5e7eb] bg-[#f4f2f0] text-[11px] uppercase text-[#6d6c6b]">
                        <th className="px-3 py-2.5">Tanggal</th>
                        <th className="px-3 py-2.5">Kamar</th>
                        <th className="px-3 py-2.5 text-right">Harga Lama</th>
                        <th className="px-3 py-2.5 text-right">Harga Baru</th>
                        <th className="px-3 py-2.5">Alasan Perubahan</th>
                        <th className="px-3 py-2.5 text-right">Cakupan Kontrak</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e7eb]">
                      {roomPriceHistory.map((h) => (
                        <tr key={h.id} className="hover:bg-[#f4f2f0]/60">
                          <td className="px-3 py-2.5 text-[#6d6c6b] tabular-nums">{h.date}</td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-[6px] bg-[#1a1919] px-1.5 py-0.5 text-[11px] text-[#ffffff]">
                              {h.roomNumber}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#6d6c6b] tabular-nums">
                            {formatRp(h.oldPrice)}
                          </td>
                          <td className="px-3 py-2.5 text-right text-[#0c0a08] tabular-nums">
                            {formatRp(h.newPrice)}
                          </td>
                          <td className="px-3 py-2.5 text-[#6d6c6b]">{h.reason}</td>
                          <td className="px-3 py-2.5 text-right text-[11px]">
                            {h.appliedToCurrentTenant ? (
                              <span className="rounded-[6px] border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-800">
                                Tagihan Bulan Depan
                              </span>
                            ) : (
                              <span className="rounded-[6px] border border-[#e5e7eb] bg-[#f4f2f0] px-2 py-0.5 text-[#0c0a08]">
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
          </div>
        )}

        {/* ==================================================================
            MODALS (ACTIVE ACROSS ALL SUB-TABS)
           ================================================================== */}
        {checkoutModalRoom && (
          <CheckoutReconciliationModal
            room={checkoutModalRoom}
            onClose={() => setCheckoutModalRoomId(null)}
            onConfirm={onConfirmCheckout}
            onOpenPrintPreview={(draftEntry) => setHandoverPrintEntry(draftEntry)}
          />
        )}

        {editingRoom && (
          <RoomEditorModal
            room={editingRoom}
            priceHistory={roomPriceHistory}
            onClose={() => setEditingRoomId(null)}
            onSave={onSaveRoomSpecs}
          />
        )}

        {isAddRoomModalOpen && (
          <AddRoomModal
            existingRoomsCount={rooms.length}
            onClose={() => setIsAddRoomModalOpen(false)}
            onAddSingle={addRoom}
            onAddBulk={addBulkRooms}
          />
        )}

        {waReminderRoom && (
          <WhatsAppReminderModal
            room={waReminderRoom}
            initialLevel={waReminderTarget?.initialLevel}
            lateFeePolicy={lateFeePolicy}
            kostProfile={kostProfile}
            onClose={() => setWaReminderTarget(null)}
            onNotify={showToast}
          />
        )}

        {/* Modal Konfirmasi Pembayaran Sewa & Denda (Catat Bayar) */}
        {paymentModalRoom && paymentModalPreview && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/55 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="paymentModalTitle"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isPaymentQrisOpen) closePaymentModal();
            }}
          >
            <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-[16px] border border-[#0c0a08] bg-[#ffffff]">
              <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4">
                <div>
                  <span className="ramp-caption block text-[#6d6c6b]">
                    KONFIRMASI PEMBAYARAN SEWA &amp; TERBITKAN KUITANSI
                  </span>
                  <h3 id="paymentModalTitle" className="text-[18px] leading-[1.3] text-[#0c0a08]">
                    Kamar {paymentModalRoom.roomNumber}: {paymentModalRoom.activeTenant?.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={closePaymentModal}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] transition-colors hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
                  aria-label="Tutup modal pembayaran"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5 text-xs tabular-nums sm:grid-cols-2">
                  <div>
                    <span className="block text-[10px] uppercase text-[#6d6c6b]">Jatuh Tempo Saat Ini</span>
                    <span className="text-[#0c0a08]">{paymentModalRoom.billing.dueDate}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase text-[#6d6c6b]">Status Keterlambatan</span>
                    <span
                      className={
                        paymentModalPreview.daysOverdue > 0
                          ? paymentModalPreview.isInGracePeriod
                            ? 'text-amber-700'
                            : 'text-[#0c0a08]'
                          : 'text-[#0c0a08]'
                      }
                    >
                      {paymentModalPreview.daysOverdue > 0
                        ? paymentModalPreview.isInGracePeriod
                          ? `Telat ${paymentModalPreview.daysOverdue} hr (Masa Tenggang)`
                          : `Menunggak ${paymentModalPreview.daysOverdue} hr (${paymentModalPreview.chargeableDays} hr efektif)`
                        : paymentModalRoom.billing.paymentStatus}
                    </span>
                  </div>
                </div>

                {/* Metode Pembayaran */}
                <div className="space-y-2 text-xs">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <label htmlFor="paymentMethodSelect" className="text-[#6d6c6b]">
                      Metode Pembayaran:
                    </label>
                    <select
                      id="paymentMethodSelect"
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="min-h-[44px] rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3 py-1.5 text-[13px] text-[#0c0a08] focus:border-[#0c0a08]"
                    >
                      {PAYMENT_METHOD_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>

                  {paymentMethod === 'Transfer Bank' && (
                    <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] px-3 py-2 text-[12px] text-[#6d6c6b]">
                      {hasBankPaymentInfo(kostProfile) ? (
                        <span className="tabular-nums">
                          Rekening tujuan:{' '}
                          <span className="text-[#0c0a08]">
                            {formatBankTransferSummary(kostProfile)}
                          </span>
                        </span>
                      ) : (
                        <span>
                          Rekening bank belum diatur di Atur Profil Kos. Pembayaran tetap bisa
                          dicatat.
                        </span>
                      )}
                    </div>
                  )}

                  {paymentMethod === 'QRIS' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] px-3 py-2 text-[12px] text-[#6d6c6b]">
                      <span>
                        {hasQrisImage(kostProfile)
                          ? 'QRIS kos tersedia untuk dipindai penghuni.'
                          : 'Gambar QRIS belum diunggah di Atur Profil Kos. Pembayaran tetap bisa dicatat.'}
                      </span>
                      {hasQrisImage(kostProfile) && (
                        <button
                          type="button"
                          onClick={() => setIsPaymentQrisOpen(true)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lihat QRIS</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Rincian Pokok & Opsi Denda */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="text-[#6d6c6b]">Pokok Sewa Bulanan</span>
                    <span className="text-[14px] text-[#0c0a08]">{formatRp(paymentModalPreview.principal)}</span>
                  </div>

                  {paymentModalPreview.daysOverdue > 0 && (
                    <div className="space-y-2 rounded-[10px] border border-[#0c0a08] bg-[#f4f2f0] p-3">
                      <div className="flex items-center justify-between gap-3">
                        <label
                          htmlFor="includeLateFeeCheckbox"
                          className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[#0c0a08]"
                        >
                          <input
                            id="includeLateFeeCheckbox"
                            type="checkbox"
                            checked={includeLateFee}
                            onChange={(e) => setIncludeLateFee(e.target.checked)}
                            className="h-4 w-4 accent-[#1a1919]"
                          />
                          <span>
                            Sertakan Denda Keterlambatan
                            {paymentModalPreview.isMaxCapped
                              ? ` (Cap Maks ${lateFeePolicy.maxFeePercentage}%)`
                              : ''}
                          </span>
                        </label>
                        <span className="text-[#0c0a08] tabular-nums">
                          {formatRp(paymentModalPreview.lateFeeToCharge)}
                        </span>
                      </div>

                      {paymentModalPreview.isInGracePeriod ? (
                        <p className="text-[11px] text-amber-800">
                          Masih dalam masa tenggang ({lateFeePolicy.gracePeriodDays} hari), denda berjalan Rp 0.
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6d6c6b]">
                          <span>
                            {paymentModalPreview.chargeableDays} hr setelah tenggang × tarif/hari (maks{' '}
                            {formatRp(paymentModalPreview.maxCap)}):
                          </span>
                          <div className="inline-flex min-h-[36px] items-center gap-1 rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-2.5 py-1">
                            <span>Rp</span>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              aria-label="Tarif denda per hari"
                              value={customLateFeePerDay}
                              onChange={(e) => setCustomLateFeePerDay(Number(e.target.value) || 0)}
                              className="w-20 bg-transparent text-right text-[#0c0a08] tabular-nums focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between rounded-[10px] border border-[#0c0a08] bg-[#1a1919] px-3.5 py-2.5 text-[14px] text-[#ffffff] tabular-nums">
                    <span>TOTAL DITERIMA (KAS 101)</span>
                    <span className="text-[#e4f222]">{formatRp(paymentModalPreview.totalCash)}</span>
                  </div>
                </div>

                {/* Pratinjau Ayat Jurnal Otomatis */}
                <div className="rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5 text-[12px] tabular-nums">
                  <div className="ramp-caption mb-1.5 text-[#6d6c6b]">
                    PRATINJAU JURNAL OTOMATIS (PUSAT AKUNTANSI):
                  </div>
                  <div className="flex justify-between text-[#0c0a08]">
                    <span>Dr 101 Kas</span>
                    <span>{formatRp(paymentModalPreview.totalCash)}</span>
                  </div>
                  {paymentModalPreview.credit102 > 0 && (
                    <div className="flex justify-between pl-3 text-[#6d6c6b]">
                      <span>Cr 102 Piutang Sewa Penghuni</span>
                      <span className="text-[#0c0a08]">{formatRp(paymentModalPreview.credit102)}</span>
                    </div>
                  )}
                  {paymentModalPreview.credit401 > 0 && (
                    <div className="flex justify-between pl-3 text-[#6d6c6b]">
                      <span>Cr 401 Pendapatan Sewa Kamar</span>
                      <span className="text-[#0c0a08]">{formatRp(paymentModalPreview.credit401)}</span>
                    </div>
                  )}
                  {paymentModalPreview.credit402 > 0 && (
                    <div className="flex justify-between pl-3 text-[#6d6c6b]">
                      <span>Cr 402 Pendapatan Denda &amp; Utilitas</span>
                      <span className="text-[#0c0a08]">{formatRp(paymentModalPreview.credit402)}</span>
                    </div>
                  )}
                  {paymentModalPreview.waivedAssessedLateFee > 0 && (
                    <div className="mt-1.5 border-t border-dashed border-[#d3d3d3] pt-1.5 text-[#0c0a08]">
                      + Jurnal Pembalik Waiver Denda: Dr 402 / Cr 102 (
                      {formatRp(paymentModalPreview.waivedAssessedLateFee)})
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={closePaymentModal}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={onConfirmRentPayment}
                  disabled={activeAction === 'payment'}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Konfirmasi Bayar &amp; Terbitkan Kuitansi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Kuitansi Digital Resmi (Printable Isolated Card) */}
      {activeReceipt && (
        <PaymentReceiptModal
          receipt={activeReceipt}
          onClose={() => setActiveReceiptId(null)}
          onShowToast={showToast}
        />
      )}

      {/* Modal Pratinjau Kirim Kuitansi Digital ke WhatsApp */}
      {waReceipt && (
        <ReceiptWhatsAppModal
          receipt={waReceipt}
          tenantPhone={waReceiptPhone}
          kostProfile={kostProfile}
          onClose={() => setWaReceiptId(null)}
          onNotify={showToast}
        />
      )}

      {/* Pop-up QRIS dari Modal Catat Bayar */}
      {isPaymentQrisOpen && (
        <QrisModal
          kostProfile={kostProfile}
          onClose={() => setIsPaymentQrisOpen(false)}
          onNotify={showToast}
        />
      )}

      {/* Modal Berita Acara Checkout PDF (Printable Isolated Card) */}
      {handoverPrintEntry && (
        <CheckoutHandoverPrintModal
          entry={handoverPrintEntry}
          onClose={() => setHandoverPrintEntry(null)}
        />
      )}
    </div>
  );
}
