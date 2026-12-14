import React, { useMemo, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { formatRp } from '../utils/formatters';

/* ============================================================================
   DATA STATIS & SKENARIO INTERAKTIF LANDING PAGE (100% Client-Side)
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
      { label: 'Okupansi Kamar', weight: '30%', raw: 80, contrib: '+24.0', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 76, contrib: '+19.0', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 70, contrib: '+14.0', warn: true },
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
      { label: 'Okupansi Kamar', weight: '30%', raw: 90, contrib: '+27.0', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 76, contrib: '+19.0', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 70, contrib: '+14.0', warn: true },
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
      { label: 'Okupansi Kamar', weight: '30%', raw: 90, contrib: '+27.0', warn: false },
      { label: 'Ketepatan Bayar', weight: '25%', raw: 100, contrib: '+25.0', warn: false },
      { label: 'Efisiensi Operasional', weight: '25%', raw: 80, contrib: '+20.0', warn: false },
      { label: 'Rasio Maintenance', weight: '20%', raw: 75, contrib: '+15.0', warn: false },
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
    note: 'Tutup Buku 1-Klik mengakui hak sewa 1 bulan dari 3 penghuni tahunan (202 → 401) sekaligus mencatat penyusutan bangunan & furnitur (504 → 104).',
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
    note: 'Kewajiban 201 lunas Rp 700.000; penghuni menerima sisa bersih Rp 550.000 dan potongan kerusakan Rp 150.000 otomatis tercatat ke 402.',
  },
};

const LANDING_ROOMS = [
  { id: 'K-01', type: 'VIP / AC', status: 'occupied', tenant: 'Dimas Pratama', rate: 1100000, maint: 75000, note: 'Pembayaran termin 6 bulan lancar. Margin unit sangat sehat (93%).' },
  { id: 'K-02', type: 'Standar', status: 'occupied', tenant: 'Raka Mahendra', rate: 800000, maint: 0, note: 'Sewa 12 bulan dikunci di 202 Pendapatan Diterima di Muka.' },
  { id: 'K-03', type: 'Standar', status: 'occupied', tenant: 'Nadia Putri', rate: 800000, maint: 50000, note: 'Penggantian kran air Rp 50.000 (6,2% tarif). Masih dalam batas aman.' },
  { id: 'K-04', type: 'Standar', status: 'occupied', tenant: 'Budi Santoso', rate: 800000, maint: 480000, alert: '60%', note: 'Peringatan Vampir Biaya: Servis AC + kebocoran pipa menyedot 60% tarif bulan ini.' },
  { id: 'K-05', type: 'VIP / AC', status: 'occupied', tenant: 'Aulia Rahman', rate: 1100000, maint: 45000, note: 'Unit VIP stabil, kontribusi laba tertinggi kedua bulan berjalan.' },
  { id: 'K-06', type: 'Standar', status: 'due', tenant: 'Fajar Nugroho', rate: 800000, maint: 0, alert: 'H+3', note: 'Jatuh Tempo H+3: Tercatat di 102 Piutang Sewa Penghuni Rp 800.000.' },
  { id: 'K-07', type: 'Standar', status: 'occupied', tenant: 'Siti Rahmawati', rate: 800000, maint: 0, note: 'Lunas tepat waktu tiap tanggal 1. Beban perbaikan Rp 0.' },
  { id: 'K-08', type: 'VIP / AC', status: 'occupied', tenant: 'Kevin Wijaya', rate: 1100000, maint: 0, note: 'Termin bulanan lunas tepat waktu. Tidak ada keluhan fasilitas.' },
  { id: 'K-09', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kamar siap huni. Tidak dibebankan iuran utilitas pada Fair Bill Calculator.' },
  { id: 'K-10', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kandidat prioritas simulasi upgrade VIP/AC di Lab Simulator.' },
];

const FIXED_COST = 1800000;
const TOTAL_ROOMS = 10;

export default function LandingPage({ onEnterApp }) {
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

  const rateSliderPct = ((simRate - 600000) / (1200000 - 600000)) * 100;
  const occSliderPct = ((simOcc - 1) / (10 - 1)) * 100;

  return (
    <div id="top" className="min-h-screen bg-alabaster text-ink">
      {/* =====================================================================
          1. STICKY NAVIGATION BAR (Minimalis, Editorial Precision)
         ===================================================================== */}
      <header className="sticky top-0 z-50 border-b border-hairline bg-alabaster/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[68px] max-w-[1260px] items-center justify-between gap-6 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <a href="#top" className="inline-flex items-center gap-2.5">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect x="1.5" y="1.5" width="17" height="17" stroke="#141514" strokeWidth="1.6" />
                <line x1="7.5" y1="1.5" x2="7.5" y2="18.5" stroke="#141514" strokeWidth="1.4" />
                <line x1="7.5" y1="10" x2="18.5" y2="10" stroke="#141514" strokeWidth="1.4" />
                <rect x="11" y="4.5" width="4.5" height="2.8" fill="#0F5132" />
              </svg>
              <span className="font-display text-lg font-extrabold tracking-[-0.04em] text-ink">
                KOSTNARA
              </span>
            </a>
            <span className="hidden rounded border border-hairline bg-white px-2 py-0.5 font-mono text-[11px] text-ink-secondary xl:inline-flex">
              v1.0 — Accrual &amp; Simulation Engine
            </span>
          </div>

          <nav className="hidden items-center gap-6 lg:flex" aria-label="Navigasi Utama">
            <a href="#masalah" className="text-[13.5px] font-medium text-ink-secondary transition hover:text-ink">
              Masalah Akuntansi Kos
            </a>
            <a href="#mesin-akrual" className="text-[13.5px] font-medium text-ink-secondary transition hover:text-ink">
              Mesin Akrual
            </a>
            <a href="#simulator" className="text-[13.5px] font-medium text-ink-secondary transition hover:text-ink">
              Simulator What-If
            </a>
            <a href="#kost-index" className="text-[13.5px] font-medium text-ink-secondary transition hover:text-ink">
              Formula KOST-Index
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="hidden items-center gap-2 rounded bg-emerald-forest px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-emerald-hover sm:inline-flex"
            >
              Buka Demo Aplikasi <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded border border-hairline-strong bg-white text-ink lg:hidden"
              aria-label="Toggle menu navigasi"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-hairline bg-white px-5 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              <a href="#masalah" onClick={() => setMobileMenuOpen(false)} className="border-b border-alabaster pb-2 text-sm font-medium">
                Masalah Akuntansi Kos
              </a>
              <a href="#mesin-akrual" onClick={() => setMobileMenuOpen(false)} className="border-b border-alabaster pb-2 text-sm font-medium">
                Mesin Akrual
              </a>
              <a href="#simulator" onClick={() => setMobileMenuOpen(false)} className="border-b border-alabaster pb-2 text-sm font-medium">
                Simulator What-If
              </a>
              <a href="#kost-index" onClick={() => setMobileMenuOpen(false)} className="border-b border-alabaster pb-2 text-sm font-medium">
                Formula KOST-Index
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterApp('dashboard');
                }}
                className="mt-1 inline-flex w-full items-center justify-center rounded bg-emerald-forest px-4 py-2.5 text-sm font-semibold text-white"
              >
                Buka Demo Aplikasi →
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* ===================================================================
            2. HERO SECTION (Split Layout: Sharp Copy + Live Interactive UI)
           =================================================================== */}
        <section
          className="py-12 sm:py-16"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(226, 224, 216, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(226, 224, 216, 0.35) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        >
          <div className="mx-auto grid max-w-[1260px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-12">
            {/* Left Copywriting Column */}
            <div className="lg:col-span-6">
              <div className="mb-5 inline-flex items-center gap-2 rounded border border-emerald-border bg-emerald-soft px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-emerald-forest">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-forest" />
                SISTEM INTELIJEN KEUANGAN &amp; SIMULASI BISNIS KOS
              </div>

              <h1 className="font-display text-3xl font-extrabold leading-[1.09] tracking-[-0.035em] text-ink sm:text-4xl xl:text-[46px]">
                Sewa tahunan dibayar di muka bukan laba hari ini. Berhenti mengelola kos pakai tebakan kas.
              </h1>

              <p className="mt-5 max-w-[560px] text-[15.5px] leading-relaxed text-ink-secondary">
                KOSTNARA memisahkan uang deposit dan pendapatan tangguhan secara otomatis, melacak kebocoran biaya perbaikan per kamar, serta mensimulasikan titik impas sebelum Anda menaikkan tarif atau merenovasi kamar.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onEnterApp('dashboard')}
                  className="inline-flex items-center gap-2 rounded bg-emerald-forest px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-hover"
                >
                  Jalankan Prototipe Interaktif <span aria-hidden="true">→</span>
                </button>
                <a
                  href="#mesin-akrual"
                  className="inline-flex items-center rounded border border-hairline-strong bg-white px-5 py-3 text-sm font-semibold text-ink transition hover:border-ink"
                >
                  Lihat Arsitektur Akrual
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-2.5 border-t border-hairline pt-4 font-mono text-xs text-ink-secondary">
                <span>CoA 14 Akun Standar</span>
                <span className="text-hairline-strong">•</span>
                <span>Amortisasi Akrual Otomatis</span>
                <span className="text-hairline-strong">•</span>
                <span>Simulasi Capital Budgeting</span>
              </div>
            </div>

            {/* Right Column: Live Interactive Balance Sheet & KOST-Index Terminal */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-lg border border-hairline bg-white transition hover:border-hairline-strong">
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-hairline bg-[#FAF9F6] px-4 py-3">
                  <span className="inline-flex items-center gap-2 rounded border border-emerald-border bg-emerald-soft px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-forest">
                    <span className="h-2 w-2 rounded-full bg-emerald-forest" />
                    NERACA SEIMBANG: SELISIH Rp 0
                  </span>

                  <div className="inline-flex rounded border border-hairline bg-[#F2F0EA] p-0.5 font-mono text-[11px]">
                    {Object.entries(HERO_SCENARIOS).map(([key, sc]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setHeroScenarioKey(key)}
                        className={`rounded-sm px-2 py-1 transition ${
                          heroScenarioKey === key
                            ? 'border border-hairline bg-white font-semibold text-ink'
                            : 'text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accounting Equation Panel */}
                <div className="p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px]">
                    <span className="font-semibold uppercase tracking-wider text-ink-muted">
                      PERSAMAAN NERACA REAL-TIME
                    </span>
                    <span className="text-ink-secondary">{heroData.caption}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 rounded border border-hairline bg-[#FAF9F6] p-3.5 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
                    <div>
                      <span className="block text-[11px] text-ink-secondary">Total Aset</span>
                      <strong className="font-mono text-sm font-bold text-ink tabular-nums">
                        {heroData.assets}
                      </strong>
                      <span className="block truncate font-mono text-[10px] text-ink-muted">
                        {heroData.assetsSub}
                      </span>
                    </div>
                    <span className="hidden font-mono text-sm font-bold text-ink-muted sm:inline">=</span>
                    <div>
                      <span className="block text-[11px] text-ink-secondary">Liabilitas</span>
                      <strong className="font-mono text-sm font-bold text-ink tabular-nums">
                        {heroData.liabilities}
                      </strong>
                      <span className="block truncate font-mono text-[10px] text-ink-muted">
                        {heroData.liabSub}
                      </span>
                    </div>
                    <span className="hidden font-mono text-sm font-bold text-ink-muted sm:inline">+</span>
                    <div>
                      <span className="block text-[11px] text-ink-secondary">Ekuitas Bersih</span>
                      <strong className="font-mono text-sm font-bold text-ink tabular-nums">
                        {heroData.equity}
                      </strong>
                      <span className="block truncate font-mono text-[10px] text-ink-muted">
                        {heroData.equitySub}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2 font-mono text-[11px] text-ink-secondary">
                    <span className="rounded-sm bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">
                      AUDIT
                    </span>
                    <span>{heroData.note}</span>
                  </div>
                </div>

                <div className="h-px bg-hairline" />

                {/* KOST-Index Live Breakdown */}
                <div className="p-5">
                  <div className="mb-4 flex items-end justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                        SKOR KESEHATAN BISNIS
                      </span>
                      <h2 className="mt-0.5 font-display text-lg font-bold text-ink">
                        KOST-Index Composite
                      </h2>
                    </div>
                    <div className="flex items-baseline gap-1 rounded border border-emerald-border bg-emerald-soft px-3 py-1.5 font-mono">
                      <span className="text-2xl font-bold leading-none text-emerald-forest tabular-nums">
                        {heroData.score}
                      </span>
                      <span className="text-xs text-emerald-forest/80">/ 100</span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {heroData.bars.map((bar) => (
                      <div key={bar.label}>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="font-medium text-ink">
                            {bar.label}{' '}
                            <span className="font-mono text-[11px] text-ink-muted">({bar.weight})</span>
                          </span>
                          <span
                            className={`font-mono text-[11.5px] font-semibold tabular-nums ${
                              bar.warn ? 'text-terracotta' : 'text-ink-secondary'
                            }`}
                          >
                            {bar.raw} / 100 • {bar.contrib}
                          </span>
                        </div>
                        <div className="h-[7px] w-full overflow-hidden rounded-sm bg-[#F2F0EA]">
                          <div
                            className={`h-full transition-all duration-300 ${
                              bar.warn ? 'bg-terracotta' : 'bg-emerald-forest'
                            }`}
                            style={{ width: `${bar.raw}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-hairline pt-3 font-mono text-[11px]">
                    <span>
                      Status: <strong className="text-emerald-forest">{heroData.statusText}</strong>
                    </span>
                    <span className="text-terracotta">{heroData.alertText}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
            3. SECTION MASALAH NYATA ("3 Jebakan Finansial Pemilik Kos")
           =================================================================== */}
        <section id="masalah" className="border-t border-hairline py-16">
          <div className="mx-auto max-w-[1260px] px-5 sm:px-8">
            <div className="mb-9 grid items-end gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <span className="font-mono text-[11px] font-semibold tracking-wider text-emerald-forest">
                  01 / DIAGNOSIS MASALAH AKUNTANSI KOS
                </span>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
                  3 Jebakan Finansial Pemilik Kos
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-ink-secondary lg:col-span-6">
                Catatan kas masuk-keluar sederhana menyembunyikan kewajiban sewa di muka dan biaya perbaikan per kamar. Berikut perbandingan langsung antara pencatatan kas konvensional dan mesin akrual KOSTNARA.
              </p>
            </div>

            <div className="overflow-hidden rounded-lg border border-hairline bg-white">
              <div className="hidden grid-cols-[1.05fr_1.1fr_1.25fr] border-b border-hairline bg-[#FAF9F6] font-mono text-[11px] font-bold tracking-wider lg:grid">
                <div className="px-5 py-3.5 text-ink-muted">JEBAKAN FINANSIAL</div>
                <div className="border-l border-hairline px-5 py-3.5 text-terracotta">
                  CARA LAMA (DISTORSI KAS)
                </div>
                <div className="border-l border-hairline px-5 py-3.5 text-emerald-forest">
                  MESIN KOSTNARA (AKRUAL &amp; PRESISI)
                </div>
              </div>

              {[
                {
                  idx: '01',
                  title: 'Ilusi Kas Sewa Tahunan & Deposit',
                  tag: 'Cash vs. Accrual Bias',
                  oldText:
                    'Pemilik menganggap uang deposit Rp 700.000 dan pembayaran sewa 12 bulan sebagai laba bulan ini. Laporan melonjak semu di awal, lalu arus kas defisit di bulan-bulan berikutnya.',
                  newText:
                    'Menguncinya otomatis di akun 201 Utang Deposit dan 202 Pendapatan Diterima di Muka, lalu mengamortisasi porsi 1 bulan setiap eksekusi tutup buku bulanan.',
                },
                {
                  idx: '02',
                  title: 'Kamar "Vampir" Biaya Perbaikan',
                  tag: 'Room-Level Unit Economics',
                  oldText:
                    'Total laba seluruh kos terlihat aman di buku kas global, padahal 1 kamar spesifik menyedot hingga 60% tarif sewanya untuk servis AC berulang dan perbaikan kebocoran.',
                  newText:
                    'Mengikat setiap pengeluaran 502 Beban Maintenance ke Room_ID untuk menghitung Room-Level Unit Economics dan memicu peringatan bila rasio melewati 30%.',
                },
                {
                  idx: '03',
                  title: 'Renovasi & Kenaikan Tarif Tanpa Hitungan',
                  tag: 'Capital Budgeting & BEP',
                  oldText:
                    'Mengubah kamar standar ke VIP/AC atau menaikkan tarif berdasarkan insting tanpa tahu kapan modal kembali dan berapa kamar kosong yang masih bisa ditanggung.',
                  newText:
                    'Menghitung Payback Period, ROI tahunan, serta batas toleransi kamar kosong (Break-Even Occupancy) secara instan sebelum dana renovasi dikeluarkan.',
                },
              ].map((row) => (
                <article
                  key={row.idx}
                  className="grid grid-cols-1 border-b border-hairline last:border-b-0 lg:grid-cols-[1.05fr_1.1fr_1.25fr]"
                >
                  <div className="flex items-start gap-3.5 p-5">
                    <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-hairline bg-[#F2F0EA] font-mono text-xs font-bold">
                      {row.idx}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">{row.title}</h3>
                      <span className="font-mono text-[11px] text-ink-muted">{row.tag}</span>
                    </div>
                  </div>
                  <div className="border-t border-hairline bg-terracotta/[0.025] p-5 text-sm leading-relaxed text-ink-secondary lg:border-l lg:border-t-0">
                    <span className="mb-1 block font-mono text-[10.5px] font-bold text-terracotta lg:hidden">
                      CARA LAMA
                    </span>
                    {row.oldText}
                  </div>
                  <div className="border-t border-hairline bg-emerald-forest/[0.025] p-5 text-sm leading-relaxed text-ink lg:border-l lg:border-t-0">
                    <span className="mb-1 block font-mono text-[10.5px] font-bold text-emerald-forest lg:hidden">
                      MESIN KOSTNARA
                    </span>
                    {row.newText}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ===================================================================
            4. SECTION FITUR INTI (Asymmetric Bento Grid — 4 Modul PRD)
           =================================================================== */}
        <section id="mesin-akrual" className="border-t border-hairline py-16">
          <div className="mx-auto max-w-[1260px] px-5 sm:px-8">
            <div className="mb-9 grid items-end gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <span className="font-mono text-[11px] font-semibold tracking-wider text-emerald-forest">
                  02 / ARSITEKTUR 4 MODUL TERINTEGRASI
                </span>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.03em] text-ink sm:text-4xl">
                  Dari Jurnal Berpasangan hingga Lab Simulasi Keputusan
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-ink-secondary lg:col-span-6">
                Empat modul inti dalam PRD KOSTNARA yang mengunci validitas persamaan akuntansi{' '}
                <span className="font-mono font-semibold text-ink">Aset = Liabilitas + Ekuitas</span>{' '}
                sekaligus mengubah data operasional menjadi keputusan tarif dan investasi.
              </p>
            </div>

            <div className="grid grid-cols-12 gap-5">
              {/* KARTU BESAR 1 (7 cols): Mesin Jurnal Akrual & Tutup Buku Otomatis */}
              <article className="col-span-12 flex flex-col gap-4 rounded-lg border border-hairline bg-white p-6 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
                      MODUL 03 • RULE-BASED ACCOUNTING ENGINE
                    </span>
                    <h3 className="mt-1 font-display text-xl font-bold text-ink">
                      Mesin Jurnal Akrual &amp; Tutup Buku Otomatis
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterApp('accounting')}
                    className="font-mono text-xs font-semibold text-emerald-forest hover:underline"
                  >
                    Buka Pusat Akuntansi →
                  </button>
                </div>

                <p className="text-sm text-ink-secondary">
                  Setiap transaksi check-in, penerimaan sewa tahunan, rekonsiliasi deposit saat check-out, hingga amortisasi tutup buku menghasilkan ayat jurnal berpasangan secara otomatis.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(JOURNAL_PRESETS).map(([key, jp]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setJournalKey(key)}
                      className={`rounded border px-2.5 py-1.5 font-mono text-[11.5px] transition ${
                        journalKey === key
                          ? 'border-ink bg-ink font-semibold text-white'
                          : 'border-hairline bg-[#FAF9F6] text-ink-secondary hover:border-hairline-strong hover:text-ink'
                      }`}
                    >
                      {jp.tabLabel}
                    </button>
                  ))}
                </div>

                <div className="overflow-hidden rounded border border-hairline">
                  <div className="flex flex-wrap justify-between gap-2 border-b border-hairline bg-[#FAF9F6] px-3.5 py-2 font-mono text-[11px] font-semibold text-ink-secondary">
                    <span>{journalData.ref}</span>
                    <span className="text-emerald-forest">AUTO-POSTED</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-hairline font-mono text-[10.5px] uppercase text-ink-muted">
                          <th className="px-3.5 py-2.5">Kode &amp; Nama Akun (CoA)</th>
                          <th className="px-3.5 py-2.5 text-right">Debit (Rp)</th>
                          <th className="px-3.5 py-2.5 text-right">Kredit (Rp)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2F0EA]">
                        {journalData.rows.map((r, i) => (
                          <tr key={i}>
                            <td className={`px-3.5 py-2.5 ${r.isCredit ? 'pl-8' : ''}`}>
                              <span className="mr-2 inline-block rounded-sm border border-hairline bg-[#F2F0EA] px-1.5 py-0.5 font-mono text-[11px] font-bold">
                                {r.code}
                              </span>
                              {r.name}
                            </td>
                            <td className={`px-3.5 py-2.5 text-right font-mono ${r.debit === '—' ? 'text-ink-muted' : ''}`}>
                              {r.debit}
                            </td>
                            <td className={`px-3.5 py-2.5 text-right font-mono ${r.credit === '—' ? 'text-ink-muted' : ''}`}>
                              {r.credit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-emerald-border bg-emerald-soft font-mono text-xs font-bold text-emerald-forest">
                          <td className="px-3.5 py-2.5">TOTAL PENJURNALAN (∑ DEBIT = ∑ KREDIT)</td>
                          <td className="px-3.5 py-2.5 text-right">{journalData.total}</td>
                          <td className="px-3.5 py-2.5 text-right">{journalData.total}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  <div className="border-t border-hairline bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-ink-secondary">
                    {journalData.note}
                  </div>
                </div>
              </article>

              {/* KARTU 2 (5 cols): Algoritma KOST-Index & Owner Decision Center */}
              <article
                id="kost-index"
                className="col-span-12 flex flex-col gap-4 rounded-lg border border-hairline bg-white p-6 lg:col-span-5"
              >
                <div>
                  <span className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
                    MODUL 01 • COMPOSITE SCORING
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold text-ink">
                    Algoritma <span className="font-mono">KOST-Index</span> &amp; Decision Center
                  </h3>
                </div>

                <p className="text-sm text-ink-secondary">
                  Skor kesehatan kos skala <span className="font-mono font-semibold">0–100</span> dengan bobot deterministik transparan dan kartu rekomendasi tindakan otomatis.
                </p>

                <div className="rounded bg-ink p-3.5 font-mono text-xs text-emerald-border">
                  <span className="mb-1 block text-[9.5px] tracking-widest text-[#9DA39E]">
                    RUMUS KOMPOSIT KOST-INDEX
                  </span>
                  KI = 0.30(S_okupansi) + 0.25(S_bayar) + 0.25(S_efisiensi) + 0.20(S_maintenance)
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { pct: '30%', title: 'Okupansi', sub: 'Kamar Terisi / Total' },
                    { pct: '25%', title: 'Ketepatan Bayar', sub: 'Lunas Tepat Waktu' },
                    { pct: '25%', title: 'Efisiensi Ops', sub: '100 − (Beban / Rev)' },
                    { pct: '20%', title: 'Maintenance', sub: '100 − (Maint/Rev×200)' },
                  ].map((w) => (
                    <div key={w.title} className="flex items-center gap-2.5 rounded border border-hairline bg-[#FAF9F6] p-2.5">
                      <span className="font-mono text-sm font-bold text-emerald-forest">{w.pct}</span>
                      <div>
                        <strong className="block text-xs text-ink">{w.title}</strong>
                        <span className="block font-mono text-[10px] text-ink-muted">{w.sub}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-auto space-y-2.5">
                  <div className="rounded border border-terracotta-border border-l-4 border-l-terracotta bg-terracotta-soft p-3 text-xs">
                    <div className="mb-1 flex justify-between font-mono text-[10.5px] font-bold text-terracotta">
                      <span>PERINGATAN UNIT K-04</span>
                      <span>RASIO 60% &gt; 30%</span>
                    </div>
                    <p className="text-ink-secondary">
                      Beban perbaikan <span className="font-mono font-semibold">Rp 480.000</span> dari tarif <span className="font-mono font-semibold">Rp 800.000</span>. Evaluasi unit AC sebelum laba kamar tergerus.
                    </p>
                  </div>
                  <div className="rounded border border-emerald-border border-l-4 border-l-emerald-forest bg-emerald-soft p-3 text-xs">
                    <div className="mb-1 flex justify-between font-mono text-[10.5px] font-bold text-emerald-forest">
                      <span>REKOMENDASI TARIF</span>
                      <span>MARGIN AMAN</span>
                    </div>
                    <p className="text-ink-secondary">
                      Okupansi stabil <span className="font-mono font-semibold">80%</span>. Kenaikan tarif <span className="font-mono font-semibold">+Rp 50.000</span> menaikkan laba <span className="font-mono font-semibold">+Rp 400.000/bln</span>.
                    </p>
                  </div>
                </div>
              </article>

              {/* KARTU 3 (12 cols): Peta Okupansi 10 Kamar & Fair Bill Calculator */}
              <article className="col-span-12 rounded-lg border border-hairline bg-white p-6">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
                      MODUL 02 • ROOM UNIT ECONOMICS &amp; UTILITY SPLIT
                    </span>
                    <h3 className="mt-1 font-display text-xl font-bold text-ink">
                      Peta Okupansi 10 Kamar &amp; Fair Bill Calculator
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-4 font-mono text-[11.5px] text-ink-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-sm bg-emerald-forest" /> Terisi (7)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-sm bg-terracotta" /> Jatuh Tempo (1)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <i className="h-2.5 w-2.5 rounded-sm border border-hairline-strong bg-[#F2F0EA]" /> Kosong (2)
                    </span>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Left: 10-Room Grid */}
                  <div className="flex flex-col gap-3.5 lg:col-span-7">
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-ink-secondary">
                      <span>Klik nomor kamar untuk inspeksi <em>Room Unit Economics</em></span>
                      <span className="font-mono font-semibold">{activeRoomsCount} Penghuni Aktif / 10 Unit</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {LANDING_ROOMS.map((room) => {
                        const isSel = room.id === selectedRoomId;
                        const statusStyle =
                          room.status === 'occupied'
                            ? 'border-t-[3px] border-t-emerald-forest bg-white'
                            : room.status === 'due'
                            ? 'border-t-[3px] border-t-terracotta bg-terracotta-soft'
                            : 'border-t-[3px] border-t-hairline-strong bg-[#F2F0EA] opacity-85';
                        return (
                          <button
                            key={room.id}
                            type="button"
                            onClick={() => setSelectedRoomId(room.id)}
                            className={`flex flex-col justify-between gap-1.5 rounded border p-2.5 text-left transition ${statusStyle} ${
                              isSel ? 'border-ink ring-1 ring-ink' : 'border-hairline hover:border-ink'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-xs font-bold text-ink">{room.id}</span>
                              {room.alert && (
                                <span className="rounded-sm bg-terracotta px-1 py-0.5 font-mono text-[9.5px] font-bold text-white">
                                  {room.alert}
                                </span>
                              )}
                            </div>
                            <span className="text-[10.5px] text-ink-muted">{room.type}</span>
                            <span className="font-mono text-[11px] font-semibold text-ink tabular-nums">
                              {room.status === 'vacant' ? 'Kosong' : `Rp ${room.rate / 1000}k`}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-4 rounded border border-hairline bg-[#FAF9F6] p-3.5">
                      <div className="flex items-start gap-3">
                        <span className="rounded-sm bg-ink px-2 py-1 font-mono text-xs font-bold text-white">
                          {selectedRoom.id}
                        </span>
                        <div>
                          <strong className="block text-xs font-bold text-ink">
                            {selectedRoom.type} • {selectedRoom.tenant}
                          </strong>
                          <span className="text-xs text-ink-secondary">{selectedRoom.note}</span>
                        </div>
                      </div>
                      <div className="flex gap-4 font-mono text-xs tabular-nums">
                        <div>
                          <span className="block text-[10px] uppercase text-ink-muted">Tarif/Bln</span>
                          <strong>{formatRp(selectedRoom.rate)}</strong>
                        </div>
                        <div>
                          <span className="block text-[10px] uppercase text-ink-muted">Beban 502</span>
                          <strong className={selectedRoom.maint >= selectedRoom.rate * 0.3 ? 'text-terracotta' : ''}>
                            {formatRp(selectedRoom.maint)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right: Fair Bill Calculator */}
                  <div className="flex flex-col justify-between gap-4 rounded border border-hairline bg-[#FAF9F6] p-5 lg:col-span-5">
                    <div>
                      <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                        FAIR BILL CALCULATOR (AKUN 501)
                      </span>
                      <h4 className="mt-1 font-display text-base font-bold text-ink">
                        Pembagi Utilitas Bersama Adil
                      </h4>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Tagihan listrik, air, dan internet dibagi proporsional hanya ke kamar berpenghuni aktif.
                      </p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      {[
                        { label: 'Listrik Area & Token Bersama', val: billElectric, set: setBillElectric, step: 50000 },
                        { label: 'Air PDAM / Pompa', val: billWater, set: setBillWater, step: 20000 },
                        { label: 'Internet Fiber 100 Mbps', val: billInternet, set: setBillInternet, step: 25000 },
                      ].map((item) => (
                        <label key={item.label} className="flex items-center justify-between gap-3">
                          <span className="text-ink">{item.label}</span>
                          <div className="inline-flex items-center gap-1.5 rounded border border-hairline-strong bg-white px-2.5 py-1.5 font-mono text-xs text-ink-muted">
                            <span>Rp</span>
                            <input
                              type="number"
                              min={0}
                              step={item.step}
                              value={item.val}
                              onChange={(e) => item.set(Number(e.target.value) || 0)}
                              className="w-24 bg-transparent text-right font-mono font-semibold text-ink tabular-nums focus:outline-none"
                            />
                          </div>
                        </label>
                      ))}
                    </div>

                    <div className="space-y-1.5 border-t border-hairline pt-3 font-mono text-xs tabular-nums">
                      <div className="flex justify-between text-ink-secondary">
                        <span>Total Utilitas Bersama</span>
                        <strong>{formatRp(fairBillTotal)}</strong>
                      </div>
                      <div className="flex justify-between text-ink-secondary">
                        <span>Dibagi Penghuni Aktif</span>
                        <strong>{activeRoomsCount} Kamar Aktif</strong>
                      </div>
                      <div className="mt-2 flex items-center justify-between rounded border border-emerald-border bg-emerald-soft px-3 py-2.5 text-xs font-bold text-emerald-forest">
                        <span className="font-sans">Iuran Adil per Penghuni</span>
                        <span>{formatRp(fairBillPerTenant)} / bln</span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              {/* KARTU LEBAR 4 (12 cols): Mini-Simulator "Anti-Boncos" */}
              <article
                id="simulator"
                className="col-span-12 rounded-lg border border-hairline-strong bg-white p-6 sm:p-8"
              >
                <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-semibold tracking-wider text-ink-muted">
                      MODUL 04 • INTERACTIVE SANDBOX
                    </span>
                    <h3 className="mt-1 font-display text-xl font-bold text-ink">
                      Mini-Simulator &ldquo;Anti-Boncos&rdquo; — Uji Tarif &amp; Titik Impas
                    </h3>
                  </div>

                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                    {[
                      { label: 'Krisis Libur (2 Kmr)', rate: 650000, occ: 2 },
                      { label: 'Baseline (8 Kmr)', rate: 850000, occ: 8 },
                      { label: 'Upgrade VIP (9 Kmr)', rate: 1150000, occ: 9 },
                    ].map((p) => {
                      const active = simRate === p.rate && simOcc === p.occ;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setSimRate(p.rate);
                            setSimOcc(p.occ);
                          }}
                          className={`rounded border px-2.5 py-1.5 transition ${
                            active
                              ? 'border-ink bg-ink font-semibold text-white'
                              : 'border-hairline bg-[#FAF9F6] text-ink-secondary hover:border-ink hover:text-ink'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-7 lg:grid-cols-12">
                  {/* Left Controls */}
                  <div className="flex flex-col justify-between gap-5 rounded border border-hairline bg-[#FAF9F6] p-5 lg:col-span-5">
                    <div>
                      <div className="mb-2 flex items-baseline justify-between gap-2">
                        <label htmlFor="landingRateSlider" className="text-sm font-semibold text-ink">
                          Simulasi Tarif Sewa Bulanan
                        </label>
                        <span className="font-mono text-base font-bold text-emerald-forest tabular-nums">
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
                        style={{
                          background: `linear-gradient(to right, #0F5132 0%, #0F5132 ${rateSliderPct}%, #E2E0D8 ${rateSliderPct}%, #E2E0D8 100%)`,
                        }}
                      />
                      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-muted">
                        <span>Rp 600.000</span>
                        <span>Rp 900.000</span>
                        <span>Rp 1.200.000</span>
                      </div>
                    </div>

                    <div>
                      <div className="mb-2 flex items-baseline justify-between gap-2">
                        <label htmlFor="landingOccSlider" className="text-sm font-semibold text-ink">
                          Jumlah Kamar Terisi
                        </label>
                        <span className="font-mono text-base font-bold text-emerald-forest tabular-nums">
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
                        style={{
                          background: `linear-gradient(to right, #0F5132 0%, #0F5132 ${occSliderPct}%, #E2E0D8 ${occSliderPct}%, #E2E0D8 100%)`,
                        }}
                      />
                      <div className="mt-1.5 flex justify-between font-mono text-[11px] text-ink-muted">
                        <span>1 Kamar</span>
                        <span>5 Kamar</span>
                        <span>10 Kamar</span>
                      </div>
                    </div>

                    <div className="rounded border border-hairline border-l-[3px] border-l-ink bg-white p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                            BIAYA TETAP OPERASIONAL (TERKUNCI)
                          </span>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Listrik umum, kebersihan, internet, dan penyusutan dasar.
                          </p>
                        </div>
                        <span className="rounded bg-[#F2F0EA] px-2.5 py-1 font-mono text-xs font-bold text-ink tabular-nums">
                          Rp 1.800.000/bln
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Output Readout */}
                  <div className="flex flex-col justify-between gap-5 rounded border border-hairline bg-white p-5 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3.5">
                      <div>
                        <span className="block font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                          HASIL PROYEKSI BULANAN REAL-TIME
                        </span>
                        <span className="mt-1 block font-mono text-xs text-ink-secondary tabular-nums">
                          {simOcc} kamar × {formatRp(simRate)} − Rp 1.800.000
                        </span>
                      </div>
                      <span
                        className={`rounded px-3.5 py-1.5 font-mono text-xs font-bold tracking-wider text-white ${
                          simMetrics.netProfit > 0
                            ? 'bg-emerald-forest'
                            : simMetrics.netProfit < 0
                            ? 'bg-terracotta'
                            : 'bg-ink'
                        }`}
                      >
                        {simMetrics.status}
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded border border-hairline bg-[#FAF9F6] p-3.5">
                        <span className="text-xs text-ink-secondary">Estimasi Pendapatan</span>
                        <strong className="mt-1 block font-mono text-lg font-bold text-ink tabular-nums">
                          {formatRp(simMetrics.revenue)}
                        </strong>
                        <span className="font-mono text-[10.5px] text-ink-muted">Akun 401 Terakui</span>
                      </div>
                      <div className="rounded border border-hairline-strong bg-white p-3.5">
                        <span className="text-xs text-ink-secondary">Laba Operasional Bersih</span>
                        <strong
                          className={`mt-1 block font-mono text-lg font-bold tabular-nums ${
                            simMetrics.netProfit >= 0 ? 'text-emerald-forest' : 'text-terracotta'
                          }`}
                        >
                          {simMetrics.netProfit === 0 ? 'Rp 0' : formatRp(simMetrics.netProfit, true)}
                        </strong>
                        <span className="font-mono text-[10.5px] text-ink-muted">
                          Margin Operasi: {simMetrics.operatingMargin.toFixed(1)}%
                        </span>
                      </div>
                      <div className="rounded border border-hairline bg-[#FAF9F6] p-3.5">
                        <span className="text-xs text-ink-secondary">Titik Impas Minimum (BEP)</span>
                        <strong className="mt-1 block font-mono text-lg font-bold text-ink tabular-nums">
                          {simMetrics.bepMinRooms} Kamar
                        </strong>
                        <span className="font-mono text-[10.5px] text-ink-muted">
                          Exact {simMetrics.bepExact.toFixed(2)} kmr • {simMetrics.bepOccPct}% okupansi
                        </span>
                      </div>
                    </div>

                    <div className="border-t border-hairline pt-3.5">
                      <div className="mb-2.5 flex flex-wrap justify-between gap-2 font-mono text-[11px] font-semibold">
                        <span className="text-ink-secondary">VISUALISASI AMBANG BATAS IMPAS (10 KAMAR)</span>
                        <span className={simMetrics.netProfit >= 0 ? 'text-emerald-forest' : 'text-terracotta'}>
                          {simMetrics.netProfit > 0
                            ? simMetrics.marginRooms > 0
                              ? `Margin Aman: +${simMetrics.marginRooms} kamar di atas BEP`
                              : `Tepat melampaui BEP (surplus ${formatRp(simMetrics.netProfit)})`
                            : simMetrics.netProfit < 0
                            ? `Defisit: butuh +${simMetrics.bepMinRooms - simOcc} kamar lagi untuk impas`
                            : 'Titik Impas: pendapatan tepat menutup biaya tetap'}
                        </span>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                        {Array.from({ length: TOTAL_ROOMS }, (_, idx) => {
                          const i = idx + 1;
                          let cls = 'border-hairline bg-[#F2F0EA] text-ink-muted';
                          if (i <= simOcc && i <= simMetrics.bepMinRooms) {
                            cls = 'border-ink bg-ink text-white';
                          } else if (i <= simOcc && i > simMetrics.bepMinRooms) {
                            cls = 'border-emerald-forest bg-emerald-forest text-white';
                          } else if (i > simOcc && i <= simMetrics.bepMinRooms) {
                            cls = 'border-dashed border-terracotta bg-terracotta-soft text-terracotta';
                          }
                          return (
                            <div
                              key={i}
                              className={`flex h-7 items-center justify-center rounded-sm border font-mono text-[10.5px] font-semibold ${cls}`}
                            >
                              K{String(i).padStart(2, '0')}
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-3 font-mono text-[10.5px] text-ink-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <i className="h-2.5 w-2.5 rounded-sm bg-ink" /> Penutup BEP
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <i className="h-2.5 w-2.5 rounded-sm bg-emerald-forest" /> Laba Bersih
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <i className="h-2.5 w-2.5 rounded-sm border border-dashed border-terracotta bg-terracotta-soft" /> Kurang ke BEP
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEnterApp('simulator')}
                          className="font-mono text-xs font-semibold text-emerald-forest hover:underline"
                        >
                          Buka Lab Simulator Lengkap →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* =====================================================================
          5. FOOTER AKADEMIK & TEKNIS
         ===================================================================== */}
      <footer className="border-t border-hairline bg-white py-12">
        <div className="mx-auto flex max-w-[1260px] flex-wrap items-start justify-between gap-8 px-5 sm:px-8">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-display text-lg font-extrabold tracking-[-0.04em] text-ink">
                KOSTNARA
              </span>
              <span className="rounded border border-hairline bg-alabaster px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                Smart Boarding House &amp; Financial Intelligence System
              </span>
            </div>
            <p className="font-display text-base font-bold text-ink">
              &ldquo;Kelola Kos, Kendalikan Biaya, Optimalkan Keuntungan.&rdquo;
            </p>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Dikembangkan sebagai Karya Perangkat Lunak Orisinal — Pemodelan Keuangan dan Simulasi Bisnis (2026/2027). Arsitektur Akuntansi Akrual &amp; Algoritma KOST-Index.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11.5px] text-ink-muted">
              <span>CoA 14 Akun Standar</span>
              <span>•</span>
              <span>Double-Entry Accrual Ledger</span>
              <span>•</span>
              <span>Standalone Local Storage Engine</span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="inline-flex items-center gap-2 rounded bg-emerald-forest px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-hover"
            >
              Buka Aplikasi Utama <span aria-hidden="true">→</span>
            </button>
            <a href="#top" className="font-mono text-xs text-ink-secondary hover:text-emerald-forest">
              Kembali ke atas ↑
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
