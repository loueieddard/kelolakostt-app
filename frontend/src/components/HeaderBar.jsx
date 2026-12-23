import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  BookOpenCheck,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Home,
  Settings2,
  BookOpen,
  X,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from './IconBadge';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: Activity },
  { id: 'operations', label: 'Operasional & Kamar', shortLabel: 'Kamar', icon: Building2 },
  { id: 'accounting', label: 'Pusat Akuntansi', shortLabel: 'Akuntansi', icon: BookOpenCheck },
  { id: 'simulator', label: 'Lab Simulator', shortLabel: 'Simulator', icon: SlidersHorizontal },
];

export default function HeaderBar({ activeTab, onSelectTab, onBackToHome, onOpenGuide }) {
  const { dashboard, kostProfile, updateKostProfile, resetAllToZero, activeAction } = useKost();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [startFromZero, setStartFromZero] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [profileForm, setProfileForm] = useState(() => ({
    kostName: kostProfile?.kostName || 'Rumah Kos Sejahtera',
    ownerName: kostProfile?.ownerName || 'Pemilik Kos',
    kostAddress: kostProfile?.kostAddress || 'Jl. Merdeka No. 10',
    kostPhone: kostProfile?.kostPhone || '0812-3456-7890',
  }));

  useEffect(() => {
    if (!kostProfile) return;
    setProfileForm({
      kostName: kostProfile.kostName,
      ownerName: kostProfile.ownerName,
      kostAddress: kostProfile.kostAddress,
      kostPhone: kostProfile.kostPhone,
    });
  }, [kostProfile]);

  useEffect(() => {
    if (!isProfileModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsProfileModalOpen(false);
        setStartFromZero(false);
        setConfirmResetStep(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isProfileModalOpen]);

  const overdueRoomsCount = dashboard?.kpis?.overdueRoomsCount || 0;

  const openProfileModal = () => {
    setStartFromZero(false);
    setConfirmResetStep(false);
    setIsProfileModalOpen(true);
  };

  const closeProfileModal = () => {
    setIsProfileModalOpen(false);
    setStartFromZero(false);
    setConfirmResetStep(false);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (startFromZero && !confirmResetStep) {
      setConfirmResetStep(true);
      return;
    }

    const res = startFromZero ? resetAllToZero(profileForm) : updateKostProfile(profileForm);
    if (res.ok) {
      closeProfileModal();
    }
  };

  return (
    <>
      <header className="ramp-nav-glass sticky top-0 z-40 border-b border-[#e5e7eb] bg-[#ffffff]/95 text-[#0c0a08] backdrop-blur-sm print:hidden">
        {/* Top Row: Brand Logo + Active Kost Name + Atur Profil Kos */}
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onBackToHome}
              title="Kembali ke Beranda"
              aria-label="KELOLAKOSTT, kembali ke beranda"
              className="inline-flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-[6px] pr-1 text-left transition-colors hover:bg-[#f4f2f0]"
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#1a1919] text-[14px] text-[#e4f222]">
                K
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] tracking-[-0.01em] text-[#0c0a08] sm:inline sm:text-[16px]">
                  KELOLAKOSTT
                </span>
                <span className="block truncate text-[12px] text-[#6d6c6b] sm:hidden">
                  {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
                </span>
              </span>
            </button>

            <span className="hidden shrink-0 text-[#d3d3d3] sm:inline" aria-hidden="true">
              /
            </span>

            <span className="hidden truncate text-[14px] text-[#6d6c6b] sm:inline">
              {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                aria-label="Buka Panduan Pengguna"
                className="inline-flex h-11 w-11 items-center justify-center gap-1.5 rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] sm:w-auto sm:px-3"
              >
                <BookOpen strokeWidth={1.75} className="h-4 w-4 text-[#6d6c6b]" aria-hidden="true" />
                <span className="hidden sm:inline">Panduan</span>
              </button>
            )}

            <button
              type="button"
              onClick={openProfileModal}
              aria-label="Atur Profil Kos"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-transparent px-3 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] sm:px-3.5"
            >
              <Settings2 strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
              <span className="sm:hidden">Profil Kos</span>
              <span className="hidden sm:inline">Atur Profil Kos</span>
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Navigation Bar (4 Main Tabs) */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden border-t border-[#e5e7eb] bg-[#ffffff] md:block"
        >
          <div className="mx-auto flex max-w-[1200px] items-center gap-2 px-4 py-2 sm:px-6">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const showOverdueDot = item.id === 'operations' && overdueRoomsCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] px-4 text-[14px] transition-colors ${
                    active
                      ? 'bg-[#e4f222] text-[#0c0a08]'
                      : 'text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]'
                  }`}
                >
                  <Icon
                    strokeWidth={1.75}
                    className={`h-4 w-4 ${active ? 'text-[#0c0a08]' : 'text-[#6d6c6b]'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {showOverdueDot && (
                    <span
                      className="ml-0.5 inline-flex h-2 w-2 rounded-[2px] bg-[#0c0a08]"
                      title={`${overdueRoomsCount} kamar menunggak`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Mobile Bottom Navigation Bar (4 Main Tabs, >= 44px Tap Targets, Safe Area) */}
      <nav
        aria-label="Navigasi Utama Seluler"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5e7eb] bg-[#ffffff] pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showOverdueDot = item.id === 'operations' && overdueRoomsCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[6px] px-1 text-[11px] transition-colors ${
                  active ? 'bg-[#e4f222] text-[#0c0a08]' : 'text-[#6d6c6b] hover:bg-[#f4f2f0]'
                }`}
              >
                <span className="relative">
                  <Icon
                    strokeWidth={1.75}
                    className={`h-4 w-4 ${active ? 'text-[#0c0a08]' : 'text-[#6d6c6b]'}`}
                    aria-hidden="true"
                  />
                  {showOverdueDot && (
                    <span className="absolute -right-1 -top-1 h-2 w-2 rounded-[2px] bg-[#0c0a08]" />
                  )}
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal "Atur Profil Kos" + Checkbox Reset Data Bersih (Rp 0) */}
      {isProfileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/50 p-4 backdrop-blur-[2px] print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kostProfileModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeProfileModal();
          }}
        >
          <form
            onSubmit={handleSaveProfile}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-6 py-4">
              <div className="flex items-center gap-3">
                <IconBadge icon={Home} tone="property" size="md" />
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">IDENTITAS PROPERTI</p>
                  <h3
                    id="kostProfileModalTitle"
                    className="text-[20px] leading-[1.3] text-[#0c0a08]"
                  >
                    Atur Profil Kos
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeProfileModal}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] transition-colors hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
                aria-label="Tutup modal profil kos"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-[14px]">
              <div>
                <label
                  htmlFor="kostNameInput"
                  className="ramp-caption mb-1 block text-[#6d6c6b]"
                >
                  Nama Properti Kos
                </label>
                <input
                  id="kostNameInput"
                  type="text"
                  required
                  value={profileForm.kostName}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, kostName: e.target.value }));
                    setConfirmResetStep(false);
                  }}
                  placeholder="cth. Rumah Kos Sejahtera"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ownerNameInput"
                  className="ramp-caption mb-1 block text-[#6d6c6b]"
                >
                  Nama Pemilik / Pengelola
                </label>
                <input
                  id="ownerNameInput"
                  type="text"
                  required
                  value={profileForm.ownerName}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, ownerName: e.target.value }));
                    setConfirmResetStep(false);
                  }}
                  placeholder="cth. Bapak Hendra Wijaya"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="kostAddressInput"
                  className="ramp-caption mb-1 block text-[#6d6c6b]"
                >
                  Alamat Lengkap Kos
                </label>
                <input
                  id="kostAddressInput"
                  type="text"
                  required
                  value={profileForm.kostAddress}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, kostAddress: e.target.value }));
                    setConfirmResetStep(false);
                  }}
                  placeholder="cth. Jl. Merdeka No. 10, Bandung"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="kostPhoneInput"
                  className="ramp-caption mb-1 block text-[#6d6c6b]"
                >
                  No. Telepon / WhatsApp Pengelola
                </label>
                <input
                  id="kostPhoneInput"
                  type="text"
                  required
                  value={profileForm.kostPhone}
                  onChange={(e) => {
                    setProfileForm((f) => ({ ...f, kostPhone: e.target.value }));
                    setConfirmResetStep(false);
                  }}
                  placeholder="cth. 0812-3456-7890"
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              {/* Checkbox Reset Data Bersih (Rp 0) */}
              <div className="rounded-[12px] bg-[#f4f2f0] p-4">
                <label
                  htmlFor="resetAllToZeroCheckbox"
                  className="flex min-h-[44px] items-start gap-3 text-[13px] text-[#0c0a08]"
                >
                  <input
                    id="resetAllToZeroCheckbox"
                    type="checkbox"
                    checked={startFromZero}
                    onChange={(e) => {
                      setStartFromZero(e.target.checked);
                      setConfirmResetStep(false);
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded-[4px] border-[#0c0a08] accent-[#1a1919]"
                  />
                  <span className="leading-snug">
                    Mulai dari nol (hapus seluruh data kamar, penghuni, &amp; jurnal ke Rp 0)
                  </span>
                </label>
                <p className="mt-1.5 pl-8 text-[12px] leading-relaxed text-[#6d6c6b]">
                  Centang jika ini adalah profil kos baru. Biarkan kosong jika hanya mengedit
                  nama/alamat kos yang sedang berjalan.
                </p>
              </div>

              {/* Inline Confirmation Prompt when Reset is Checked */}
              {confirmResetStep && startFromZero && (
                <div
                  role="alert"
                  className="flex items-start gap-3 rounded-[12px] border border-[#0c0a08] bg-[#1a1919] p-4 text-[13px] text-[#ffffff]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#e4f222]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[14px] text-[#e4f222]">Konfirmasi Reset Data ke Rp 0</p>
                    <p className="mt-1 leading-relaxed text-[#ffffff]/85">
                      Seluruh daftar kamar, penghuni, kuitansi, riwayat checkout, dan saldo 14 akun
                      CoA akan dikosongkan ke Rp 0 untuk profil{' '}
                      {profileForm.kostName || 'kos baru'}. Klik tombol konfirmasi di bawah untuk
                      melanjutkan.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-6 py-4">
              <button
                type="button"
                onClick={
                  confirmResetStep ? () => setConfirmResetStep(false) : closeProfileModal
                }
                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#ffffff]"
              >
                {confirmResetStep ? 'Kembali' : 'Batal'}
              </button>
              <button
                type="submit"
                disabled={Boolean(activeAction)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-[6px] px-5 text-[13px] transition-colors disabled:opacity-50 ${
                  confirmResetStep
                    ? 'bg-[#1a1919] text-[#e4f222] hover:bg-[#0c0a08]'
                    : 'bg-[#e4f222] text-[#0c0a08] hover:bg-[#d6e41c]'
                }`}
              >
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>
                  {confirmResetStep ? 'Ya, Reset ke Rp 0 & Simpan' : 'Simpan Profil Kos'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
