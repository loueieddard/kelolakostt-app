import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BookOpen,
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Eye,
  Home,
  Loader2,
  Settings2,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from './IconBadge';
import QrisModal from './QrisModal';
import {
  compressQrisImage,
  estimateDataUrlSizeKb,
  hasQrisImage,
} from '../utils/paymentUtils';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: Activity },
  { id: 'operations', label: 'Operasional & Kamar', shortLabel: 'Kamar', icon: Building2 },
  { id: 'accounting', label: 'Pusat Akuntansi', shortLabel: 'Akuntansi', icon: BookOpenCheck },
  { id: 'simulator', label: 'Kalkulator Rencana', shortLabel: 'Rencana', icon: SlidersHorizontal },
];

const PROFILE_TABS = [
  { id: 'identity', label: 'Identitas Kos' },
  { id: 'payment', label: 'Pembayaran & QRIS' },
];

function sanitizeAccountNumber(value) {
  return String(value || '').replace(/\D/g, '').slice(0, 50);
}

function buildProfileFormState(profile) {
  return {
    kostName: profile?.kostName || 'Rumah Kos Sejahtera',
    ownerName: profile?.ownerName || 'Pemilik Kos',
    kostAddress: profile?.kostAddress || 'Jl. Merdeka No. 10',
    kostPhone: profile?.kostPhone || '0812-3456-7890',
    bankName: profile?.bankName || '',
    bankAccountNumber: sanitizeAccountNumber(profile?.bankAccountNumber),
    bankAccountHolder: profile?.bankAccountHolder || '',
    qrisImage: profile?.qrisImage || '',
    defaultPaymentNote: profile?.defaultPaymentNote || '',
  };
}

