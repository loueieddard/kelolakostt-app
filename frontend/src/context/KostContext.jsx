import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  applyAddBulkRooms,
  applyAddRoom,
  applyAssessLateFee,
  applyCheckIn,
  applyCheckOut,
  applyDeleteRoom,
  applyMarkCheckoutRefundTransferred,
  applyMonthlyClosing,
  applyOwnerDraw,
  applyRecordExpense,
  applyRecordRentPayment,
  applyRoomCheckout,
  applyUpdateCashAllocationRules,
  applyUpdateKostProfile,
  applyUpdateLateFeePolicy,
  applyUpdateRoomSpecsAndPricing,
  computeCashAllocation,
  computeDashboardAnalytics,
  computeEnrichedRooms,
  computeEnrichedTenants,
  computeFinancialStatements,
  computeReceivablesAging,
  computeWhatIfSimulation,
  createEmptyState,
  loadInitialState,
  normalizeCashAllocationRules,
  normalizeKostProfile,
  normalizeLateFeePolicy,
  saveStateToStorage,
} from '../engine/kostEngine';
import { generateFinancialStatements as computeStatementsForPeriod } from '../utils/financialReports';

const KostContext = createContext(null);

export function KostProvider({ children }) {
  // Database persisten 100% lokal di browser (localStorage) — siap deploy statis Netlify
  const [ledgerState, setLedgerState] = useState(() => loadInitialState());
  const [activeAction, setActiveAction] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ id: Date.now(), type, message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);
  const clearError = useCallback(() => setError(null), []);

  // Auto-hide toast after 4s
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Helper atomik: simpan ke React state & localStorage secara sinkron
  const commitState = useCallback((nextState) => {
    saveStateToStorage(nextState, { throwOnError: true });
    setLedgerState(nextState);
  }, []);

  // Laporan keuangan, KOST-Index, rooms, tenants & aging piutang dihitung real-time di memori browser
  const reports = useMemo(
    () => computeFinancialStatements(ledgerState),
    [ledgerState]
  );

  const rooms = useMemo(
    () => computeEnrichedRooms(ledgerState),
    [ledgerState]
  );

  const tenants = useMemo(
    () => computeEnrichedTenants(ledgerState),
    [ledgerState]
  );

  const receivablesAging = useMemo(
    () => computeReceivablesAging(rooms),
    [rooms]
  );

  const dashboard = useMemo(
    () => computeDashboardAnalytics(ledgerState, reports),
    [ledgerState, reports]
  );

  const kostProfile = useMemo(
    () => normalizeKostProfile(ledgerState.kostProfile),
    [ledgerState.kostProfile]
  );

  const cashAllocationRules = useMemo(
    () => normalizeCashAllocationRules(ledgerState.cashAllocationRules),
    [ledgerState.cashAllocationRules]
  );

  const cashAllocation = useMemo(
    () => computeCashAllocation(reports, cashAllocationRules, ledgerState.journals),
    [reports, cashAllocationRules, ledgerState.journals]
  );

  const lateFeePolicy = useMemo(
    () => normalizeLateFeePolicy(ledgerState.lateFeePolicy),
    [ledgerState.lateFeePolicy]
  );

  /**
   * Identitas Properti Kos Pemilik (`kostProfile`)
   */
  const updateKostProfile = useCallback(
    (newProfile) => {
      setActiveAction('kost_profile');
      setError(null);
      try {
        const result = applyUpdateKostProfile(ledgerState, newProfile);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, kostProfile: result.kostProfile };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Manajemen Dinamis Kamar: Tambah 1 Kamar (`addRoom`)
   */
  const addRoom = useCallback(
    (roomData) => {
      setActiveAction('add_room');
      setError(null);
      try {
        const result = applyAddRoom(ledgerState, roomData);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, room: result.room };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Manajemen Dinamis Kamar: Tambah Banyak Kamar Sekaligus (`addBulkRooms`)
   */
  const addBulkRooms = useCallback(
    (bulkData) => {
      setActiveAction('add_bulk_rooms');
      setError(null);
      try {
        const result = applyAddBulkRooms(ledgerState, bulkData);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, rooms: result.rooms };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Manajemen Dinamis Kamar: Hapus Unit Kamar Kosong (`deleteRoom`)
   */
  const deleteRoom = useCallback(
    (roomId) => {
      setActiveAction('delete_room');
      setError(null);
      try {
        const result = applyDeleteRoom(ledgerState, roomId);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, deletedRoom: result.deletedRoom };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * PAKET B: Update konfigurasi persentase cadangan kas & target prive bulanan
   */
  const updateCashAllocationRules = useCallback(
    (newRules) => {
      setActiveAction('cash_rules');
      setError(null);
      try {
        const result = applyUpdateCashAllocationRules(ledgerState, newRules);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, cashAllocationRules: result.cashAllocationRules };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * PAKET B: Tandai pengembalian sisa deposit checkout sudah ditransfer
   */
  const markCheckoutRefundTransferred = useCallback(
    (checkoutId) => {
      setActiveAction('refund_transfer');
      setError(null);
      try {
        const result = applyMarkCheckoutRefundTransferred(ledgerState, checkoutId);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, historyEntry: result.historyEntry };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * PAKET B: Editor Spesifikasi Fasilitas & Harga Kamar (Aman Terhadap Kontrak Akrual)
   */
  const updateRoomSpecsAndPricing = useCallback(
    (roomId, specData) => {
      setActiveAction('room_edit');
      setError(null);
      try {
        const result = applyUpdateRoomSpecsAndPricing(ledgerState, roomId, specData);
        commitState(result.nextState);
        showToast('success', result.message);
        return {
          ok: true,
          room: result.room,
          priceHistoryEntry: result.priceHistoryEntry,
        };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Update aturan denda keterlambatan fleksibel (Grace Period, Denda Harian, Batas Maks %)
   */
  const updateLateFeePolicy = useCallback(
    (newPolicy) => {
      setActiveAction('policy');
      setError(null);
      try {
        const result = applyUpdateLateFeePolicy(ledgerState, newPolicy);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, lateFeePolicy: result.lateFeePolicy };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 4 + PAKET B: Selector rekomendasi alokasi kas aman (5 Kantong Kas Akrual)
   */
  const calculateCashAllocation = useCallback(
    () => computeCashAllocation(reports, cashAllocationRules, ledgerState.journals),
    [reports, cashAllocationRules, ledgerState.journals]
  );

  /**
   * Reset seluruh data kamar, penghuni, jurnal, kuitansi, dan 14 akun CoA ke Rp 0
   * saat pemilik membuat profil kos baru. Status bersih tersimpan di localStorage.
   */
  const resetAllToZero = useCallback(
    (newProfile) => {
      setActiveAction('reset_zero');
      setError(null);
      try {
        const cleanState = createEmptyState(newProfile);
        commitState(cleanState);
        showToast(
          'success',
          `Profil kos "${cleanState.kostProfile.kostName}" dimulai dari nol (0 kamar, saldo Rp 0).`
        );
        return { ok: true, kostProfile: cleanState.kostProfile };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [commitState, showToast]
  );

  /**
   * Check-In penghuni baru (1 bulan -> 401, >1 bulan -> 202, Deposit -> 201)
   */
  const handleCheckIn = useCallback(
    (payload) => {
      setActiveAction('checkin');
      setError(null);
      try {
        const result = applyCheckIn(ledgerState, payload);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 1: Catat Pembayaran Sewa (+ opsi denda keterlambatan) & posting jurnal otomatis
   */
  const recordRentPayment = useCallback(
    (
      roomId,
      includeLateFee = true,
      customLateFeePerDay = null,
      paymentMethod = null
    ) => {
      setActiveAction('payment');
      setError(null);
      try {
        const result = applyRecordRentPayment(
          ledgerState,
          roomId,
          includeLateFee,
          customLateFeePerDay,
          paymentMethod
        );
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, summary: result.paymentSummary, receipt: result.receipt };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 1: Akui Denda Keterlambatan secara Akrual (Dr 102 Piutang / Cr 402 Pendapatan Denda)
   */
  const assessLateFee = useCallback(
    (roomId) => {
      setActiveAction('late_fee');
      setError(null);
      try {
        const result = applyAssessLateFee(ledgerState, roomId);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, assessedAmount: result.assessedAmount };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 2: Checkout Penghuni & Rekonsiliasi Deposit Majemuk (Akun 201) + Audit checkoutHistory
   */
  const processRoomCheckout = useCallback(
    (roomId, checkoutData) => {
      setActiveAction('checkout');
      setError(null);
      try {
        const result = applyRoomCheckout(ledgerState, roomId, checkoutData);
        commitState(result.nextState);
        showToast('success', result.message);
        return {
          ok: true,
          historyEntry: result.historyEntry,
          reconciliation: result.reconciliation,
          journal: result.journal,
        };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Check-Out & rekonsiliasi deposit (201 -> 101 Kas & 402 Denda)
   */
  const handleCheckOut = useCallback(
    (payload) => {
      setActiveAction('checkout');
      setError(null);
      try {
        const result = applyCheckOut(ledgerState, payload);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Pengeluaran operasional / utilitas (Fair Bill Split) / maintenance kamar
   */
  const handleRecordExpense = useCallback(
    (payload) => {
      setActiveAction('expense');
      setError(null);
      try {
        const result = applyRecordExpense(ledgerState, payload);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true, fairBillSplit: result.fairBillSplit };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * Tutup Buku & Amortisasi Bulanan (202 -> 401 & 504 -> 104)
   */
  const handleMonthlyClosing = useCallback(
    (depreciationAmount = 1000000) => {
      setActiveAction('closing');
      setError(null);
      try {
        const result = applyMonthlyClosing(ledgerState, depreciationAmount);
        commitState(result.nextState);
        showToast('success', result.message);
        return { ok: true };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 4: Pencatatan Penarikan Pribadi Pemilik / Prive (Debit 302 Prive / Kredit 101 Kas)
   */
  const recordOwnerDraw = useCallback(
    (amount, notes = '') => {
      setActiveAction('prive');
      setError(null);
      try {
        const result = applyOwnerDraw(ledgerState, amount, notes);
        commitState(result.nextState);
        showToast('success', result.message);
        return {
          ok: true,
          amountDrawn: result.amountDrawn,
          remainingCash: result.remainingCash,
          journal: result.journal,
        };
      } catch (err) {
        setError(err.message);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [ledgerState, commitState, showToast]
  );

  /**
   * TAHAP 3: Selector terpusat laporan keuangan (Laba Rugi, Jembatan Akrual vs Kas, Arus Kas) per filter periode
   */
  const generateFinancialStatements = useCallback(
    (periodFilter = 'ALL') => computeStatementsForPeriod(ledgerState.journals, periodFilter),
    [ledgerState.journals]
  );

  /**
   * Kalkulasi Lab Simulator What-If secara instan di memori browser (Read-Only, 0ms latency)
   */
  const runWhatIfSimulation = useCallback(
    (params) => computeWhatIfSimulation(ledgerState, reports, params),
    [ledgerState, reports]
  );

  const value = useMemo(
    () => ({
      dashboard,
      rooms,
      tenants,
      reports,
      receivablesAging,
      kostProfile,
      cashAllocation,
      cashAllocationRules,
      lateFeePolicy,
      paymentReceipts: ledgerState.paymentReceipts || [],
      checkoutHistory: ledgerState.checkoutHistory || [],
      roomPriceHistory: ledgerState.roomPriceHistory || [],
      lastFairBillSplit: ledgerState.lastFairBillSplit || null,
      isInitialLoading: false,
      activeAction,
      error,
      toast,
      resetAllToZero,
      updateKostProfile,
      updateProfile: updateKostProfile,
      addRoom,
      addBulkRooms,
      deleteRoom,
      updateRoomSpec: updateRoomSpecsAndPricing,
      handleCheckIn,
      handleCheckOut,
      processRoomCheckout,
      markCheckoutRefundTransferred,
      updateRoomSpecsAndPricing,
      handleRecordExpense,
      handleMonthlyClosing,
      recordRentPayment,
      assessLateFee,
      updateLateFeePolicy,
      updateCashAllocationRules,
      recordOwnerDraw,
      calculateCashAllocation,
      generateFinancialStatements,
      runWhatIfSimulation,
      showToast,
      clearError,
      clearToast,
    }),
    [
      dashboard,
      rooms,
      tenants,
      reports,
      receivablesAging,
      kostProfile,
      cashAllocation,
      cashAllocationRules,
      lateFeePolicy,
      ledgerState.paymentReceipts,
      ledgerState.checkoutHistory,
      ledgerState.roomPriceHistory,
      ledgerState.lastFairBillSplit,
      activeAction,
      error,
      toast,
      resetAllToZero,
      updateKostProfile,
      addRoom,
      addBulkRooms,
      deleteRoom,
      handleCheckIn,
      handleCheckOut,
      processRoomCheckout,
      markCheckoutRefundTransferred,
      updateRoomSpecsAndPricing,
      handleRecordExpense,
      handleMonthlyClosing,
      recordRentPayment,
      assessLateFee,
      updateLateFeePolicy,
      updateCashAllocationRules,
      recordOwnerDraw,
      calculateCashAllocation,
      generateFinancialStatements,
      runWhatIfSimulation,
      showToast,
      clearError,
      clearToast,
    ]
  );

  return <KostContext.Provider value={value}>{children}</KostContext.Provider>;
}

export function useKost() {
  const ctx = useContext(KostContext);
  if (!ctx) {
    throw new Error('useKost() harus digunakan di dalam <KostProvider>.');
  }
  return ctx;
}
