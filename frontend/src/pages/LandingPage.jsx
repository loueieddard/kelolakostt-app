import React, { useMemo, useState } from 'react';
import {
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  BookOpenCheck,
  Gauge,
  MessageSquareMore,
  Landmark,
  SlidersHorizontal,
  AlertTriangle,
  Calculator,
  FileCheck2,
  Scale,
} from 'lucide-react';
import IconBadge from '../components/IconBadge';
import { formatRp } from '../utils/formatters';

/* ============================================================================
   DATA KONKRET & SKENARIO INTERAKTIF BERANDA KELOLAKOSTT (100% Client-Side)
   ============================================================================ */
const HERO_SCENARIOS = {
  baseline: {
    label: 'Aktual',
    caption: 'Periode Berjalan • 8/10 Unit Terisi',
    assets: 'Rp 428.500.000',
    assetsSub: '101 Kas: Rp 31.200.000',
    liabilities: 'Rp 24.400.000',
    liabSub: '201+202: Deposit & Tangguhan',
    equity: 'Rp 404.100.000',
    equitySub: '301 Modal + Laba Diakui',
    note: '∑ Aset − (∑ Liabilitas + Ekuitas) = Rp 0 • Akrual Terkunci',
    score: 82,
    statusText: 'SEHAT TERKENDALI',
    alertText: 'Pantau Unit K-04 (Servis AC 60%)',
    bars: [
      { label: 'Okupansi Kamar', weight: '30%', raw: 80, contrib: '+24.0', color: 'bg-sky-500', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 76, contrib: '+19.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 70, contrib: '+14.0', color: 'bg-rose-500', warn: true },
    ],
  },
  prepaid: {
    label: '+Sewa 12 Bln',
    caption: 'Check-In K-09 • Sewa 12 Bln + Deposit',
    assets: 'Rp 438.800.000',
    assetsSub: '101 Kas: +Rp 10.300.000',
    liabilities: 'Rp 34.700.000',
    liabSub: '202 (+9,6 Jt) & 201 (+700 Rb)',
    equity: 'Rp 404.100.000',
    equitySub: 'Laba Tetap (Belum Diamortisasi)',
    note: 'Sewa 12 bln dikunci di 202 Liabilitas • Selisih Neraca Rp 0',
    score: 85,
    statusText: 'SEHAT OPTIMAL',
    alertText: 'Kas +Rp 10,3 Jt aman di Liabilitas',
    bars: [
      { label: 'Okupansi Kamar', weight: '30%', raw: 90, contrib: '+27.0', color: 'bg-sky-500', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 76, contrib: '+19.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 70, contrib: '+14.0', color: 'bg-rose-500', warn: true },
    ],
  },
  closing: {
    label: 'Tutup Buku',
    caption: 'Pasca Tutup Buku Bulanan (Amortisasi)',
    assets: 'Rp 437.550.000',
    assetsSub: '104 Akum. Susut +Rp 1.250.000',
    liabilities: 'Rp 32.300.000',
    liabSub: '202 Diamortisasi −Rp 2.400.000',
    equity: 'Rp 405.250.000',
    equitySub: 'Laba Diakui +Rp 1.150.000',
    note: 'Amortisasi 202→401 & Susut 504→104 selesai • Selisih Rp 0',
    score: 87,
    statusText: 'PRIMA & TERUKUR',
    alertText: 'Efisiensi meningkat pasca amortisasi',
    bars: [
      { label: 'Okupansi Kamar', weight: '30%', raw: 90, contrib: '+27.0', color: 'bg-sky-500', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 80, contrib: '+20.0', color: 'bg-[#00AB6B]', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 75, contrib: '+15.0', color: 'bg-[#00AB6B]', warn: false },
    ],
  },
};

const JOURNAL_PRESETS = {
  prepaid: {
    tabLabel: '1. Sewa 12 Bln + Deposit',
    ref: 'REF #JRN-2026-081 • Kamar K-02 (Termin 12 Bulan + Deposit)',
    total: '10.300.000',
    rows: [
      { code: '101', name: 'Kas', debit: '10.300.000', credit: '—', isCredit: false },
      { code: '202', name: 'Pendapatan Sewa Diterima di Muka', debit: '—', credit: '9.600.000', isCredit: true },
      { code: '201', name: 'Utang Deposit Penghuni', debit: '—', credit: '700.000', isCredit: true },
    ],
    note: 'Sewa Rp 9.600.000 ditangguhkan di Liabilitas (202) dan baru diakui Rp 800.000/bulan ke 401 Pendapatan Sewa saat Tutup Buku.',
  },
  closing: {
    tabLabel: '2. Tutup Buku & Amortisasi',
    ref: 'REF #JRN-2026-099 • Eksekusi Tutup Buku & Penyusutan Bulanan',
    total: '3.650.000',
    rows: [
      { code: '202', name: 'Pendapatan Sewa Diterima di Muka', debit: '2.400.000', credit: '—', isCredit: false },
      { code: '401', name: 'Pendapatan Sewa Kamar', debit: '—', credit: '2.400.000', isCredit: true },
      { code: '504', name: 'Beban Penyusutan Aset Kos', debit: '1.250.000', credit: '—', isCredit: false },
      { code: '104', name: 'Akumulasi Penyusutan Aset Kos', debit: '—', credit: '1.250.000', isCredit: true },
    ],
    note: 'Tutup Buku 1-Klik mengakui hak sewa 1 bulan dari 3 penghuni tahunan (202 → 401) sekaligus mencatat penyusutan aset (504 → 104).',
  },
  checkout: {
    tabLabel: '3. Deposit Reconciliation',
    ref: 'REF #JRN-2026-104 • Rekonsiliasi Deposit Check-Out (Kamar K-06)',
    total: '700.000',
    rows: [
      { code: '201', name: 'Utang Deposit Penghuni', debit: '700.000', credit: '—', isCredit: false },
      { code: '101', name: 'Kas (Pengembalian Bersih ke Penghuni)', debit: '—', credit: '550.000', isCredit: true },
      { code: '402', name: 'Pendapatan Denda & Utilitas (Cat & Kunci)', debit: '—', credit: '150.000', isCredit: true },
    ],
    note: 'Kewajiban 201 lunas Rp 700.000; penghuni menerima sisa bersih Rp 550.000 dan potongan kerusakan Rp 150.000 masuk ke 402.',
  },
};

const LANDING_ROOMS = [
  { id: 'K-01', type: 'VIP / AC', status: 'occupied', tenant: 'Dimas Pratama', rate: 1100000, maint: 75000, note: 'Pembayaran termin 6 bulan lancar. Margin unit sehat (93%).' },
  { id: 'K-02', type: 'Standar', status: 'occupied', tenant: 'Raka Mahendra', rate: 800000, maint: 0, note: 'Sewa 12 bulan dikunci di 202 Pendapatan Diterima di Muka.' },
  { id: 'K-03', type: 'Standar', status: 'occupied', tenant: 'Nadia Putri', rate: 800000, maint: 50000, note: 'Penggantian kran air Rp 50.000 (6,2% tarif). Batas aman.' },
  { id: 'K-04', type: 'Standar', status: 'occupied', tenant: 'Budi Santoso', rate: 800000, maint: 480000, alert: '60%', note: 'Peringatan Vampir Biaya: Servis AC + pipa menyedot 60% tarif bulan ini.' },
  { id: 'K-05', type: 'VIP / AC', status: 'occupied', tenant: 'Aulia Rahman', rate: 1100000, maint: 45000, note: 'Unit VIP stabil, kontribusi laba tertinggi kedua bulan berjalan.' },
  { id: 'K-06', type: 'Standar', status: 'due', tenant: 'Fajar Nugroho', rate: 800000, maint: 0, alert: 'H+5', note: 'Telat 5 hari (tenggang 3 hr → 2 hr × Rp 15.000 = denda Rp 30.000).' },
  { id: 'K-07', type: 'Standar', status: 'occupied', tenant: 'Siti Rahmawati', rate: 800000, maint: 0, note: 'Lunas tepat waktu tiap tanggal 1. Beban perbaikan Rp 0.' },
  { id: 'K-08', type: 'VIP / AC', status: 'occupied', tenant: 'Kevin Wijaya', rate: 1100000, maint: 0, note: 'Termin bulanan lunas tepat waktu. Tidak ada keluhan fasilitas.' },
  { id: 'K-09', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kamar siap huni. Tidak dibebankan iuran utilitas pada Fair Bill.' },
  { id: 'K-10', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kandidat prioritas simulasi upgrade VIP/AC di Lab Simulator.' },
];

const FIVE_POCKETS_PREVIEW = [
  { code: 'P1', label: 'Dana Titipan Deposit (201)', pct: 11, amount: 'Rp 5.500.000', bar: 'bg-slate-600' },
  { code: 'P2', label: 'Sewa Dibayar di Muka (202)', pct: 33, amount: 'Rp 16.500.000', bar: 'bg-sky-500' },
  { code: 'P3', label: 'Cadangan Perawatan (104+5%)', pct: 46, amount: 'Rp 23.865.000', bar: 'bg-amber-400' },
  { code: 'P4', label: 'Cadangan Pajak (0,5% 401)', pct: 1, amount: 'Rp 36.500', bar: 'bg-teal-400' },
  { code: 'P5', label: 'Kas Bebas Aman Prive (302)', pct: 9, amount: 'Rp 4.463.500', bar: 'bg-[#00AB6B]' },
];

const FIXED_COST = 1800000;
const TOTAL_ROOMS = 10;

export default function LandingPage({ onEnterApp, onOpenGuide }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroScenarioKey, setHeroScenarioKey] = useState('baseline');
  const [journalKey, setJournalKey] = useState('prepaid');
  const [selectedRoomId, setSelectedRoomId] = useState('K-04');

  // Fair Bill Calculator state
  const [billElectric, setBillElectric] = useState(1120000);
  const [billWater, setBillWater] = useState(320000);
  const [billInternet, setBillInternet] = useState(400000);

  // Mini-Simulator "Anti-Boncos" state
  const [simRate, setSimRate] = useState(850000);
  const [simOcc, setSimOcc] = useState(8);

  const heroData = HERO_SCENARIOS[heroScenarioKey];
  const journalData = JOURNAL_PRESETS[journalKey];
  const activeRoomsCount = LANDING_ROOMS.filter((r) => r.status !== 'vacant').length;
  const selectedRoom = LANDING_ROOMS.find((r) => r.id === selectedRoomId) || LANDING_ROOMS[3];

  const fairBillTotal = Math.max(0, billElectric) + Math.max(0, billWater) + Math.max(0, billInternet);
  const fairBillPerTenant = activeRoomsCount > 0 ? Math.round(fairBillTotal / activeRoomsCount) : 0;

  const simMetrics = useMemo(() => {
    const revenue = simRate * simOcc;
    const netProfit = revenue - FIXED_COST;
    const bepExact = FIXED_COST / simRate;
    const bepMinRooms = Math.ceil(bepExact);
    const bepOccPct = Math.round((bepMinRooms / TOTAL_ROOMS) * 100);
    const operatingMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    const marginRooms = simOcc - bepMinRooms;
    const status = netProfit > 0 ? 'UNTUNG' : netProfit < 0 ? 'RUGI' : 'IMPAS (BEP)';
    return {
      revenue,
      netProfit,
      bepExact,
      bepMinRooms,
      bepOccPct,
      operatingMargin,
      marginRooms,
      status,
    };
  }, [simRate, simOcc]);

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* =====================================================================
          1. STICKY NAVIGATION BAR (Crisp White & Mint Green #00AB6B)
         ===================================================================== */}
      <header className="sticky top-0 z-50 border-b border-slate-200/75 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[70px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <a href="#top" className="group inline-flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#00AB6B] font-display text-base font-extrabold text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
                K
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                KELOLAKOSTT
              </span>
            </a>
            <span className="hidden rounded-full bg-[#E8F8F2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#008754] md:inline-block">
              Accrual &amp; Simulation Engine
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 lg:flex">
            <a href="#masalah-akuntansi" className="transition-colors hover:text-[#008754]">
              Masalah Akuntansi Kos
            </a>
            <a href="#mesin-akrual" className="transition-colors hover:text-[#008754]">
              Mesin Akrual
            </a>
            <a href="#simulator-what-if" className="transition-colors hover:text-[#008754]">
              Simulator What-If
            </a>
            <a href="#formula-kost-index" className="transition-colors hover:text-[#008754]">
              Formula KOST-Index
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="group hidden items-center gap-1.5 rounded-xl bg-[#00AB6B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] hover:shadow-md active:scale-95 sm:inline-flex"
            >
              <span>Buka Demo Aplikasi</span>
              <ArrowRight
                strokeWidth={2.2}
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 lg:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a
                href="#masalah-akuntansi"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-[#008754]"
              >
                Masalah Akuntansi Kos
              </a>
              <a
                href="#mesin-akrual"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-[#008754]"
              >
                Mesin Akrual
              </a>
              <a
                href="#simulator-what-if"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-[#008754]"
              >
                Simulator What-If
              </a>
              <a
                href="#formula-kost-index"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1 hover:text-[#008754]"
              >
                Formula KOST-Index
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterApp('dashboard');
                }}
                className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00AB6B] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Buka Demo Aplikasi →
              </button>
            </div>
          </div>
        )}
      </header>

      {/* =====================================================================
          2. HERO SECTION (Clean Light Canvas + Mint Gradient Top Accent)
         ===================================================================== */}
      <section className="border-b border-slate-200/75 bg-gradient-to-b from-[#ECFDF5] via-[#F8FAFC] to-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
          {/* Kolom Kiri: Copywriting Tajam Anti-Slop */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#C8EFE0] bg-[#E8F8F2] px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#008754]">
              <CheckCircle2 strokeWidth={2.2} className="h-3.5 w-3.5 text-[#00AB6B]" />
              SISTEM INTELIJEN KEUANGAN &amp; SIMULASI BISNIS KOS
            </span>

            <h1 className="mt-5 font-display text-3xl font-extrabold leading-[1.15] tracking-tight text-slate-900 sm:text-4xl lg:text-[42px]">
              Sewa tahunan dibayar di muka bukan laba hari ini.{' '}
              <span className="text-[#00AB6B]">
                Berhenti mengelola kos pakai tebakan kas.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              <strong className="font-semibold text-slate-800">KELOLAKOSTT</strong> memisahkan uang
              deposit (<span className="font-mono text-xs font-semibold text-slate-700">Akun 201</span>) dan
              pendapatan tangguhan (<span className="font-mono text-xs font-semibold text-slate-700">Akun 202</span>)
              secara otomatis, melacak kebocoran biaya perbaikan per kamar, serta mensimulasikan titik impas
              sebelum Anda menaikkan tarif atau merenovasi kamar.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onEnterApp('dashboard')}
                className="group inline-flex items-center gap-2 rounded-xl bg-[#00AB6B] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] hover:shadow-md active:scale-95"
              >
                <span>Jalankan Prototipe Interaktif</span>
                <ArrowRight
                  strokeWidth={2.2}
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </button>

              <a
                href="#mesin-akrual"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 active:scale-95"
              >
                Lihat Arsitektur Akrual
              </a>
            </div>

            {/* Proof Strip: 3 Metrik Teknis Konkret */}
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-200/80 pt-5 font-mono text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-[#00AB6B]" />
                CoA 14 Akun Standar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-sky-500" />
                Amortisasi Akrual Otomatis
              </span>
              <span className="inline-flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-amber-400" />
                Simulasi Capital Budgeting
              </span>
            </div>
          </div>

          {/* Kolom Kanan: Kartu Preview Interaktif Hidup (Crisp White Card) */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-6">
              {/* Top Bar: Balance Status + 3 Interactive Scenario Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/75 pb-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#E8F8F2] px-3 py-1 font-mono text-[11px] font-bold text-[#008754]">
                  <CheckCircle2 strokeWidth={2.2} className="h-3.5 w-3.5 text-[#00AB6B]" />
                  NERACA SEIMBANG: SELISIH Rp 0
                </div>

                <div className="inline-flex rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-1 font-mono text-[11px]">
                  {Object.entries(HERO_SCENARIOS).map(([key, sc]) => {
                    const active = heroScenarioKey === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHeroScenarioKey(key)}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition-all duration-200 active:scale-95 ${
                          active
                            ? 'bg-[#00AB6B] text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {sc.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="mt-3 font-mono text-[11px] font-semibold text-slate-500">
                {heroData.caption}
              </p>

              {/* 3 Balance Equation Cards */}
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="block font-mono text-[10px] font-bold uppercase text-slate-500">
                    Total Aset
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {heroData.assets}
                  </strong>
                  <span className="mt-0.5 block font-mono text-[10px] text-slate-500">
                    {heroData.assetsSub}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="block font-mono text-[10px] font-bold uppercase text-slate-500">
                    Liabilitas
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {heroData.liabilities}
                  </strong>
                  <span className="mt-0.5 block font-mono text-[10px] text-slate-500">
                    {heroData.liabSub}
                  </span>
                </div>

                <div className="rounded-xl border border-[#C8EFE0] bg-[#E8F8F2]/60 p-3">
                  <span className="block font-mono text-[10px] font-bold uppercase text-[#008754]">
                    Ekuitas Riil
                  </span>
                  <strong className="mt-1 block font-mono text-sm font-bold text-[#008754] tabular-nums">
                    {heroData.equity}
                  </strong>
                  <span className="mt-0.5 block font-mono text-[10px] text-slate-600">
                    {heroData.equitySub}
                  </span>
                </div>
              </div>

              <div className="mt-2.5 rounded-xl bg-slate-900 px-3.5 py-2 font-mono text-[11px] text-emerald-300">
                {heroData.note}
              </div>

              {/* KOST-Index Composite Mini Card */}
              <div className="mt-5 border-t border-slate-200/75 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="group flex items-center gap-2.5">
                    <IconBadge icon={Gauge} tone="analytics" size="sm" />
                    <div>
                      <span className="block font-mono text-[10px] font-bold uppercase text-slate-500">
                        KOST-INDEX COMPOSITE SCORE
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        Status: <span className="text-[#008754]">{heroData.statusText}</span>
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#E8F8F2] px-3 py-1 font-mono tabular-nums">
                    <strong className="text-xl font-extrabold text-[#008754]">
                      {heroData.score}
                    </strong>
                    <span className="text-xs font-semibold text-[#00AB6B]"> / 100</span>
                  </div>
                </div>

                <div className="mt-3.5 space-y-2.5">
                  {heroData.bars.map((bar) => (
                    <div key={bar.label}>
                      <div className="mb-1 flex justify-between text-[11.5px]">
                        <span className="font-semibold text-slate-700">
                          {bar.label}{' '}
                          <span className="font-mono text-slate-400">({bar.weight})</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-700 tabular-nums">
                          {bar.raw}/100 <span className="text-slate-400">({bar.contrib})</span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${bar.color}`}
                          style={{ width: `${bar.raw}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[11.5px] font-medium text-amber-900">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle strokeWidth={2.2} className="h-3.5 w-3.5 text-amber-600" />
                    Decision Alert: {heroData.alertText}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. SECTION MASALAH NYATA ("3 Jebakan Finansial Pemilik Kos")
         ===================================================================== */}
      <section id="masalah-akuntansi" className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#008754]">
            DIAGNOSIS AKUNTANSI PROPERTI KOS
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            3 Jebakan Finansial yang Membuat Saldo Rekening Terlihat Besar Padahal Bisnis Bocor
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Catatan kas masuk-keluar sederhana menyembunyikan kewajiban sewa di muka dan biaya
            perbaikan per kamar. Berikut perbandingan langsung antara pencatatan kas konvensional
            dan mesin akrual KELOLAKOSTT.
          </p>
        </div>

        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200/75 bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
          <div className="hidden grid-cols-12 border-b border-slate-200/75 bg-[#F8FAFC] px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500 md:grid">
            <div className="col-span-3">Jebakan Finansial</div>
            <div className="col-span-4">Cara Lama (Basis Kas / Buku Tulis)</div>
            <div className="col-span-5 text-[#008754]">Mesin KELOLAKOSTT (Akrual &amp; Presisi)</div>
          </div>

          <div className="divide-y divide-slate-200/75 text-sm">
            {/* Row 1 */}
            <div className="grid gap-4 p-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <span className="font-mono text-[11px] font-bold text-rose-600">01 • ILUSI KAS</span>
                <h3 className="mt-1 font-display font-bold text-slate-900">
                  Sewa Tahunan &amp; Deposit Dianggap Laba
                </h3>
              </div>
              <div className="text-slate-600 md:col-span-4">
                Uang deposit <span className="font-mono font-semibold text-slate-800">Rp 700.000</span>{' '}
                dan sewa 12 bulan (<span className="font-mono font-semibold text-slate-800">Rp 9.600.000</span>)
                langsung diakui sebagai laba bulan ini, sehingga pemilik terlanjur menarik dana titipan.
              </div>
              <div className="rounded-xl bg-[#E8F8F2]/60 p-3.5 text-slate-700 md:col-span-5">
                Mengunci otomatis di <strong className="font-mono text-[#008754]">201 Utang Deposit</strong>{' '}
                dan <strong className="font-mono text-[#008754]">202 Pendapatan Diterima di Muka</strong>, lalu
                mengamortisasi <span className="font-mono font-semibold">Rp 800.000/bln</span> saat Tutup Buku.
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid gap-4 p-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <span className="font-mono text-[11px] font-bold text-amber-600">02 • KAMAR VAMPIR</span>
                <h3 className="mt-1 font-display font-bold text-slate-900">
                  Biaya Perbaikan Menelan Margin Unit
                </h3>
              </div>
              <div className="text-slate-600 md:col-span-4">
                Total laba kos tampak aman, padahal 1 kamar menyedot{' '}
                <span className="font-mono font-semibold text-rose-600">60% tarif sewanya</span>{' '}
                (Rp 480.000 dari Rp 800.000) untuk servis AC dan perbaikan pipa berulang.
              </div>
              <div className="rounded-xl bg-[#E8F8F2]/60 p-3.5 text-slate-700 md:col-span-5">
                Menghitung <strong className="text-[#008754]">Room-Level Unit Economics</strong> per nomor
                kamar (Akun <span className="font-mono font-semibold">502</span>) dan membunyikan peringatan
                otomatis saat rasio maintenance melewati 30%.
              </div>
            </div>

            {/* Row 3 */}
            <div className="grid gap-4 p-6 md:grid-cols-12">
              <div className="md:col-span-3">
                <span className="font-mono text-[11px] font-bold text-sky-600">03 • TANPA HITUNGAN</span>
                <h3 className="mt-1 font-display font-bold text-slate-900">
                  Renovasi &amp; Kenaikan Tarif Pakai Feeling
                </h3>
              </div>
              <div className="text-slate-600 md:col-span-4">
                Mengubah kamar standar ke VIP/AC senilai Rp 4,5 juta per unit tanpa tahu kapan modal
                kembali atau berapa kamar kosong yang masih bisa ditoleransi.
              </div>
              <div className="rounded-xl bg-[#E8F8F2]/60 p-3.5 text-slate-700 md:col-span-5">
                Lab Simulator menghitung <strong className="text-[#008754]">Payback Period</strong>,{' '}
                <strong className="text-[#008754]">ROI Tahunan</strong>, dan{' '}
                <strong className="text-[#008754]">Break-Even Occupancy</strong> secara instan tanpa
                mengubah buku besar asli.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. BENTO GRID SOROTAN FITUR & ALUR KERJA (Data Konkret di Setiap Kartu)
         ===================================================================== */}
      <section id="mesin-akrual" className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#008754]">
            ARSITEKTUR MODUL KELOLAKOSTT
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Bento Sistem Keuangan Kos: Dari Jurnal 14 CoA hingga Pemisahan 5 Kantong Kas
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Setiap transaksi operasional langsung membukukan ayat jurnal ganda yang seimbang (
            <span className="font-mono font-semibold text-slate-800">∑ Debit = ∑ Kredit</span>) dan
            terhubung ke laporan Laba Rugi, Arus Kas, serta Jembatan Akrual vs Kas.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-12">
          {/* BENTO 1 (7 Cols): Mesin Jurnal Akrual 14 CoA & Jembatan Laba vs Kas */}
          <article className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors hover:border-[#00AB6B]/40 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <IconBadge icon={BookOpenCheck} tone="finance" size="md" />
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#008754]">
                    AKUNTANSI AKRUAL 14 CoA &amp; JEMBATAN LABA VS KAS
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    Jurnal Ganda Otomatis, Tutup Buku &amp; Rekonsiliasi Deposit
                  </h3>
                </div>
              </div>
              <span className="rounded-full bg-[#E8F8F2] px-2.5 py-1 font-mono text-[11px] font-bold text-[#008754]">
                Selisih Rp 0
              </span>
            </div>

            {/* 3 Interactive Journal Preset Tabs */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {Object.entries(JOURNAL_PRESETS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setJournalKey(key)}
                  className={`rounded-xl px-3 py-1.5 font-mono text-[11px] font-semibold transition-all duration-200 active:scale-95 ${
                    journalKey === key
                      ? 'bg-[#00AB6B] text-white'
                      : 'border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.tabLabel}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80">
              <div className="border-b border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2 font-mono text-[10.5px] font-semibold text-slate-500">
                {journalData.ref}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-slate-200/75 bg-white font-mono text-[10px] uppercase text-slate-500">
                      <th className="px-3.5 py-2">Akun CoA</th>
                      <th className="px-3.5 py-2 text-right">Debit (Rp)</th>
                      <th className="px-3.5 py-2 text-right">Kredit (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {journalData.rows.map((r, i) => (
                      <tr key={`${r.code}_${i}`}>
                        <td className={`px-3.5 py-2 ${r.isCredit ? 'pl-8 text-slate-600' : 'font-semibold text-slate-800'}`}>
                          <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-slate-700">
                            {r.code}
                          </span>
                          {r.name}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-slate-800">
                          {r.debit}
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-[#008754]">
                          {r.credit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#C8EFE0] bg-[#E8F8F2]/60 font-mono text-[11px] font-bold text-[#008754]">
                      <td className="px-3.5 py-2">TOTAL JURNAL (BALANCE)</td>
                      <td className="px-3.5 py-2 text-right">{journalData.total}</td>
                      <td className="px-3.5 py-2 text-right">{journalData.total}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">{journalData.note}</p>
          </article>

          {/* BENTO 2 (5 Cols): Formula KOST-Index & Owner Decision Center */}
          <article
            id="formula-kost-index"
            className="group flex flex-col justify-between rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors hover:border-[#00AB6B]/40 lg:col-span-5"
          >
            <div>
              <div className="flex items-start gap-3.5">
                <IconBadge icon={Gauge} tone="analytics" size="md" />
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-amber-600">
                    FORMULA KOST-INDEX &amp; DECISION CENTER
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    Skor Kesehatan Kos Transparan (0–100)
                  </h3>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3 font-mono text-[11px] text-slate-700">
                KOST-Index = 0.30(Okupansi) + 0.25(Bayar) + 0.25(Efisiensi) + 0.20(Maintenance)
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="text-[10px] font-bold text-sky-600">BOBOT 30%</span>
                  <strong className="mt-0.5 block text-slate-800">Okupansi Kamar</strong>
                  <span className="text-[10.5px] text-slate-500">Dinamis per total unit</span>
                </div>
                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="text-[10px] font-bold text-[#008754]">BOBOT 25%</span>
                  <strong className="mt-0.5 block text-slate-800">Ketepatan Bayar</strong>
                  <span className="text-[10.5px] text-slate-500">Rasio kamar Lunas</span>
                </div>
                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="text-[10px] font-bold text-amber-600">BOBOT 25%</span>
                  <strong className="mt-0.5 block text-slate-800">Efisiensi Ops</strong>
                  <span className="text-[10.5px] text-slate-500">Beban 501–503 / Rev</span>
                </div>
                <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] p-3">
                  <span className="text-[10px] font-bold text-rose-600">BOBOT 20%</span>
                  <strong className="mt-0.5 block text-slate-800">Maintenance</strong>
                  <span className="text-[10.5px] text-slate-500">Deteksi kamar vampir</span>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-rose-200/80 border-l-4 border-l-rose-500 bg-rose-50/70 p-3.5 text-xs">
              <span className="font-mono text-[10px] font-bold uppercase text-rose-700">
                CONTOH REKOMENDASI OTOMATIS:
              </span>
              <p className="mt-1 font-semibold text-slate-800">
                Unit K-04 menyedot 60% tarif (Rp 480.000/bln). Pertimbangkan penggantian unit AC
                daripada servis berulang.
              </p>
            </div>
          </article>

          {/* BENTO 3 (7 Cols): Penagihan WA 3 Level, Kuitansi Otomatis & Peta Kamar + Fair Bill */}
          <article className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors hover:border-[#00AB6B]/40 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3.5">
                <IconBadge icon={MessageSquareMore} tone="property" size="md" />
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-sky-600">
                    PENAGIHAN WA 3 LEVEL, KUITANSI &amp; FAIR BILL
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    Peta Unit Dinamis, Denda Fleksibel &amp; Pembagi Tagihan Adil
                  </h3>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-mono text-[10.5px] font-bold text-amber-700">
                <FileCheck2 className="h-3 w-3" />
                Tenggang 3 Hr • Rp 15rb/Hr • Cap 20%
              </span>
            </div>

            {/* Mini Room Grid */}
            <div className="mt-4 grid grid-cols-5 gap-2">
              {LANDING_ROOMS.map((rm) => {
                const isSelected = rm.id === selectedRoomId;
                const tone =
                  rm.status === 'vacant'
                    ? 'border-slate-200 bg-slate-50 text-slate-500'
                    : rm.status === 'due' || rm.alert
                    ? 'border-rose-200 bg-rose-50/70 text-rose-700'
                    : 'border-[#C8EFE0] bg-[#E8F8F2]/70 text-[#008754]';
                return (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => setSelectedRoomId(rm.id)}
                    className={`rounded-xl border px-2 py-2 text-left font-mono text-[11px] transition-all duration-200 active:scale-95 ${tone} ${
                      isSelected ? 'ring-2 ring-[#00AB6B] ring-offset-1' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{rm.id}</span>
                      {rm.alert && <span className="text-[9.5px]">{rm.alert}</span>}
                    </div>
                    <span className="mt-0.5 block truncate font-sans text-[10px] opacity-85">
                      {rm.status === 'vacant' ? 'Kosong' : rm.tenant.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Room Telemetry */}
            <div className="mt-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                <strong className="text-slate-900">
                  {selectedRoom.id} ({selectedRoom.type}) — {selectedRoom.tenant}
                </strong>
                <span className="font-semibold text-[#008754] tabular-nums">
                  Tarif {formatRp(selectedRoom.rate)} • Maint {formatRp(selectedRoom.maint)}
                </span>
              </div>
              <p className="mt-1 text-slate-600">{selectedRoom.note}</p>
            </div>

            {/* Mini Fair Bill Calculator */}
            <div className="mt-3.5 grid items-center gap-3 rounded-xl border border-[#C8EFE0] bg-[#E8F8F2]/50 p-3.5 sm:grid-cols-12">
              <div className="grid grid-cols-3 gap-2 sm:col-span-7">
                <label className="text-[10.5px] font-semibold text-slate-600">
                  Listrik (Rp)
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={billElectric}
                    onChange={(e) => setBillElectric(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-800 tabular-nums"
                  />
                </label>
                <label className="text-[10.5px] font-semibold text-slate-600">
                  Air PDAM (Rp)
                  <input
                    type="number"
                    min={0}
                    step={25000}
                    value={billWater}
                    onChange={(e) => setBillWater(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-800 tabular-nums"
                  />
                </label>
                <label className="text-[10.5px] font-semibold text-slate-600">
                  Internet (Rp)
                  <input
                    type="number"
                    min={0}
                    step={25000}
                    value={billInternet}
                    onChange={(e) => setBillInternet(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs font-bold text-slate-800 tabular-nums"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 sm:col-span-5 sm:flex-col sm:items-end">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-[#008754]">
                  <Calculator className="h-3 w-3" />
                  Fair Bill ({activeRoomsCount} Penghuni Aktif)
                </span>
                <strong className="font-mono text-base font-extrabold text-[#008754] tabular-nums">
                  {formatRp(fairBillPerTenant)}/penghuni
                </strong>
              </div>
            </div>
          </article>

          {/* BENTO 4 (5 Cols): Pemisahan 5 Kantong Kas Akrual */}
          <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] transition-colors hover:border-[#00AB6B]/40 lg:col-span-5">
            <div>
              <div className="flex items-start gap-3.5">
                <IconBadge icon={Landmark} tone="finance" size="md" />
                <div>
                  <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#008754]">
                    ALOKASI KAS AMAN &amp; GUARD PRIVE
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-slate-900">
                    Pemisahan 5 Kantong Kas Akrual
                  </h3>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Total Kas (<span className="font-mono font-semibold text-slate-800">Rp 50.365.000</span>)
                langsung dipetakan ke 5 kantong harmonis agar pemilik tahu persis berapa dana yang
                benar-benar aman ditarik pribadi (Prive).
              </p>

              {/* Harmonious 5-Pocket Stacked Bar */}
              <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                {FIVE_POCKETS_PREVIEW.map((p) => (
                  <div
                    key={p.code}
                    style={{ width: `${p.pct}%` }}
                    className={`h-full border-r border-white/60 last:border-r-0 ${p.bar}`}
                  />
                ))}
              </div>

              <div className="mt-4 space-y-2">
                {FIVE_POCKETS_PREVIEW.map((p) => (
                  <div
                    key={p.code}
                    className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-[#F8FAFC] px-3 py-2 font-mono text-xs tabular-nums"
                  >
                    <span className="inline-flex items-center gap-2 font-sans text-xs font-medium text-slate-700">
                      <i className={`h-2.5 w-2.5 rounded-full ${p.bar}`} />
                      {p.label}
                    </span>
                    <strong className={p.code === 'P5' ? 'text-[#008754]' : 'text-slate-800'}>
                      {p.amount}
                    </strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-[#E8F8F2] px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#008754]">
              ✓ Guard Prive Otomatis: Cegah penarikan melebihi Kas Bebas Aman (P5)
            </div>
          </article>
        </div>
      </section>

      {/* =====================================================================
          5. MINI-SIMULATOR "ANTI-BONCOS" INTERAKTIF (#simulator-what-if)
         ===================================================================== */}
      <section id="simulator-what-if" className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/75 pb-5">
            <div className="group flex items-start gap-3.5">
              <IconBadge icon={SlidersHorizontal} tone="analytics" size="lg" />
              <div>
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-600">
                  MINI-SIMULATOR "ANTI-BONCOS" • COBA LANGSUNG
                </span>
                <h2 className="mt-0.5 font-display text-xl font-bold text-slate-900 sm:text-2xl">
                  Simulasi Tarif Sewa, Okupansi, &amp; Titik Impas (Break-Even Occupancy)
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Biaya tetap operasional terkunci di{' '}
                  <strong className="font-mono text-slate-800">Rp 1.800.000/bulan</strong> untuk
                  kapasitas 10 kamar. Geser slider untuk melihat dampak langsung ke laba bersih.
                </p>
              </div>
            </div>

            <span
              className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-bold ${
                simMetrics.status === 'UNTUNG'
                  ? 'bg-[#E8F8F2] text-[#008754]'
                  : simMetrics.status === 'RUGI'
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              STATUS: {simMetrics.status}
            </span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            {/* 2 Interactive Sliders */}
            <div className="space-y-6 rounded-2xl border border-slate-200/75 bg-[#F8FAFC] p-5 lg:col-span-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <label htmlFor="landingRateSlider" className="font-semibold text-slate-800">
                    1. Tarif Sewa Bulanan
                  </label>
                  <span className="font-mono text-sm font-bold text-[#008754] tabular-nums">
                    {formatRp(simRate)}
                  </span>
                </div>
                <input
                  id="landingRateSlider"
                  type="range"
                  min={600000}
                  max={1200000}
                  step={25000}
                  value={simRate}
                  onChange={(e) => setSimRate(Number(e.target.value))}
                  className="kost-slider w-full"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-slate-500">
                  <span>Rp 600.000</span>
                  <span>Rp 900.000</span>
                  <span>Rp 1.200.000</span>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <label htmlFor="landingOccSlider" className="font-semibold text-slate-800">
                    2. Jumlah Kamar Terisi
                  </label>
                  <span className="font-mono text-sm font-bold text-[#008754] tabular-nums">
                    {simOcc} / 10 Kamar ({simOcc * 10}%)
                  </span>
                </div>
                <input
                  id="landingOccSlider"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={simOcc}
                  onChange={(e) => setSimOcc(Number(e.target.value))}
                  className="kost-slider w-full"
                />
                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-slate-500">
                  <span>1 kamar</span>
                  <span>5 kamar</span>
                  <span>10 kamar</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onEnterApp('simulator')}
                className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00AB6B] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] active:scale-95"
              >
                <span>Buka Lab Simulator Lengkap (3 Skenario)</span>
                <ArrowRight
                  strokeWidth={2.2}
                  className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </button>
            </div>

            {/* Real-Time Outputs */}
            <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7">
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/75 bg-[#F8FAFC] p-5">
                <span className="font-mono text-[11px] font-bold uppercase text-slate-500">
                  Estimasi Pendapatan
                </span>
                <p className="mt-3 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                  {formatRp(simMetrics.revenue)}
                </p>
                <span className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                  {simOcc} kamar × {formatRp(simRate)}
                </span>
              </div>

              <div
                className={`flex flex-col justify-between rounded-2xl border p-5 ${
                  simMetrics.netProfit >= 0
                    ? 'border-[#C8EFE0] bg-[#E8F8F2]/65'
                    : 'border-rose-200 bg-rose-50/70'
                }`}
              >
                <span className="font-mono text-[11px] font-bold uppercase text-slate-600">
                  Laba Operasional Bersih
                </span>
                <p
                  className={`mt-3 font-mono text-2xl font-extrabold tabular-nums ${
                    simMetrics.netProfit >= 0 ? 'text-[#008754]' : 'text-rose-600'
                  }`}
                >
                  {formatRp(simMetrics.netProfit, true)}
                </p>
                <span className="mt-2 font-mono text-[11px] text-slate-600 tabular-nums">
                  Margin Ops: {simMetrics.operatingMargin.toFixed(1)}%
                </span>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/75 bg-[#F8FAFC] p-5">
                <span className="font-mono text-[11px] font-bold uppercase text-slate-500">
                  Break-Even Occupancy
                </span>
                <p className="mt-3 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                  {simMetrics.bepMinRooms} Kamar
                </p>
                <span className="mt-2 font-mono text-[11px] text-slate-500 tabular-nums">
                  Min. {simMetrics.bepOccPct}% • Selisih{' '}
                  {simMetrics.marginRooms >= 0 ? `+${simMetrics.marginRooms}` : simMetrics.marginRooms} kmr
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. FOOTER AKADEMIK & TEKNIS
         ===================================================================== */}
      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 sm:px-8">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#00AB6B] font-display text-sm font-extrabold text-white">
              K
            </span>
            <div>
              <div className="flex items-center gap-2">
                <strong className="font-display text-sm font-extrabold text-slate-900">
                  KELOLAKOSTT
                </strong>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F8F2] px-2 py-0.5 font-mono text-[10px] font-bold text-[#008754]">
                  <Scale className="h-3 w-3" />
                  14 CoA Akrual
                </span>
              </div>
              <p className="mt-0.5 max-w-xl text-xs text-slate-500">
                Dikembangkan sebagai Karya Perangkat Lunak Orisinal — Pemodelan Keuangan dan
                Simulasi Bisnis (2026/2027). Arsitektur Akuntansi Akrual &amp; Algoritma KOST-Index.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-xs font-semibold text-slate-700 transition-all duration-200 hover:border-[#00AB6B]/40 hover:bg-[#E8F8F2] hover:text-[#008754] active:scale-95"
              >
                <BookOpen
                  strokeWidth={2.2}
                  className="h-3.5 w-3.5 text-[#00AB6B] transition-transform duration-200 group-hover:scale-110"
                />
                <span>Panduan Pengguna (PDF)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="group inline-flex items-center gap-1.5 rounded-xl bg-[#00AB6B] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] hover:shadow-md active:scale-95"
            >
              <span>Buka Aplikasi Utama</span>
              <ArrowRight
                strokeWidth={2.2}
                className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