export default function HeaderBar({ activeTab, onSelectTab, onBackToHome, onOpenGuide }) {
  const {
    dashboard,
    kostProfile,
    updateKostProfile,
    resetAllToZero,
    activeAction,
    showToast,
  } = useKost();

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState('identity');
  const [isProfileQrisPreviewOpen, setIsProfileQrisPreviewOpen] = useState(false);
  const [startFromZero, setStartFromZero] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [profileForm, setProfileForm] = useState(() => buildProfileFormState(kostProfile));
  const [profileFormError, setProfileFormError] = useState('');
  const [isCompressingQris, setIsCompressingQris] = useState(false);
  const [qrisUploadError, setQrisUploadError] = useState('');
  const [qrisMetaInfo, setQrisMetaInfo] = useState('');

  const qrisFileInputRef = useRef(null);
  const identityTabRef = useRef(null);
  const paymentTabRef = useRef(null);

  useEffect(() => {
    if (!kostProfile) return;
    setProfileForm(buildProfileFormState(kostProfile));
  }, [kostProfile]);

  useEffect(() => {
    if (!isProfileModalOpen || isProfileQrisPreviewOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsProfileModalOpen(false);
        setStartFromZero(false);
        setConfirmResetStep(false);
        setProfileFormError('');
        setQrisUploadError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isProfileModalOpen, isProfileQrisPreviewOpen]);

  const overdueRoomsCount = dashboard?.kpis?.overdueRoomsCount || 0;
  const formHasQris = hasQrisImage(profileForm);

  const openProfileModal = () => {
    setProfileForm(buildProfileFormState(kostProfile));
    setActiveProfileTab('identity');
    setStartFromZero(false);
    setConfirmResetStep(false);
    setProfileFormError('');
    setQrisUploadError('');
    setQrisMetaInfo('');
    setIsProfileModalOpen(true);
  };

  const closeProfileModal = () => {
    setIsProfileModalOpen(false);
    setIsProfileQrisPreviewOpen(false);
    setStartFromZero(false);
    setConfirmResetStep(false);
    setProfileFormError('');
    setQrisUploadError('');
  };

  const handleProfileFieldChange = (field, value) => {
    const nextValue = field === 'bankAccountNumber' ? sanitizeAccountNumber(value) : value;
    setProfileForm((prev) => ({ ...prev, [field]: nextValue }));
    setProfileFormError('');
    setConfirmResetStep(false);
  };

  const handleTabKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const nextTab = activeProfileTab === 'identity' ? 'payment' : 'identity';
    setActiveProfileTab(nextTab);
    if (nextTab === 'identity') {
      identityTabRef.current?.focus();
    } else {
      paymentTabRef.current?.focus();
    }
  };

  const handleQrisFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsCompressingQris(true);
    setQrisUploadError('');
    setQrisMetaInfo('');

    try {
      const compressed = await compressQrisImage(file, { maxWidth: 600, quality: 0.8 });
      setProfileForm((prev) => ({ ...prev, qrisImage: compressed.dataUrl }));
      setConfirmResetStep(false);
      const formatTag = compressed.mimeType === 'image/webp' ? 'WebP' : 'JPEG';
      setQrisMetaInfo(
        `Terkompresi ${compressed.width}x${compressed.height} px (${compressed.sizeKb} KB, ${formatTag})`
      );
    } catch (err) {
      setQrisUploadError(
        err?.message || 'Gagal memproses gambar QRIS. Gunakan gambar PNG, JPG, atau WebP.'
      );
    } finally {
      setIsCompressingQris(false);
      if (qrisFileInputRef.current) {
        qrisFileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveQris = () => {
    setProfileForm((prev) => ({ ...prev, qrisImage: '' }));
    setQrisUploadError('');
    setQrisMetaInfo('');
    setConfirmResetStep(false);
    if (qrisFileInputRef.current) {
      qrisFileInputRef.current.value = '';
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (isCompressingQris || activeAction) return;

    const requiredIdentityFields = [
      { key: 'kostName', label: 'Nama Properti Kos', id: 'kostNameInput' },
      { key: 'ownerName', label: 'Nama Pemilik / Pengelola', id: 'ownerNameInput' },
      { key: 'kostPhone', label: 'No. Telepon / WhatsApp Pengelola', id: 'kostPhoneInput' },
      { key: 'kostAddress', label: 'Alamat Lengkap Kos', id: 'kostAddressInput' },
    ];

    const missingField = requiredIdentityFields.find(
      (field) => !String(profileForm[field.key] || '').trim()
    );
    if (missingField) {
      setActiveProfileTab('identity');
      setProfileFormError(`${missingField.label} wajib diisi sebelum menyimpan.`);
      window.requestAnimationFrame(() => {
        document.getElementById(missingField.id)?.focus();
      });
      return;
    }

    if (startFromZero && !confirmResetStep) {
      setActiveProfileTab('identity');
      setConfirmResetStep(true);
      return;
    }

    const sanitizedPayload = {
      ...profileForm,
      bankAccountNumber: sanitizeAccountNumber(profileForm.bankAccountNumber),
    };

    const res = startFromZero
      ? resetAllToZero(sanitizedPayload)
      : updateKostProfile(sanitizedPayload);
    if (res.ok) {
      closeProfileModal();
    }
  };

  return (
    <>
      <header className="ramp-nav-glass sticky top-0 z-40 border-b border-[#e5e7eb] bg-[#ffffff]/95 text-[#0c0a08] backdrop-blur-sm print:hidden">
        {/* Top Row: Brand Logo + Active Kost Name + Panduan + Atur Profil Kos */}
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
                <span className="block truncate text-[14px] tracking-[-0.01em] text-[#0c0a08] sm:inline sm:text-[16px]">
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
                className="inline-flex h-11 w-11 items-center justify-center gap-1.5 rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[13px] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0] sm:w-auto sm:px-3"
              >
                <BookOpen strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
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
                      className="ml-0.5 inline-flex min-w-[20px] items-center justify-center rounded-[6px] bg-[#dc2626] px-1.5 py-0.5 text-[11px] leading-none text-[#ffffff] tabular-nums"
                      title={`${overdueRoomsCount} kamar menunggak`}
                      aria-label={`${overdueRoomsCount} kamar menunggak`}
                    >
                      {overdueRoomsCount}
                    </span>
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
                    <span
                      className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-[6px] bg-[#dc2626] px-1 text-[10px] leading-none text-[#ffffff] tabular-nums"
                      aria-label={`${overdueRoomsCount} kamar menunggak`}
                    >
                      {overdueRoomsCount}
                    </span>
                  )}
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal "Atur Profil Kos" (2 Tabs: Identitas Kos | Pembayaran & QRIS) */}
      {isProfileModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/50 p-3 backdrop-blur-[2px] sm:p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kostProfileModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isProfileQrisPreviewOpen) {
              closeProfileModal();
            }
          }}
        >
          <form
            noValidate
            onSubmit={handleSaveProfile}
            className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <IconBadge icon={Home} tone="property" size="md" />
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">PENGATURAN PROPERTI</p>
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
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] border border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0]"
                aria-label="Tutup modal profil kos"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Ramp Horizontal Tab Strip */}
            <div className="border-b border-[#e5e7eb] bg-[#ffffff] px-5 py-2.5 sm:px-6">
              <div
                role="tablist"
                aria-label="Bagian Pengaturan Profil Kos"
                onKeyDown={handleTabKeyDown}
                className="grid grid-cols-2 gap-1.5 rounded-[10px] border border-[#e5e7eb] bg-[#ffffff] p-1"
              >
                {PROFILE_TABS.map((tab) => {
                  const isActive = activeProfileTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={tab.id === 'identity' ? identityTabRef : paymentTabRef}
                      id={`profile-tab-${tab.id}`}
                      role="tab"
                      type="button"
                      aria-selected={isActive}
                      aria-controls={`profile-panel-${tab.id}`}
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => setActiveProfileTab(tab.id)}
                      className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-[6px] px-2 text-[12px] transition-colors sm:px-3 sm:text-[13px] ${
                        isActive
                          ? 'bg-[#e4f222] text-[#0c0a08]'
                          : 'text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content Body */}
            <div className="flex-1 overflow-y-auto p-5 text-[14px] sm:p-6">
              {profileFormError && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-[10px] border border-[#991b1b] bg-[#fef2f2] px-3.5 py-2.5 text-[12px] leading-[1.45] text-[#991b1b]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{profileFormError}</span>
                </div>
              )}

              {activeProfileTab === 'identity' && (
                <div
                  id="profile-panel-identity"
                  role="tabpanel"
                  aria-labelledby="profile-tab-identity"
                  className="space-y-4"
                >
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
                      onChange={(e) => handleProfileFieldChange('kostName', e.target.value)}
                      placeholder="cth. Rumah Kos Sejahtera"
                      className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        onChange={(e) => handleProfileFieldChange('ownerName', e.target.value)}
                        placeholder="cth. Bapak Hendra Wijaya"
                        className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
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
                        onChange={(e) => handleProfileFieldChange('kostPhone', e.target.value)}
                        placeholder="cth. 0812-3456-7890"
                        className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08]"
                      />
                    </div>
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
                      onChange={(e) => handleProfileFieldChange('kostAddress', e.target.value)}
                      placeholder="cth. Jl. Merdeka No. 10, Bandung"
                      className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
                    />
                  </div>

                  {/* Opsi Reset ke 0 */}
                  <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4">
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
                    <p className="mt-1 pl-8 text-[12px] leading-relaxed text-[#6d6c6b]">
                      Centang jika ini adalah profil kos baru. Biarkan kosong jika hanya memperbarui
                      profil atau metode pembayaran.
                    </p>
                  </div>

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
                          Seluruh daftar kamar, penghuni, kuitansi, riwayat checkout, dan saldo 14
                          akun CoA akan dikosongkan ke Rp 0 untuk profil{' '}
                          {profileForm.kostName || 'kos baru'}. Klik tombol konfirmasi di bawah
                          untuk melanjutkan.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeProfileTab === 'payment' && (
                <div
                  id="profile-panel-payment"
                  role="tabpanel"
                  aria-labelledby="profile-tab-payment"
                  className="space-y-4"
                >
                  <p className="text-[12px] leading-[1.45] text-[#6d6c6b]">
                    Otomatis muncul di Pengingat WA dan Kuitansi Digital.
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="bankNameInput"
                        className="ramp-caption mb-1 block text-[#6d6c6b]"
                      >
                        Nama Bank
                      </label>
                      <input
                        id="bankNameInput"
                        type="text"
                        value={profileForm.bankName}
                        onChange={(e) => handleProfileFieldChange('bankName', e.target.value)}
                        placeholder="cth. BCA, Mandiri, Bank Jago, BRI"
                        className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="bankAccountNumberInput"
                        className="ramp-caption mb-1 block text-[#6d6c6b]"
                      >
                        Nomor Rekening
                      </label>
                      <input
                        id="bankAccountNumberInput"
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="off"
                        value={profileForm.bankAccountNumber}
                        onChange={(e) =>
                          handleProfileFieldChange('bankAccountNumber', e.target.value)
                        }
                        placeholder="cth. 1234567890"
                        className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="bankAccountHolderInput"
                      className="ramp-caption mb-1 block text-[#6d6c6b]"
                    >
                      Atas Nama Rekening
                    </label>
                    <input
                      id="bankAccountHolderInput"
                      type="text"
                      value={profileForm.bankAccountHolder}
                      onChange={(e) =>
                        handleProfileFieldChange('bankAccountHolder', e.target.value)
                      }
                      placeholder="cth. Hendra Wijaya"
                      className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
                    />
                  </div>

                  {/* Upload & Pratinjau Gambar QRIS */}
                  <div>
                    <label
                      htmlFor="qrisImageInput"
                      className="ramp-caption mb-1.5 block text-[#6d6c6b]"
                    >
                      Gambar QRIS (Opsional)
                    </label>

                    <input
                      ref={qrisFileInputRef}
                      id="qrisImageInput"
                      type="file"
                      accept="image/*"
                      onChange={handleQrisFileChange}
                      disabled={isCompressingQris}
                      className="sr-only"
                    />

                    {formHasQris ? (
                      <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <img
                            src={profileForm.qrisImage}
                            alt={`Pratinjau QRIS ${profileForm.kostName || 'kos'}`}
                            width={80}
                            height={80}
                            className="h-20 w-20 shrink-0 rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] object-contain p-1"
                          />
                          <div className="min-w-0 flex-1 space-y-2">
                            <div>
                              <p className="text-[13px] text-[#0c0a08]">Gambar QRIS siap dipindai</p>
                              <p className="text-[12px] text-[#6d6c6b] tabular-nums">
                                {qrisMetaInfo ||
                                  `Ukuran tersimpan: ${estimateDataUrlSizeKb(
                                    profileForm.qrisImage
                                  )} KB`}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setIsProfileQrisPreviewOpen(true)}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Lihat QRIS</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => qrisFileInputRef.current?.click()}
                                disabled={isCompressingQris}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#8c8b89] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0] disabled:opacity-50"
                              >
                                {isCompressingQris ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                <span>{isCompressingQris ? 'Mengompresi...' : 'Ganti'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleRemoveQris}
                                disabled={isCompressingQris}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#8c8b89] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#1a1919] hover:text-[#ffffff] disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Hapus QRIS</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 rounded-[12px] border border-dashed border-[#8c8b89] bg-[#f4f2f0] p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-left">
                          <p className="text-[13px] text-[#0c0a08]">Belum ada gambar QRIS</p>
                          <p className="mt-0.5 text-[12px] text-[#6d6c6b]">
                            Unggah foto atau tangkapan layar QRIS (JPG, PNG, WebP).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => qrisFileInputRef.current?.click()}
                          disabled={isCompressingQris}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[6px] border border-[#0c0a08] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] active:bg-[#e5e7eb] disabled:opacity-50"
                        >
                          {isCompressingQris ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                              <span>Mengompresi QRIS...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4" aria-hidden="true" />
                              <span>Unggah Gambar QRIS</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {qrisUploadError && (
                      <div
                        role="alert"
                        className="mt-2 flex items-start gap-2 rounded-[10px] border border-[#991b1b] bg-[#fef2f2] px-3 py-2.5 text-[12px] leading-[1.45] text-[#991b1b]"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{qrisUploadError}</span>
                      </div>
                    )}

                    <p className="mt-2 text-[12px] leading-[1.45] text-[#6d6c6b]">
                      Gambar QRIS dikompresi otomatis (maks. lebar 600px) dan disimpan secara lokal
                      di browser ini.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="defaultPaymentNoteInput"
                      className="ramp-caption mb-1 block text-[#6d6c6b]"
                    >
                      Catatan Pembayaran (Opsional)
                    </label>
                    <input
                      id="defaultPaymentNoteInput"
                      type="text"
                      value={profileForm.defaultPaymentNote}
                      onChange={(e) =>
                        handleProfileFieldChange('defaultPaymentNote', e.target.value)
                      }
                      placeholder="cth. Kirim bukti transfer setelah membayar."
                      className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08]"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-col-reverse gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-5 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={
                  confirmResetStep ? () => setConfirmResetStep(false) : closeProfileModal
                }
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#ffffff] sm:w-auto"
              >
                {confirmResetStep ? 'Kembali' : 'Batal'}
              </button>
              <button
                type="submit"
                disabled={Boolean(activeAction) || isCompressingQris}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] px-5 text-[13px] transition-colors disabled:opacity-50 sm:w-auto ${
                  confirmResetStep
                    ? 'bg-[#1a1919] text-[#e4f222] hover:bg-[#0c0a08]'
                    : 'bg-[#e4f222] text-[#0c0a08] hover:bg-[#d6e41c]'
                }`}
              >
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isCompressingQris
                    ? 'Memproses QRIS...'
                    : confirmResetStep
                    ? 'Ya, Reset ke Rp 0 & Simpan'
                    : 'Simpan Profil Kos'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pop-up Pratinjau & Unduh QRIS dari Tab Pembayaran & QRIS */}
      {isProfileQrisPreviewOpen && (
        <QrisModal
          kostProfile={profileForm}
          onClose={() => setIsProfileQrisPreviewOpen(false)}
          onNotify={showToast}
        />
      )}
    </>
  );
}
