import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Loader2,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import { formatRp, formatNumber, formatDateId } from '../utils/formatters';

const REPORT_TABS = [
  { id: 'balance', label: 'Neraca (Balance Sheet)' },
  { id: 'income', label: 'Laba Rugi & Ekuitas' },
  { id: 'journal', label: 'Jurnal Umum Otomatis' },
];

export default function AccountingPage() {
  const { reports, activeAction, handleMonthlyClosing } = useKost();
  const [activeSubTab, setActiveSubTab] = useState('balance');
  const [depreciationInput, setDepreciationInput] = useState(1000000);

  if (!reports) {
    return (
      <div className="rounded-md border border-hairline bg-white p-8 text-center text-sm text-ink-secondary">
        Memuat laporan keuangan dari mesin akuntansi...
      </div>
    );
  }

  const { generalJournal, incomeStatement, equityStatement, balanceSheet } = reports;

  return (
    <div className="space-y-6">
      {/* Top Action Bar: 1-Click Monthly Closing & Amortization */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-hairline-strong bg-white p-5">
        <div>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-forest">
            PROSES AKRUAL &amp; TUTUP BUKU BULANAN
          </span>
          <h2 className="mt-1 font-display text-lg font-bold text-ink">
            Eksekusi Amortisasi Sewa (202 → 401) &amp; Penyusutan Aset (504 → 104)
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Satu klik akan memindai seluruh penghuni dengan sisa sewa dibayar di muka dan mencatat penyusutan secara atomik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded border border-hairline-strong bg-alabaster px-3 py-1.5">
            <span className="font-mono text-[11px] text-ink-muted">Penyusutan/Bln:</span>
            <input
              type="number"
              min={0}
              step={100000}
              value={depreciationInput}
              onChange={(e) => setDepreciationInput(Number(e.target.value))}
              className="w-28 bg-transparent text-right font-mono text-xs font-semibold text-ink tabular-nums focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={activeAction === 'closing'}
            onClick={() => handleMonthlyClosing(depreciationInput)}
            className="inline-flex items-center gap-2 rounded bg-emerald-forest px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-hover disabled:opacity-60"
          >
            {activeAction === 'closing' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Lock className="h-4 w-4" />
            )}
            Proses Tutup Buku &amp; Amortisasi Bulanan
          </button>
        </div>
      </section>

      {/* Report Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded border border-hairline bg-white p-1">
          {REPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`rounded px-3 py-1.5 font-mono text-xs font-semibold transition ${
                activeSubTab === tab.id
                  ? 'bg-ink text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded border px-3 py-1 font-mono text-xs font-semibold tabular-nums ${
            balanceSheet.isBalanced
              ? 'border-emerald-border bg-emerald-soft text-emerald-forest'
              : 'border-terracotta-border bg-terracotta-soft text-terracotta'
          }`}
        >
          {balanceSheet.isBalanced ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <AlertTriangle className="h-3.5 w-3.5" />
          )}
          {balanceSheet.statusLabel} • Selisih {formatRp(balanceSheet.difference)}
        </span>
      </div>

      {/* TAB 1: BALANCE SHEET (NERACA 2 KOLOM SALING MENGUNCI) */}
      {activeSubTab === 'balance' && (
        <section className="grid gap-5 lg:grid-cols-2">
          {/* Kolom Kiri: ASET */}
          <div className="flex flex-col justify-between rounded-md border border-hairline bg-white p-6">
            <div>
              <h3 className="border-b border-hairline pb-3 font-display text-base font-bold text-ink">
                ASET (AKTIVA)
              </h3>
              <div className="mt-3 divide-y divide-hairline text-xs">
                {balanceSheet.assets.map((acc) => (
                  <div key={acc.code} className="flex items-center justify-between py-2.5">
                    <div>
                      <span className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono font-bold text-ink">
                        {acc.code}
                      </span>
                      <span className={acc.isContra ? 'italic text-ink-secondary' : 'font-medium text-ink'}>
                        {acc.name} {acc.isContra ? '(Kontra Aset)' : ''}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        acc.isContra ? 'text-terracotta' : 'text-ink'
                      }`}
                    >
                      {acc.isContra ? `(${formatRp(acc.balance)})` : formatRp(acc.balance)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t-2 border-ink pt-3 font-mono text-sm font-bold text-ink tabular-nums">
              <span>TOTAL ASET</span>
              <span>{formatRp(balanceSheet.totalAssets)}</span>
            </div>
          </div>

          {/* Kolom Kanan: LIABILITAS & EKUITAS */}
          <div className="flex flex-col justify-between rounded-md border border-hairline bg-white p-6">
            <div className="space-y-5">
              <div>
                <h3 className="border-b border-hairline pb-3 font-display text-base font-bold text-ink">
                  LIABILITAS (KEWAJIBAN)
                </h3>
                <div className="mt-2 divide-y divide-hairline text-xs">
                  {balanceSheet.liabilities.map((acc) => (
                    <div key={acc.code} className="flex items-center justify-between py-2.5">
                      <div>
                        <span className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono font-bold text-ink">
                          {acc.code}
                        </span>
                        <span className="font-medium text-ink">{acc.name}</span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-ink">
                        {formatRp(acc.balance)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between py-2 font-mono text-xs font-bold text-ink-secondary tabular-nums">
                    <span>Subtotal Liabilitas</span>
                    <span>{formatRp(balanceSheet.totalLiabilities)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="border-b border-hairline pb-2 font-display text-base font-bold text-ink">
                  EKUITAS PEMILIK
                </h3>
                <div className="mt-2 divide-y divide-hairline text-xs tabular-nums">
                  <div className="flex justify-between py-2">
                    <span>301 Modal Pemilik</span>
                    <span className="font-mono font-semibold">
                      {formatRp(balanceSheet.equity.ownerCapital)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span>Laba Bersih Periode Berjalan</span>
                    <span
                      className={`font-mono font-semibold ${
                        balanceSheet.equity.currentPeriodNetIncome >= 0
                          ? 'text-emerald-forest'
                          : 'text-terracotta'
                      }`}
                    >
                      {formatRp(balanceSheet.equity.currentPeriodNetIncome, true)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span>302 Prive (Kontra Ekuitas)</span>
                    <span className="font-mono text-terracotta">
                      ({formatRp(balanceSheet.equity.drawings)})
                    </span>
                  </div>
                  <div className="flex justify-between py-2 font-mono font-bold text-ink-secondary">
                    <span>Subtotal Ekuitas Akhir</span>
                    <span>{formatRp(balanceSheet.equity.endingEquity)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t-2 border-ink pt-3 font-mono text-sm font-bold text-emerald-forest tabular-nums">
              <span>TOTAL LIABILITAS + EKUITAS</span>
              <span>{formatRp(balanceSheet.totalLiabilitiesAndEquity)}</span>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: INCOME STATEMENT & STATEMENT OF OWNER'S EQUITY */}
      {activeSubTab === 'income' && (
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-7">
            <h3 className="border-b border-hairline pb-3 font-display text-base font-bold text-ink">
              Laporan Laba Rugi (Income Statement)
            </h3>

            <div className="mt-4 space-y-4 text-xs tabular-nums">
              <div>
                <div className="mb-2 font-mono text-[11px] font-bold uppercase text-emerald-forest">
                  PENDAPATAN
                </div>
                <div className="divide-y divide-hairline">
                  {incomeStatement.revenues.map((acc) => (
                    <div key={acc.code} className="flex justify-between py-2">
                      <span>
                        <code className="mr-1.5 font-mono font-bold">{acc.code}</code> {acc.name}
                      </span>
                      <span className="font-mono font-semibold">{formatRp(acc.balance)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between py-2 font-mono font-bold text-ink">
                    <span>Total Pendapatan</span>
                    <span>{formatRp(incomeStatement.totalRevenue)}</span>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-2 font-mono text-[11px] font-bold uppercase text-terracotta">
                  BEBAN OPERASIONAL &amp; PENYUSUTAN
                </div>
                <div className="divide-y divide-hairline">
                  {incomeStatement.expenses.map((acc) => (
                    <div key={acc.code} className="flex justify-between py-2">
                      <span>
                        <code className="mr-1.5 font-mono font-bold">{acc.code}</code> {acc.name}
                      </span>
                      <span className="font-mono">{formatRp(acc.balance)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between py-2 font-mono font-bold text-ink">
                    <span>Total Beban</span>
                    <span>({formatRp(incomeStatement.totalExpenses)})</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded border border-emerald-border bg-emerald-soft px-4 py-3 font-mono text-sm font-bold">
                <span>LABA BERSIH (NET INCOME)</span>
                <span
                  className={
                    incomeStatement.netIncome >= 0 ? 'text-emerald-forest' : 'text-terracotta'
                  }
                >
                  {formatRp(incomeStatement.netIncome, true)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-5">
            <h3 className="border-b border-hairline pb-3 font-display text-base font-bold text-ink">
              Laporan Perubahan Ekuitas
            </h3>
            <div className="mt-4 divide-y divide-hairline text-xs tabular-nums">
              <div className="flex justify-between py-3">
                <span>Modal Awal Pemilik (301)</span>
                <span className="font-mono font-semibold">
                  {formatRp(equityStatement.openingCapital)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span>Ditambah: Laba Bersih Berjalan</span>
                <span className="font-mono font-semibold text-emerald-forest">
                  {formatRp(equityStatement.netIncome, true)}
                </span>
              </div>
              <div className="flex justify-between py-3">
                <span>Dikurangi: Prive Pemilik (302)</span>
                <span className="font-mono text-terracotta">
                  ({formatRp(equityStatement.drawings)})
                </span>
              </div>
              <div className="flex justify-between pt-4 font-mono text-sm font-bold text-ink">
                <span>EKUITAS AKHIR</span>
                <span>{formatRp(equityStatement.endingEquity)}</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: GENERAL JOURNAL (JURNAL UMUM OTOMATIS) */}
      {activeSubTab === 'journal' && (
        <section className="rounded-md border border-hairline bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-emerald-forest" />
              <h3 className="font-display text-base font-bold text-ink">
                Jurnal Umum Otomatis ({generalJournal.length} Ayat Jurnal)
              </h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted">
              Urutan kronologis terbaru • ACID Double-Entry
            </span>
          </div>

          <div className="space-y-3">
            {generalJournal.map((j) => (
              <div key={j.id} className="overflow-hidden rounded border border-hairline">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-alabaster px-3.5 py-2 font-mono text-[11px]">
                  <div>
                    <span className="mr-2 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {j.referenceType}
                    </span>
                    <span className="font-semibold text-ink">
                      #JRN-{String(j.id).padStart(4, '0')} • {j.description}
                    </span>
                  </div>
                  <span className="text-ink-muted">{formatDateId(j.date)}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs tabular-nums">
                    <tbody>
                      {j.lines.map((line) => (
                        <tr key={line.id} className="border-t border-hairline/70">
                          <td
                            className={`px-3.5 py-2 ${
                              line.credit > 0 ? 'pl-9 text-ink-secondary' : 'font-medium text-ink'
                            }`}
                          >
                            <span className="mr-2 font-mono font-bold text-ink">
                              {line.accountCode}
                            </span>
                            {line.accountName}
                          </td>
                          <td className="w-36 px-3.5 py-2 text-right font-mono">
                            {line.debit > 0 ? formatNumber(line.debit) : '—'}
                          </td>
                          <td className="w-36 px-3.5 py-2 text-right font-mono">
                            {line.credit > 0 ? formatNumber(line.credit) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
