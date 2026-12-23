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
  const [autoOpenAddRoom, setAutoOpenAddRoom] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const { error, toast, clearError, clearToast } = useKost();

  const handleNavigateTab = useCallback((targetTab, options = {}) => {
    const nextTab =
      typeof targetTab === 'string' && VALID_TABS.has(targetTab)
        ? targetTab
        : 'dashboard';
    setActiveTab(nextTab);
    if (nextTab === 'operations' && options?.openAddRoom) {
      setAutoOpenAddRoom(true);
    }
    window.scrollTo(0, 0);
  }, []);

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
      <div className={`min-h-screen bg-[#f4f2f0] text-[#0c0a08] print:bg-white ${isGuideOpen ? 'print:hidden' : ''}`}>
        <HeaderBar
          activeTab={activeTab}
          onSelectTab={handleNavigateTab}
          onBackToHome={handleBackToHome}
          onOpenGuide={() => setIsGuideOpen(true)}
        />

        <main className="mx-auto max-w-[1200px] px-4 py-6 pb-24 sm:px-6 md:py-8 md:pb-12 print:max-w-none print:bg-white print:p-0">
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-4 rounded-[12px] border border-[#0c0a08] bg-[#ffffff] p-4"
            >
              <div className="flex items-start gap-3 text-[14px] text-[#0c0a08]">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#1a1919] text-[#ffffff]">
                  <AlertCircle strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">Validasi Transaksi Gagal</p>
                  <p className="mt-0.5 text-[14px] leading-snug text-[#0c0a08]">{error}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearError}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] transition-colors hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
                aria-label="Tutup pesan error"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && <DashboardPage onNavigate={handleNavigateTab} />}
          {activeTab === 'operations' && (
            <OperationsPage
              autoOpenAddRoom={autoOpenAddRoom}
              onConsumeAutoOpenAddRoom={() => setAutoOpenAddRoom(false)}
            />
          )}
          {activeTab === 'accounting' && <AccountingPage />}
          {activeTab === 'simulator' && <SimulatorPage onNavigate={handleNavigateTab} />}
        </main>

        {/* Flat Monochrome Toast Feedback */}
        {toast && (
          <div className="fixed bottom-20 right-4 z-50 max-w-md md:bottom-5 md:right-5 print:hidden">
            <div
              className={`flex items-start gap-3 rounded-[12px] border px-4 py-3.5 text-[13px] ${
                toast.type === 'success'
                  ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                  : 'border-[#0c0a08] bg-[#ffffff] text-[#0c0a08]'
              }`}
            >
              <span
                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] ${
                  toast.type === 'success'
                    ? 'bg-[#e4f222] text-[#0c0a08]'
                    : 'bg-[#1a1919] text-[#ffffff]'
                }`}
              >
                {toast.type === 'success' ? (
                  <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <AlertCircle strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <p className="flex-1 pt-0.5 leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={clearToast}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] opacity-75 transition-opacity hover:opacity-100"
                aria-label="Tutup notifikasi"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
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
