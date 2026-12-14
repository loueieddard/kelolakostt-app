import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  applyCheckIn,
  applyCheckOut,
  applyMonthlyClosing,
  applyRecordExpense,
  computeDashboardAnalytics,
  computeEnrichedRooms,
  computeEnrichedTenants,
  computeFinancialStatements,
  computeWhatIfSimulation,
  createSeededState,
  loadInitialState,
  saveStateToStorage,
} from '../engine/kostEngine';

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
    saveStateToStorage(nextState);
    setLedgerState(nextState);
  }, []);

  // Laporan keuangan, KOST-Index, rooms & tenants dihitung real-time di memori browser
  const reports = useMemo(
    () => computeFinancialStatements(ledgerState),
    [ledgerState]
  );

  const dashboard = useMemo(
    () => computeDashboardAnalytics(ledgerState, reports),
    [ledgerState, reports]
  );

  const rooms = useMemo(
    () => computeEnrichedRooms(ledgerState),
    [ledgerState]
  );

  const tenants = useMemo(
    () => computeEnrichedTenants(ledgerState),
    [ledgerState]
  );

  /**
   * Reset & isi ulang data dummy 10 kamar + saldo awal + transaksi akrual + 1 tutup buku (Neraca Seimbang Rp 0)
   */
  const seedDummyData = useCallback(() => {
    setActiveAction('seed');
    setError(null);
    try {
      const freshState = createSeededState();
      commitState(freshState);
      showToast(
        'success',
        'Data dummy 10 kamar & siklus akrual 1 bulan berhasil dimuat ulang (Neraca Seimbang Rp 0).'
      );
      return { ok: true };
    } catch (err) {
      setError(err.message);
      showToast('error', err.message);
      return { ok: false, error: err.message };
    } finally {
      setActiveAction(null);
    }
  }, [commitState, showToast]);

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
      lastFairBillSplit: ledgerState.lastFairBillSplit || null,
      isInitialLoading: false,
      activeAction,
      error,
      toast,
      seedDummyData,
      handleCheckIn,
      handleCheckOut,
      handleRecordExpense,
      handleMonthlyClosing,
      runWhatIfSimulation,
      clearError,
      clearToast,
    }),
    [
      dashboard,
      rooms,
      tenants,
      reports,
      ledgerState.lastFairBillSplit,
      activeAction,
      error,
      toast,
      seedDummyData,
      handleCheckIn,
      handleCheckOut,
      handleRecordExpense,
      handleMonthlyClosing,
      runWhatIfSimulation,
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
