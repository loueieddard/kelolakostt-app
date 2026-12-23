import React, { useEffect, useState } from 'react';
import {
  Activity,
  Building2,
  BookOpenCheck,
  SlidersHorizontal,
  Database,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
  Home,
  Settings2,
  ArrowLeft,
  BookOpen,
  X,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from './IconBadge';
import { formatRp } from '../utils/formatters';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard & KOST-Index', icon: Activity, tone: 'analytics' },
  { id: 'operations', label: 'Operasional & Kamar', icon: Building2, tone: 'property' },
  { id: 'accounting', label: 'Pusat Akuntansi', icon: BookOpenCheck, tone: 'finance' },
  { id: 'simulator', label: 'Lab Simulator What-If', icon: SlidersHorizontal, tone: 'analytics' },
];

export default function HeaderBar({ activeTab, onSelectTab, onBackToHome, onOpenGuide }) {
  const { dashboard, reports, kostProfile, updateKostProfile, activeAction, seedDummyData } = useKost();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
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

  const bs = reports?.balanceSheet;
  const isBalanced = bs ? bs.isBalanced : true;
  const overdueRoomsCount = dashboard?.kpis?.overdueRoomsCount || 0;

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const res = updateKostProfile(profileForm);
    if (res.ok) {
      setIsProfileModalOpen(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/95 text-slate-800 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          {/* Brand KELOLAKOSTT + Identitas Properti Kos Aktif + Balance Sheet Integrity Pill */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="group flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#00AB6B] font-display text-base font-extrabold text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                K
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-extrabold tracking-tight text-slate-800">
                    KELOLAKOSTT
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F8F2] px-2.5 py-0.5 text-xs font-bold text-[#008754]">
                    <Home strokeWidth={2.2} className="h-3 w-3 shrink-0 text-[#00AB6B]" />
                    {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
                  </span>
                </div>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  Sistem Informasi Akuntansi Akrual &amp; Simulasi Keuangan Rumah Kos
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50 px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-700 transition-all duration-200 hover:border-[#00AB6B]/40 hover:bg-[#E8F8F2] hover:text-[#008754] active:scale-95"
            >
              <Settings2
                strokeWidth={2.2}
                className="h-3.5 w-3.5 text-sky-600 transition-transform duration-200 group-hover:scale-110"
              />
              Atur Profil Kos
            </button>

            {/* Global Balance Sheet Integrity Badge */}
            {isBalanced ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F8F2] px-3 py-1.5 font-mono text-[11px] font-bold text-[#008754] tabular-nums">
                <CheckCircle2 strokeWidth={2.2} className="h-3.5 w-3.5 text-[#00AB6B]" />
                NERACA SEIMBANG (BALANCE) • Selisih {formatRp(bs?.difference ?? 0)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-1.5 font-mono text-[11px] font-bold text-rose-600 tabular-nums">
                <AlertTriangle strokeWidth={2.2} className="h-3.5 w-3.5 text-rose-500" />
                SELISIH NERACA: {formatRp(bs?.difference ?? 0)}
              </span>
            )}
          </div>

          {/* Guide, Back to Landing & Demo Reset Control */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenGuide}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-[#C8EFE0] bg-[#E8F8F2] px-3 py-1.5 font-mono text-[11px] font-bold text-[#008754] transition-all duration-200 hover:bg-[#00AB6B] hover:text-white active:scale-95"
            >
              <BookOpen
                strokeWidth={2.2}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
              />
              Panduan Pengguna (PDF)
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-600 transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 active:scale-95"
            >
              <ArrowLeft
                strokeWidth={2.2}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5"
              />
              ← Kembali ke Beranda
            </button>

            <button
              type="button"
              onClick={seedDummyData}
              disabled={Boolean(activeAction)}
              className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all duration-200 hover:bg-slate-200 active:scale-95 disabled:opacity-60"
            >
              <Database
                strokeWidth={2.2}
                className="h-3.5 w-3.5 text-slate-600 transition-transform duration-200 group-hover:scale-110"
              />
              <span>Isi Data Dummy 10 Kamar</span>
            </button>
          </div>
        </div>

        {/* Crisp White Pill Navigation Bar */}
        <nav className="border-t border-slate-200/70 bg-white">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const showOverdueDot = item.id === 'operations' && overdueRoomsCount > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`group relative inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-95 sm:text-sm ${
                    active
                      ? 'bg-[#E8F8F2] text-[#008754]'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-200 ${
                      active
                        ? 'bg-[#00AB6B] text-white'
                        : 'bg-slate-100 text-slate-500 group-hover:bg-[#E8F8F2] group-hover:text-[#00AB6B]'
                    }`}
                  >
                    <Icon
                      strokeWidth={2.2}
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110"
                    />
                  </span>
                  <span>{item.label}</span>
                  {showOverdueDot && (
                    <span className="relative ml-0.5 inline-flex h-2.5 w-2.5" title={`${overdueRoomsCount} kamar menunggak`}>
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* ====================================================================
          MODAL "ATUR PROFIL KOS" (Identitas Properti Pemilik -> Kuitansi/BA/WA/PDF)
         ==================================================================== */}
      {isProfileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px] print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kostProfileModalTitle"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/75 bg-[#F8FAFC] px-5 py-4">
              <div className="group flex items-center gap-3">
                <IconBadge icon={Home} tone="property" size="md" />
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#008754]">
                    IDENTITAS PROPERTI KOS • KELOLAKOSTT
                  </span>
                  <h3 id="kostProfileModalTitle" className="mt-0.5 font-display text-lg font-bold text-slate-800">
                    Atur Profil Kos Pemilik
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 transition-all duration-200 hover:text-slate-800 active:scale-95"
                aria-label="Tutup modal profil kos"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 p-5 text-xs">
              <p className="rounded-xl bg-[#E8F8F2] p-3 text-[11px] leading-relaxed text-[#008754]">
                Data profil ini otomatis ditampilkan pada header aplikasi, kop{' '}
                <strong>Kuitansi Digital</strong>, <strong>Berita Acara Checkout</strong>,{' '}
                <strong>Laporan Keuangan Cetak/PDF</strong>, serta tanda tangan{' '}
                <strong>Pengingat WhatsApp</strong>.
              </p>

              <div>
                <label htmlFor="kostNameInput" className="mb-1 block font-semibold text-slate-700">
                  Nama Properti Kos
                </label>
                <input
                  id="kostNameInput"
                  type="text"
                  required
                  value={profileForm.kostName}
                  onChange={(e) => setProfileForm((f) => ({ ...f, kostName: e.target.value }))}
                  placeholder="cth. Rumah Kos Sejahtera"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#00AB6B] focus:outline-none focus:ring-2 focus:ring-[#E8F8F2]"
                />
              </div>

              <div>
                <label htmlFor="ownerNameInput" className="mb-1 block font-semibold text-slate-700">
                  Nama Pemilik / Pengelola Kos
                </label>
                <input
                  id="ownerNameInput"
                  type="text"
                  required
                  value={profileForm.ownerName}
                  onChange={(e) => setProfileForm((f) => ({ ...f, ownerName: e.target.value }))}
                  placeholder="cth. Bapak Hendra Wijaya"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#00AB6B] focus:outline-none focus:ring-2 focus:ring-[#E8F8F2]"
                />
              </div>

              <div>
                <label htmlFor="kostAddressInput" className="mb-1 block font-semibold text-slate-700">
                  Alamat Lengkap Kos
                </label>
                <input
                  id="kostAddressInput"
                  type="text"
                  required
                  value={profileForm.kostAddress}
                  onChange={(e) => setProfileForm((f) => ({ ...f, kostAddress: e.target.value }))}
                  placeholder="cth. Jl. Merdeka No. 10, Bandung"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#00AB6B] focus:outline-none focus:ring-2 focus:ring-[#E8F8F2]"
                />
              </div>

              <div>
                <label htmlFor="kostPhoneInput" className="mb-1 block font-semibold text-slate-700">
                  No. Telepon / WhatsApp Pengelola
                </label>
                <input
                  id="kostPhoneInput"
                  type="text"
                  required
                  value={profileForm.kostPhone}
                  onChange={(e) => setProfileForm((f) => ({ ...f, kostPhone: e.target.value }))}
                  placeholder="cth. 0812-3456-7890"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs text-slate-800 focus:border-[#00AB6B] focus:outline-none focus:ring-2 focus:ring-[#E8F8F2]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200/75 bg-[#F8FAFC] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition-all duration-200 hover:text-slate-800 active:scale-95"
              >
                Batal
              </button>
              <button
                type="submit"
                className="group inline-flex items-center gap-1.5 rounded-xl bg-[#00AB6B] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] active:scale-95"
              >
                <CheckCircle2
                  strokeWidth={2.2}
                  className="h-4 w-4 transition-transform duration-200 group-hover:scale-110"
                />
                Simpan Profil Kos
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
