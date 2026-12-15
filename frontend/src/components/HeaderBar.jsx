import React from 'react';
import {
  Activity,
  Building2,
  BookOpenCheck,
  SlidersHorizontal,
  Database,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import { formatRp } from '../utils/formatters';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard & KOST-Index', icon: Activity },
  { id: 'operations', label: 'Operasional & Kamar', icon: Building2 },
  { id: 'accounting', label: 'Pusat Akuntansi', icon: BookOpenCheck },
  { id: 'simulator', label: 'Lab Simulator What-If', icon: SlidersHorizontal },
];

export default function HeaderBar({ activeTab, onSelectTab, onBackToHome }) {
  const { reports, activeAction, seedDummyData } = useKost();

  const bs = reports?.balanceSheet;
  const isBalanced = bs ? bs.isBalanced : true;

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-alabaster/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand + Mode Standalone Badge + Balance Sheet Integrity Pill */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded border border-ink bg-white font-display text-sm font-extrabold text-ink">
              K
            </span>
            <div>
              <span className="font-display text-base font-extrabold tracking-tight text-ink">
                KOSTNARA
              </span>
              <p className="hidden text-[11px] text-ink-muted sm:block">
                Smart Boarding House &amp; Financial Intelligence
              </p>
            </div>
          </div>

          {/* Standalone Engine Mode Badge */}
          <span className="inline-flex items-center gap-1.5 rounded border border-hairline-strong bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary">
            <HardDrive className="h-3.5 w-3.5 text-emerald-forest" />
            Mode: Standalone Engine (Local Storage)
          </span>

          {/* Global Balance Sheet Integrity Badge */}
          {isBalanced ? (
            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-border bg-emerald-soft px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-forest tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" />
              NERACA SEIMBANG (BALANCE) • Selisih {formatRp(bs?.difference ?? 0)}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border border-terracotta-border bg-terracotta-soft px-2.5 py-1 font-mono text-[11px] font-semibold text-terracotta tabular-nums">
              <AlertTriangle className="h-3.5 w-3.5" />
              SELISIH NERACA: {formatRp(bs?.difference ?? 0)}
            </span>
          )}
        </div>

        {/* Demo Reset Control & Back to Landing */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-1 rounded border border-hairline-strong bg-white px-2.5 py-1.5 font-mono text-[11px] font-medium text-ink-secondary transition hover:border-ink hover:text-ink"
          >
            ← Kembali ke Beranda
          </button>

          <button
            type="button"
            onClick={seedDummyData}
            disabled={Boolean(activeAction)}
            className="inline-flex items-center gap-1.5 rounded border border-emerald-forest bg-emerald-forest px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-hover disabled:opacity-60"
          >
            <Database className="h-3.5 w-3.5" />
            <span>Isi Data Dummy 10 Kamar</span>
          </button>
        </div>
      </div>

      {/* Primary Module Tabs */}
      <nav className="border-t border-hairline bg-white">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 sm:px-6">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition sm:text-sm ${
                  active
                    ? 'border-emerald-forest text-emerald-forest'
                    : 'border-transparent text-ink-secondary hover:border-hairline-strong hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
