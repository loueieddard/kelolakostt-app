import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { apiRequest, API_BASE_URL } from '../services/apiClient';

const KostContext = createContext(null);

export function KostProvider({ children }) {
  // Data state sinkron dari REST API Backend (tanpa localStorage)
  const [dashboard, setDashboard] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [reports, setReports] = useState(null);
  const [lastFairBillSplit, setLastFairBillSplit] = useState(null);

  // Loading & Error states
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [activeAction, setActiveAction] = useState(null); // 'seed' | 'checkin' | 'checkout' | 'expense' | 'closing' | null
  const [error, setError] = useState(null);
  const [isBackendOffline, setIsBackendOffline] = useState(false);
  const [toast, setToast] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const showToast = useCallback((type, message) => {
    setToast({ id: Date.now(), type, message });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);
  const clearError = useCallback(() => setError(null), []);

  // Auto-hide toast after 4.5s
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleApiFailure = useCallback((err) => {
    if (err?.name === 'AbortError') return;
    const offline = Boolean(err?.isNetworkError);
    setIsBackendOffline(offline);
    setError(err?.message || 'Terjadi kesalahan saat berkomunikasi dengan server backend.');
  }, []);

  /**
   * Memanggil 4 endpoint GET utama secara paralel:
   * - GET /api/dashboard
   * - GET /api/rooms
   * - GET /api/tenants
   * - GET /api/accounting/reports
   */
  const fetchAllData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setIsSyncing(true);
      }

      try {
        const [dashRes, roomsRes, tenantsRes, reportsRes] = await Promise.all([
          apiRequest('/dashboard'),
          apiRequest('/rooms'),
          apiRequest('/tenants'),
          apiRequest('/accounting/reports'),
        ]);

        setDashboard(dashRes.data);
        setRooms(roomsRes.data || []);
        setTenants(tenantsRes.data || []);
        setReports(reportsRes.data);
        setIsBackendOffline(false);
        setError(null);
        setLastSyncedAt(new Date().toISOString());
        return true;
      } catch (err) {
        handleApiFailure(err);
        return false;
      } finally {
        setIsInitialLoading(false);
        setIsSyncing(false);
      }
    },
    [handleApiFailure]
  );

  // Muat data awal dari backend saat aplikasi pertama kali dibuka
  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  /**
   * POST /api/seed lalu me-refresh seluruh state aplikasi
   */
  const seedDummyData = useCallback(async () => {
    setActiveAction('seed');
    setError(null);
    try {
      const res = await apiRequest('/seed', { method: 'POST' });
      setLastFairBillSplit(null);
      await fetchAllData({ silent: true });
      showToast('success', res.message || 'Data dummy 10 kamar berhasil dimuat ulang.');
      return { ok: true, data: res.data };
    } catch (err) {
      handleApiFailure(err);
      showToast('error', err.message);
      return { ok: false, error: err.message };
    } finally {
      setActiveAction(null);
    }
  }, [fetchAllData, handleApiFailure, showToast]);

  /**
   * POST /api/transactions/checkin
   */
  const handleCheckIn = useCallback(
    async (payload) => {
      setActiveAction('checkin');
      setError(null);
      try {
        const res = await apiRequest('/transactions/checkin', {
          method: 'POST',
          body: payload,
        });
        await fetchAllData({ silent: true });
        showToast('success', res.message || 'Check-in penghuni berhasil dicatat.');
        return { ok: true, data: res.data };
      } catch (err) {
        handleApiFailure(err);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [fetchAllData, handleApiFailure, showToast]
  );

  /**
   * POST /api/transactions/checkout
   */
  const handleCheckOut = useCallback(
    async (payload) => {
      setActiveAction('checkout');
      setError(null);
      try {
        const res = await apiRequest('/transactions/checkout', {
          method: 'POST',
          body: payload,
        });
        await fetchAllData({ silent: true });
        showToast('success', res.message || 'Check-out & rekonsiliasi deposit selesai.');
        return { ok: true, data: res.data };
      } catch (err) {
        handleApiFailure(err);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [fetchAllData, handleApiFailure, showToast]
  );

  /**
   * POST /api/transactions/expense
   */
  const handleRecordExpense = useCallback(
    async (payload) => {
      setActiveAction('expense');
      setError(null);
      try {
        const res = await apiRequest('/transactions/expense', {
          method: 'POST',
          body: payload,
        });
        if (res.data?.fairBillSplit) {
          setLastFairBillSplit(res.data.fairBillSplit);
        }
        await fetchAllData({ silent: true });
        showToast('success', res.message || 'Pengeluaran berhasil dijurnal.');
        return { ok: true, data: res.data };
      } catch (err) {
        handleApiFailure(err);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [fetchAllData, handleApiFailure, showToast]
  );

  /**
   * POST /api/accounting/closing
   */
  const handleMonthlyClosing = useCallback(
    async (depreciationAmount = 1000000) => {
      setActiveAction('closing');
      setError(null);
      try {
        const res = await apiRequest('/accounting/closing', {
          method: 'POST',
          body: { depreciationAmount: Number(depreciationAmount) },
        });
        await fetchAllData({ silent: true });
        showToast('success', res.message || 'Tutup buku & amortisasi bulanan berhasil.');
        return { ok: true, data: res.data };
      } catch (err) {
        handleApiFailure(err);
        showToast('error', err.message);
        return { ok: false, error: err.message };
      } finally {
        setActiveAction(null);
      }
    },
    [fetchAllData, handleApiFailure, showToast]
  );

  /**
   * POST /api/simulator/what-if (Read-Only, dipanggil dengan debounce 300ms dari SimulatorPage)
   */
  const runWhatIfSimulation = useCallback(
    async (params, signal) => {
      try {
        const res = await apiRequest('/simulator/what-if', {
          method: 'POST',
          body: params,
          signal,
        });
        setIsBackendOffline(false);
        return { ok: true, data: res.data };
      } catch (err) {
        if (err?.name === 'AbortError') {
          return { ok: false, aborted: true };
        }
        if (err?.isNetworkError) {
          setIsBackendOffline(true);
        }
        return { ok: false, error: err?.message || 'Gagal menjalankan simulasi.' };
      }
    },
    []
  );

  const value = useMemo(
    () => ({
      apiBaseUrl: API_BASE_URL,
      dashboard,
      rooms,
      tenants,
      reports,
      lastFairBillSplit,
      isInitialLoading,
      isSyncing,
      activeAction,
      error,
      isBackendOffline,
      toast,
      lastSyncedAt,
      fetchAllData,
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
      lastFairBillSplit,
      isInitialLoading,
      isSyncing,
      activeAction,
      error,
      isBackendOffline,
      toast,
      lastSyncedAt,
      fetchAllData,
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
