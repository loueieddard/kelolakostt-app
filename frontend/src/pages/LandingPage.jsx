import React, { useState } from 'react';
import {
  Menu,
  X,
  BookOpen,
  BookOpenCheck,
  Building2,
  Landmark,
  SlidersHorizontal,
} from 'lucide-react';
import IconBadge from '../components/IconBadge';

const TICKER_METRICS = [
  { label: 'STANDAR BUKU BESAR', value: '14 CoA Akrual', highlight: true },
  { label: 'VALIDASI NERACA', value: 'Selisih Rp 0', highlight: false },
  { label: 'SKOR KESEHATAN', value: 'KOST-Index 0-100', highlight: false },
  { label: 'ALOKASI LIKUIDITAS', value: '5 Kantong Kas', highlight: false },
];

const FEATURE_CARDS = [
  {
    number: '01',
    title: 'Pembukuan Akrual 14 CoA',
    description:
      'Mencatat uang deposit (Akun 201) dan sewa multi-bulan (Akun 202) sebagai kewajiban, lalu mengamortisasi pendapatan saat Tutup Buku.',
    icon: BookOpenCheck,
    targetTab: 'accounting',
    actionLabel: 'Lihat Pusat Akuntansi',
  },
  {
    number: '02',
    title: '5 Kantong Alokasi Kas',
    description:
      'Memisahkan saldo kas menjadi pos deposit, sewa di muka, cadangan perawatan, pajak, dan batas aman penarikan prive pemilik.',
    icon: Landmark,
    targetTab: 'dashboard',
    actionLabel: 'Lihat Alokasi Kas',
  },
  {
    number: '03',
    title: 'Operasional Kamar & Tagihan WA',
    description:
      'Kelola unit kamar, denda keterlambatan fleksibel, pengingat WhatsApp 3 level, kuitansi digital, hingga berita acara checkout PDF.',
    icon: Building2,
    targetTab: 'operations',
    actionLabel: 'Lihat Operasional Kamar',
  },
  {
    number: '04',
    title: 'Lab Simulator What-If',
    description:
      'Hitung dampak perubahan tarif, biaya renovasi, dan penurunan okupansi terhadap titik impas tanpa mengubah buku besar aktif.',
    icon: SlidersHorizontal,
    targetTab: 'simulator',
    actionLabel: 'Buka Lab Simulator',
  },
];

const PREVIEW_POCKETS = [
  { label: 'Titipan Deposit & Sewa Muka', pct: 48, barClass: 'bg-[#1a1919]' },
  { label: 'Cadangan Perawatan & Pajak', pct: 30, barClass: 'bg-[#6d6c6b]' },
  { label: 'Kas Bebas Aman Prive', pct: 22, barClass: 'bg-[#e4f222]' },
];

