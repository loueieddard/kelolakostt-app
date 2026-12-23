import React, { useCallback, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { KostProvider, useKost } from './context/KostContext';
import HeaderBar from './components/HeaderBar';
import UserGuideModal from './components/UserGuideModal';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import OperationsPage from './pages/OperationsPage';
import AccountingPage from './pages/AccountingPage';
import SimulatorPage from './pages/SimulatorPage';

const VALID_TABS = new Set(['dashboard', 'operations', 'accounting', 'simulator']);

function AppShell() {
  const [showApp, setShowApp] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const { error, toast, clearError, clearToast } = useKost();

  const handleEnterApp = useCallback((targetTab) => {
    const nextTab =
      typeof targetTab === 'string' && VALID_TABS.has(targetTab)
        ? targetTab
        : 'dashboard';
    setActiveTab(nextTab);
    setShowApp(true);
    window.scrollTo(0, 0);
  }, []);

  const handleBackToHome = useCallback(() => {
    setShowApp(false);
    window.scrollTo(0, 0);
  }, []);

  if (!showApp) {
    return (
      <>
        <div className={isGuideOpen ? 'print:hidden' : ''}>
          <LandingPage
            onEnterApp={handleEnterApp}
            onOpenGuide={() => setIsGuideOpen(true)}
          />
        </div>
        {isGuideOpen && <UserGuideModal onClose={() => setIsGuideOpen(false)} />}
      </>
    );
  }

  return (
    <>
      <div className={`min-h-screen bg-[#F8FAFC] text-slate-800 print:bg-white ${isGuideOpen ? 'print:hidden' : ''}`}>
        <HeaderBar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onBackToHome={handleBackToHome}
          onOpenGuide={() => setIsGuideOpen(true)}
        />

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 print:max-w-none print:bg-white print:p-0">
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 shadow-sm"
          >
            <div className="flex items-start gap-3 text-xs text-ink">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100/90 text-rose-700">
                <AlertCircle strokeWidth={2.2} className="h-4 w-4" />
              </span>
              <div>
                <p className="font-display text-sm font-bold text-rose-700">
                  Validasi Transaksi Gagal
                </p>
                <p className="mt-0.5 text-ink-secondary">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="rounded-xl border border-rose-200 bg-white p-1.5 text-ink-secondary transition-all duration-200 hover:text-ink active:scale-95"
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
        <div className="fixed bottom-5 right-5 z-50 max-w-md print:hidden">
          <div
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs shadow-lg backdrop-blur-sm ${
              toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50/95 text-emerald-800'
                : 'border-rose-200 bg-rose-50/95 text-rose-800'
            }`}
          >
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                toast.type === 'success'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 strokeWidth={2.2} className="h-4 w-4" />
              ) : (
                <AlertCircle strokeWidth={2.2} className="h-4 w-4" />
              )}
            </span>
            <p className="flex-1 pt-0.5 font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={clearToast}
              className="rounded-lg p-1 opacity-70 transition hover:opacity-100 active:scale-95"
              aria-label="Tutup notifikasi"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      </div>

      {isGuideOpen && <UserGuideModal onClose={() => setIsGuideOpen(false)} />}
    </>
  );
}

export default function App() {
  return (
    <KostProvider>
      <AppShell />
    </KostProvider>
  );
}
