import React, { useState } from 'react';
import {
  WifiOff,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
} from 'lucide-react';
import { KostProvider, useKost } from './context/KostContext';
import HeaderBar from './components/HeaderBar';
import DashboardPage from './pages/DashboardPage';
import OperationsPage from './pages/OperationsPage';
import AccountingPage from './pages/AccountingPage';
import SimulatorPage from './pages/SimulatorPage';

function AppShell() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const {
    apiBaseUrl,
    isInitialLoading,
    isSyncing,
    error,
    isBackendOffline,
    toast,
    fetchAllData,
    clearError,
    clearToast,
  } = useKost();

  return (
    <div className="min-h-screen bg-alabaster text-ink">
      <HeaderBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Global Backend Offline / API Error Alert Banner */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-start justify-between gap-4 rounded-md border border-terracotta-border bg-terracotta-soft p-4"
          >
            <div className="flex items-start gap-3">
              {isBackendOffline ? (
                <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
              )}
              <div className="text-xs leading-relaxed text-ink">
                <p className="font-display text-sm font-bold text-terracotta">
                  {isBackendOffline
                    ? 'Server Backend Belum Menyala atau Tidak Terjangkau'
                    : 'Permintaan API Mengalami Kendala'}
                </p>
                <p className="mt-1 text-ink-secondary">{error}</p>
                {isBackendOffline && (
                  <p className="mt-2 font-mono text-[11px] text-ink">
                    Jalankan perintah:{' '}
                    <code className="rounded border border-terracotta-border bg-white px-1.5 py-0.5 font-semibold">
                      cd backend &amp;&amp; npm run start
                    </code>{' '}
                    (Target API: <span className="underline">{apiBaseUrl}</span>)
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fetchAllData()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded border border-terracotta bg-terracotta px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Coba Sambungkan Ulang
              </button>
              {!isBackendOffline && (
                <button
                  type="button"
                  onClick={clearError}
                  className="rounded border border-hairline bg-white p-1.5 text-ink-secondary hover:text-ink"
                  aria-label="Tutup pesan error"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Initial Full-View Loading Indicator */}
        {isInitialLoading ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center rounded-md border border-hairline bg-white p-8 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-forest" />
            <p className="mt-3 font-display text-base font-bold text-ink">
              Menghubungkan ke Mesin Akuntansi KOSTNARA...
            </p>
            <p className="mt-1 font-mono text-xs text-ink-muted">
              GET {apiBaseUrl}/dashboard • /rooms • /tenants • /accounting/reports
            </p>
          </div>
        ) : isBackendOffline ? (
          <div className="rounded-md border border-hairline bg-white p-10 text-center">
            <WifiOff className="mx-auto h-10 w-10 text-terracotta" />
            <h2 className="mt-3 font-display text-lg font-bold text-ink">
              Menunggu Koneksi Server Backend (Port 5000)
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-ink-secondary">
              Seluruh data transaksi akrual, saldo Neraca, dan simulator What-If diproses langsung oleh server Express + SQLite. Nyalakan server backend terlebih dahulu lalu klik tombol di bawah.
            </p>
            <button
              type="button"
              onClick={() => fetchAllData()}
              className="mt-5 inline-flex items-center gap-2 rounded bg-emerald-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-hover"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang Koneksi API
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
            {activeTab === 'operations' && <OperationsPage />}
            {activeTab === 'accounting' && <AccountingPage />}
            {activeTab === 'simulator' && <SimulatorPage />}
          </>
        )}
      </main>

      {/* Toast Feedback Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md">
          <div
            className={`flex items-start gap-2.5 rounded-md border px-4 py-3 text-xs shadow-sm ${
              toast.type === 'success'
                ? 'border-emerald-border bg-emerald-soft text-emerald-forest'
                : 'border-terracotta-border bg-terracotta-soft text-terracotta'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <p className="flex-1 font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={clearToast}
              className="opacity-70 hover:opacity-100"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <KostProvider>
      <AppShell />
    </KostProvider>
  );
}