export default function LandingPage({ onEnterApp, onOpenGuide }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div id="top" className="min-h-screen bg-[#f4f2f0] text-[#0c0a08]">
      {/* Sticky Navigation Bar (Paper #ffffff, 1px Hairline, Subtle Inset Highlight) */}
      <header className="ramp-nav-glass sticky top-0 z-40 border-b border-[#e5e7eb] bg-[#ffffff]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <a
            href="#top"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[6px] pr-2"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#1a1919] text-[14px] text-[#e4f222]">
              K
            </span>
            <span className="text-[16px] tracking-[-0.01em] text-[#0c0a08]">KELOLAKOSTT</span>
          </a>

          <nav aria-label="Navigasi Beranda" className="hidden items-center gap-2 md:flex">
            <a
              href="#fitur-utama"
              className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
            >
              Fitur Utama
            </a>
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] px-3 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
              >
                <BookOpen strokeWidth={1.75} className="h-4 w-4 text-[#6d6c6b]" aria-hidden="true" />
                <span>Panduan Pengguna</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onEnterApp('dashboard')}
              className="ml-2 inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
            >
              Masuk Aplikasi
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#0c0a08] bg-transparent px-3 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] md:hidden"
          >
            {mobileMenuOpen ? (
              <X strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi Seluler"
            className="border-t border-[#e5e7eb] bg-[#ffffff] px-4 py-4 md:hidden"
          >
            <div className="flex flex-col gap-2">
              <a
                href="#fitur-utama"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-[44px] items-center rounded-[6px] px-3 text-[14px] text-[#0c0a08] hover:bg-[#f4f2f0]"
              >
                Fitur Utama
              </a>
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenGuide();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] px-3 text-left text-[14px] text-[#0c0a08] hover:bg-[#f4f2f0]"
                >
                  <BookOpen strokeWidth={1.75} className="h-4 w-4 text-[#6d6c6b]" aria-hidden="true" />
                  <span>Panduan Pengguna (PDF)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterApp('dashboard');
                }}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[14px] text-[#0c0a08]"
              >
                Masuk Aplikasi
              </button>
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* Editorial Hero Section on Bone (#f4f2f0) Canvas */}
        <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 md:py-20 lg:py-24">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Left: Editorial Display Headline (64px / 48px, lh 1.0, weight 400), Subhead, 1 Highlighter CTA */}
            <div className="text-left lg:col-span-7">
              <h1 className="text-[40px] leading-[1.02] tracking-[-0.03em] text-[#0c0a08] sm:text-[48px] lg:text-[64px] lg:leading-[1.0]">
                Kelola keuangan kos dengan akuntansi akrual yang rapi.
              </h1>

              <p className="mt-6 max-w-xl text-[18px] leading-[1.45] text-[#6d6c6b] sm:text-[20px] sm:leading-[1.35]">
                Pisahkan deposit penghuni, sewa dibayar di muka, dan kas bebas tarik secara
                otomatis tanpa menebak saldo rekening.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onEnterApp('dashboard')}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-[6px] bg-[#e4f222] px-6 text-[16px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
                >
                  Buka Aplikasi →
                </button>
              </div>
            </div>

            {/* Right: Flat Shadow-Free White Content Card (16px radius, 1px #e5e7eb border) */}
            <div className="min-w-0 lg:col-span-5">
              <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                  <div>
                    <p className="ramp-caption text-[#6d6c6b]">ILUSTRASI BUKU BESAR KOS</p>
                    <h2 className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]">
                      Ringkasan Kas &amp; Kewajiban
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-2.5 py-1 text-[10px] uppercase tracking-[0.018em] text-[#0c0a08]">
                    Neraca Seimbang
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-[12px] bg-[#f4f2f0] p-3.5">
                    <p className="ramp-caption text-[#6d6c6b]">KAS (101)</p>
                    <p className="mt-1 text-[16px] text-[#0c0a08] tabular-nums">Rp 31.200.000</p>
                  </div>

                  <div className="rounded-[12px] bg-[#f4f2f0] p-3.5">
                    <p className="ramp-caption text-[#6d6c6b]">KEWAJIBAN</p>
                    <p className="mt-1 text-[16px] text-[#0c0a08] tabular-nums">Rp 24.400.000</p>
                  </div>

                  <div className="rounded-[12px] border border-[#0c0a08] bg-[#ffffff] p-3.5">
                    <p className="ramp-caption text-[#6d6c6b]">BEBAS PRIVE</p>
                    <p className="mt-1 text-[16px] text-[#0c0a08] tabular-nums">Rp 6.800.000</p>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#e5e7eb] pt-4">
                  <div className="flex items-center justify-between text-[13px] text-[#6d6c6b]">
                    <span>Proporsi 5 Kantong Kas</span>
                    <span className="text-[#0c0a08] tabular-nums">22% Aman Ditarik</span>
                  </div>

                  <div
                    className="mt-3 flex h-2.5 w-full overflow-hidden rounded-[6px] border border-[#e5e7eb] bg-[#f4f2f0]"
                    aria-hidden="true"
                  >
                    {PREVIEW_POCKETS.map((item) => (
                      <div
                        key={item.label}
                        style={{ width: `${item.pct}%` }}
                        className={`h-full border-r border-[#ffffff] last:border-r-0 ${item.barClass}`}
                      />
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-[#6d6c6b]">
                    {PREVIEW_POCKETS.map((item) => (
                      <span key={item.label} className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-[2px] border border-[#0c0a08]/20 ${item.barClass}`}
                          aria-hidden="true"
                        />
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Bleed Dark Live Counter Ticker Strip (Obsidian #1a1919) */}
        <section
          aria-label="Indikator Mesin Akuntansi"
          className="border-y border-[#1a1919] bg-[#1a1919] text-[#ffffff]"
        >
          <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-4">
            {TICKER_METRICS.map((metric) => (
              <div
                key={metric.label}
                className="flex flex-col items-start border-l border-[#ffffff]/15 pl-4 first:border-l-0 first:pl-0"
              >
                <span className="ramp-caption inline-flex items-center gap-2 text-[#6d6c6b]">
                  <span
                    className={`h-2 w-2 rounded-[2px] ${
                      metric.highlight ? 'bg-[#e4f222]' : 'bg-[#6d6c6b]'
                    }`}
                    aria-hidden="true"
                  />
                  {metric.label}
                </span>
                <span className="mt-0.5 text-[14px] text-[#ffffff] tabular-nums">
                  {metric.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Section: 4 Flat Content Cards (16px radius, 1px #e5e7eb border) */}
        <section id="fitur-utama" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-24">
          <div className="max-w-2xl text-left">
            <p className="ramp-caption text-[#6d6c6b]">ARSITEKTUR MODUL</p>
            <h2 className="mt-1 text-[28px] leading-[1.14] text-[#0c0a08] sm:text-[40px] sm:leading-[1.05]">
              Empat modul inti pembukuan kos
            </h2>
            <p className="mt-4 text-[16px] leading-[1.5] text-[#6d6c6b]">
              Dirancang khusus untuk pencatatan unit kamar, tagihan bulanan, dan laporan keuangan
              akrual pemilik kos.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {FEATURE_CARDS.map((card) => (
              <article
                key={card.number}
                className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 text-left transition-colors hover:border-[#0c0a08]"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="ramp-caption text-[#6d6c6b]">MODUL {card.number}</span>
                    <IconBadge icon={card.icon} tone="property" size="md" />
                  </div>
                  <h3 className="mt-5 text-[24px] leading-[1.17] text-[#0c0a08]">{card.title}</h3>
                  <p className="mt-3 text-[16px] leading-[1.5] text-[#6d6c6b]">
                    {card.description}
                  </p>
                </div>

                <div className="mt-6 border-t border-[#e5e7eb] pt-4">
                  <button
                    type="button"
                    onClick={() => onEnterApp(card.targetTab)}
                    className="inline-flex min-h-[44px] items-center rounded-[6px] px-2 -ml-2 text-[14px] text-[#0c0a08] underline decoration-[#d3d3d3] underline-offset-4 transition-colors hover:bg-[#f4f2f0] hover:decoration-[#0c0a08]"
                  >
                    {card.actionLabel}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Inverted Obsidian (#1a1919) Editorial Footer */}
      <footer className="bg-[#1a1919] text-[#ffffff]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-6 px-4 py-12 sm:flex-row sm:items-center sm:px-6">
          <div className="text-left">
            <p className="text-[16px] text-[#ffffff]">KELOLAKOSTT</p>
            <p className="mt-1.5 text-[13px] text-[#6d6c6b]">
              Sistem Akuntansi Akrual 14 CoA &amp; Simulasi Bisnis Rumah Kos (2026/2027).
            </p>
          </div>

          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#ffffff]/30 bg-transparent px-4 text-[14px] text-[#ffffff] transition-colors hover:border-[#e4f222] hover:text-[#e4f222]"
            >
              <BookOpen strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Panduan Pengguna (PDF)</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
