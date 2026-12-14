import React, { useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { KostProvider, useKost } from './context/KostContext';
import HeaderBar from './components/HeaderBar';
import DashboardPage from './pages/DashboardPage';
import OperationsPage from './pages/OperationsPage';
import AccountingPage from './pages/AccountingPage';
import SimulatorPage from './pages/SimulatorPage';

function AppShell() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { error, toast, clearError, clearToast } = useKost();

  return (
    <div className="min-h-screen bg-alabaster text-ink">
      <HeaderBar activeTab={activeTab} onSelectTab={setActiveTab} />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-4 rounded-md border border-terracotta-border bg-terracotta-soft p-4"
          >
            <div className="flex items-start gap-2.5 text-xs text-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              <div>
                <p className="font-display text-sm font-bold text-terracotta">
                  Validasi Transaksi Gagal
                </p>
                <p className="mt-0.5 text-ink-secondary">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="rounded border border-hairline bg-white p-1.5 text-ink-secondary hover:text-ink"
              aria-label="Tutup pesan error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
        {activeTab === 'operations' && <OperationsPage />}
        {activeTab === 'accounting' && <AccountingPage />}
        {activeTab === 'simulator' && <SimulatorPage />}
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
