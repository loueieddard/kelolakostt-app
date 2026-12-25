import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Loader2,
  Download,
  Printer,
  ArrowRightLeft,
  TrendingUp,
  Banknote,
  Scale,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from '../components/IconBadge';
import MonthlyClosingConfirmModal from '../components/MonthlyClosingConfirmModal';
import { downloadFinancialReportXlsx } from '../utils/financialReports';
import { formatDateYmd, getTodayYmd } from '../engine/kostEngine';
import { formatRp, formatNumber, formatDateId } from '../utils/formatters';

function formatMonthYearId(ymd) {
  const [y, m] = String(ymd || getTodayYmd()).split('-').map(Number);
  if (!y || !m) return String(ymd || '');
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1)
  );
}

const REPORT_TABS = [
  { id: 'journal', label: 'Jurnal & Buku Besar', icon: BookOpen },
  { id: 'income', label: 'Laba Rugi', icon: TrendingUp },
  { id: 'bridge', label: 'Jembatan Akrual vs Kas', icon: ArrowRightLeft, highlight: true },
  { id: 'cashflow', label: 'Arus Kas', icon: Banknote },
  { id: 'balance', label: 'Neraca', icon: Scale },
];

export default function AccountingPage() {
  const {
    reports,
    rooms,
    tenants,
    kostProfile,
    activeAction,
    handleMonthlyClosing,
    generateFinancialStatements,
    showToast,
  } = useKost();

  const [activeSubTab, setActiveSubTab] = useState('bridge');
  const [periodFilter, setPeriodFilter] = useState('ALL');
  const [depreciationInput, setDepreciationInput] = useState(1000000);
  const [isDepreciationEmpty, setIsDepreciationEmpty] = useState(false);
  const [isClosingConfirmOpen, setIsClosingConfirmOpen] = useState(false);
  const [isExportingXlsx, setIsExportingXlsx] = useState(false);

  const statementBundle = useMemo(
    () => generateFinancialStatements(periodFilter),
    [generateFinancialStatements, periodFilter]
  );

  const closingStatus = useMemo(() => {
    const todayYmd = getTodayYmd();
    const currentYm = todayYmd.slice(0, 7);
    const currentPeriodLabel = formatMonthYearId(todayYmd);

    const journals = Array.isArray(reports?.generalJournal) ? reports.generalJournal : [];
    const closingJournals = journals
      .filter((j) => j.referenceType === 'CLOSING')
      .sort((a, b) => {
        const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
        return dateDiff !== 0 ? dateDiff : (Number(b.id) || 0) - (Number(a.id) || 0);
      });

    const latestClosing = closingJournals[0] || null;
    const latestClosingYmd = latestClosing ? formatDateYmd(latestClosing.date) : null;
    const latestClosingYm = latestClosingYmd ? latestClosingYmd.slice(0, 7) : null;
    const hasClosedCurrentMonth = closingJournals.some(
      (j) => formatDateYmd(j.date).slice(0, 7) === currentYm
    );

    return {
      currentPeriodLabel,
      latestClosing,
      latestClosingDateLabel: latestClosing ? formatDateId(latestClosing.date) : null,
      latestClosingMonthLabel: latestClosingYmd ? formatMonthYearId(latestClosingYmd) : null,
      latestClosingYm,
      hasClosedCurrentMonth,
    };
  }, [reports?.generalJournal]);

  const closingPreview = useMemo(() => {
    const activeTenants = Array.isArray(tenants) ? tenants : [];
    const roomList = Array.isArray(rooms) ? rooms : [];
    const availableDeferred = Math.max(
      0,
      Math.round(Number(reports?.accountBalances?.['202']?.balance || 0))
    );

    const prepaidTenants = activeTenants.filter(
      (t) => t.status === 'ACTIVE' && Number(t.prepaidMonthsRemaining) > 0
    );

    let estimatedAmortization = 0;
    const amortizableRoomNumbers = [];

    for (const tenant of prepaidTenants) {
      const room = roomList.find((r) => r.id === tenant.roomId);
      const rate = Math.round(Number(tenant.contractMonthlyRate || room?.monthlyRate || 0));
      if (rate > 0 && estimatedAmortization + rate <= availableDeferred) {
        estimatedAmortization += rate;
        if (room?.roomNumber) {
          amortizableRoomNumbers.push(room.roomNumber);
        }
      }
    }

    return {
      amortizableTenantCount: amortizableRoomNumbers.length,
      amortizableRoomNumbers,
      estimatedAmortization,
    };
  }, [tenants, rooms, reports?.accountBalances]);

  const handleDepreciationChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
    if (digits === '') {
      setIsDepreciationEmpty(true);
      setDepreciationInput(0);
      return;
    }
    setIsDepreciationEmpty(false);
    setDepreciationInput(Number(digits));
  };

  const handleConfirmMonthlyClosing = () => {
    const res = handleMonthlyClosing(depreciationInput);
    if (res?.ok) {
      setIsClosingConfirmOpen(false);
    }
  };

  if (!reports || !statementBundle) {
    return (
      <div className="rounded-md border border-hairline bg-white p-8 text-center text-sm text-ink-secondary">
        Memuat laporan keuangan dari mesin akuntansi...
      </div>
    );
  }

  const { generalJournal, trialBalance, equityStatement, balanceSheet } = reports;
  const { incomeStatement, accrualToCashBridge, cashFlowStatement, reconciliation } =
    statementBundle;

  const handleExportXlsx = async () => {
    if (isExportingXlsx) return;
    setIsExportingXlsx(true);
    try {
      const filename = await downloadFinancialReportXlsx(
        statementBundle,
        balanceSheet,
        kostProfile
      );
      showToast('success', `Laporan Excel (.xlsx) berhasil diunduh: ${filename}`);
    } catch {
      showToast('error', 'Gagal mengekspor laporan Excel (.xlsx). Silakan coba lagi.');
    } finally {
      setIsExportingXlsx(false);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* ====================================================================
          SCREEN INTERACTIVE WORKSPACE (Hidden when Printing PDF)
         ==================================================================== */}
      <div className="space-y-6 print:hidden">
        {/* Top Action Bar: Monthly Closing & Amortization */}
        <section className="flex flex-col justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3.5 text-left">
            <IconBadge icon={Lock} tone="finance" size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="ramp-caption text-[#6d6c6b]">
                  PROSES AKRUAL &amp; TUTUP BUKU BULANAN
                </span>
                <span
                  className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11px] tabular-nums ${
                    closingStatus.hasClosedCurrentMonth
                      ? 'border-[#0c0a08] bg-[#f4f2f0] text-[#0c0a08]'
                      : 'border-[#e5e7eb] bg-[#f4f2f0] text-[#6d6c6b]'
                  }`}
                >
                  {closingStatus.latestClosing
                    ? closingStatus.hasClosedCurrentMonth
                      ? `Terakhir ditutup: ${closingStatus.latestClosingDateLabel} (${closingStatus.currentPeriodLabel} sudah ditutup)`
                      : `Terakhir ditutup: ${closingStatus.latestClosingDateLabel} (${closingStatus.latestClosingMonthLabel})`
                    : 'Terakhir ditutup: belum pernah'}
                </span>
              </div>
              <h2 className="mt-1 text-[20px] leading-[1.3] text-[#0c0a08]">
                Tutup Buku Bulanan (Amortisasi &amp; Penyusutan)
              </h2>
              <p className="mt-1 text-[13px] leading-[1.5] text-[#6d6c6b]">
                Mencatat otomatis porsi sewa dibayar di muka menjadi pendapatan (202 → 401) dan beban
                penyusutan aset bulan ini (504 → 104).
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0">
            <div className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3 focus-within:border-[#0c0a08] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0c0a08]">
              <label
                htmlFor="monthlyDepreciationInput"
                className="shrink-0 text-[12px] text-[#6d6c6b]"
              >
                Penyusutan/Bln:
              </label>
              <span className="text-[13px] text-[#6d6c6b]" aria-hidden="true">
                Rp
              </span>
              <input
                id="monthlyDepreciationInput"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                value={isDepreciationEmpty ? '' : formatNumber(depreciationInput)}
                onChange={handleDepreciationChange}
                onBlur={() => setIsDepreciationEmpty(false)}
                className="w-28 bg-transparent text-right text-[13px] text-[#0c0a08] tabular-nums focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={activeAction === 'closing'}
              onClick={() => setIsClosingConfirmOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] active:bg-[#c8d616] disabled:opacity-60 sm:w-auto"
            >
              {activeAction === 'closing' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Lock strokeWidth={1.75} className="h-4 w-4 text-[#0c0a08]" aria-hidden="true" />
              )}
              <span>Proses Tutup Buku &amp; Amortisasi Bulanan</span>
            </button>
          </div>
        </section>

        {/* Report Control Bar: Period Filter, Reconciliation Badge, & Export Buttons */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-4">
          <div className="flex flex-wrap items-center gap-3">
            {/* Period Filter Selector */}
            <div className="inline-flex items-center gap-2 rounded-[10px] border border-[#e5e7eb] bg-[#f4f2f0] px-2.5 py-1.5">
              <Calendar strokeWidth={1.75} className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
              <span className="text-[12px] text-[#6d6c6b]">Periode:</span>
              <div className="inline-flex gap-1 rounded-[6px] bg-[#ffffff] p-0.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => setPeriodFilter('ALL')}
                  className={`min-h-[36px] rounded-[6px] px-2.5 transition-colors ${
                    periodFilter === 'ALL'
                      ? 'bg-[#e4f222] text-[#0c0a08]'
                      : 'text-[#6d6c6b] hover:text-[#0c0a08]'
                  }`}
                >
                  Semua Periode
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilter('CURRENT_MONTH')}
                  className={`min-h-[36px] rounded-[6px] px-2.5 transition-colors ${
                    periodFilter === 'CURRENT_MONTH'
                      ? 'bg-[#e4f222] text-[#0c0a08]'
                      : 'text-[#6d6c6b] hover:text-[#0c0a08]'
                  }`}
                >
                  Bulan Berjalan
                </button>
              </div>
            </div>

            {/* Auto-Reconciliation Verification Badge */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[12px] tabular-nums ${
                reconciliation.isFullyReconciled
                  ? 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]'
                  : 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
              }`}
            >
              {reconciliation.isFullyReconciled ? (
                <CheckCircle2 strokeWidth={1.75} className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
              ) : (
                <AlertTriangle strokeWidth={1.75} className="h-3.5 w-3.5 text-[#e4f222]" aria-hidden="true" />
              )}
              {reconciliation.badgeLabel}
            </span>
          </div>

          {/* Export Buttons: Excel (.xlsx) & Print / Save PDF */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportXlsx}
              disabled={isExportingXlsx}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#0c0a08] bg-transparent px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0] disabled:opacity-55"
            >
              {isExportingXlsx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0c0a08]" aria-hidden="true" />
              ) : (
                <Download strokeWidth={1.75} className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
              )}
              <span>{isExportingXlsx ? 'Menyiapkan .xlsx...' : 'Ekspor Excel (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#1a1919] px-3.5 text-[13px] text-[#ffffff] transition-colors hover:bg-[#0c0a08]"
            >
              <Printer strokeWidth={1.75} className="h-3.5 w-3.5 text-[#e4f222]" aria-hidden="true" />
              Cetak / Simpan PDF
            </button>
          </div>
        </section>

        {/* Sub-Tab Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1 rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-1.5">
            {REPORT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSubTab(tab.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] px-3.5 text-[13px] transition-colors ${
                    isActive
                      ? 'bg-[#e4f222] text-[#0c0a08]'
                      : 'text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] text-ink-muted">
            Menampilkan: <strong className="text-ink">{statementBundle.periodLabel}</strong> (
            {statementBundle.periodJournalCount} transaksi)
          </span>
        </div>

        {/* ==================================================================
            SUB-TAB 1: JURNAL & BUKU BESAR (14 CoA Trial Balance + General Journal)
           ================================================================== */}
        {activeSubTab === 'journal' && (
          <div className="space-y-5">
            {/* Ringkasan Buku Besar 14 Akun CoA */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                    BUKU BESAR &amp; NERACA SALDO (14 AKUN STANDAR CoA)
                  </span>
                  <h3 className="mt-0.5 font-display text-base font-bold text-ink">
                    Ringkasan Saldo Berjalan per Akun
                  </h3>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-forest">
                  {balanceSheet.statusLabel} • Selisih {formatRp(balanceSheet.difference)}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-y border-hairline bg-alabaster font-mono text-[10.5px] uppercase text-ink-muted">
                      <th className="px-3 py-2">Kode</th>
                      <th className="px-3 py-2">Nama Akun</th>
                      <th className="px-3 py-2">Tipe</th>
                      <th className="px-3 py-2 text-right">Total Debit (Rp)</th>
                      <th className="px-3 py-2 text-right">Total Kredit (Rp)</th>
                      <th className="px-3 py-2 text-right">Saldo Normal (Rp)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {trialBalance.map((acc) => (
                      <tr key={acc.code} className="hover:bg-alabaster/60">
                        <td className="px-3 py-2 font-mono font-bold text-ink">{acc.code}</td>
                        <td className="px-3 py-2 font-medium text-ink">{acc.name}</td>
                        <td className="px-3 py-2 font-mono text-[10.5px] text-ink-muted">
                          {acc.type} ({acc.normalBalance})
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-ink-secondary">
                          {acc.totalDebit > 0 ? formatNumber(acc.totalDebit) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-ink-secondary">
                          {acc.totalCredit > 0 ? formatNumber(acc.totalCredit) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-ink">
                          {formatRp(acc.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Jurnal Umum Kronologis */}
            <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-emerald-forest" />
                  <h3 className="font-display text-base font-bold text-ink">
                    Jurnal Umum Otomatis ({generalJournal.length} Ayat Jurnal)
                  </h3>
                </div>
                <span className="font-mono text-[11px] text-ink-muted">
                  Urutan kronologis terbaru • Double-Entry
                </span>
              </div>

              <div className="space-y-3">
                {generalJournal.length === 0 ? (
                  <div className="rounded-xl border border-slate-200/70 bg-[#F8FAFC] p-8 text-center text-xs text-[#475569]">
                    Belum ada ayat jurnal tercatat. Seluruh saldo 14 akun CoA berada di Rp 0 dengan
                    Neraca seimbang.
                  </div>
                ) : (
                  generalJournal.map((j) => (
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
                ))
                )}
              </div>
            </section>
          </div>
        )}

        {/* ==================================================================
            SUB-TAB 2: LAPORAN LABA RUGI (INCOME STATEMENT — BASIS AKRUAL)
           ================================================================== */}
        {activeSubTab === 'income' && (
          <section className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                <div>
                  <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                    INCOME STATEMENT • BASIS AKRUAL
                  </span>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                    Laporan Laba Rugi — {incomeStatement.periodLabel}
                  </h3>
                </div>
                <span className="rounded border border-hairline bg-alabaster px-2.5 py-1 font-mono text-[11px] font-semibold text-ink tabular-nums">
                  Net Margin: {incomeStatement.operatingMarginPercent}%
                </span>
              </div>

              <div className="mt-5 space-y-5 text-xs tabular-nums">
                {/* Pendapatan Akrual */}
                <div>
                  <div className="mb-2 font-mono text-[11px] font-bold uppercase text-emerald-forest">
                    PENDAPATAN AKRUAL (DIAKUI)
                  </div>
                  <div className="divide-y divide-hairline">
                    {incomeStatement.revenues.map((rev) => (
                      <div key={rev.code} className="flex justify-between py-2.5">
                        <span>
                          <code className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono font-bold text-ink">
                            {rev.code}
                          </code>
                          {rev.name}
                        </span>
                        <span className="font-mono font-semibold text-ink">
                          {formatRp(rev.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2.5 font-mono font-bold text-ink">
                      <span>Total Pendapatan Akrual</span>
                      <span>{formatRp(incomeStatement.totalRevenue)}</span>
                    </div>
                  </div>
                </div>

                {/* Beban Operasional Tunai (501-503) */}
                <div>
                  <div className="mb-2 font-mono text-[11px] font-bold uppercase text-terracotta">
                    BEBAN OPERASIONAL TUNAI (AKUN 501–503)
                  </div>
                  <div className="divide-y divide-hairline">
                    {incomeStatement.cashOperatingExpenses.map((exp) => (
                      <div key={exp.code} className="flex justify-between py-2.5">
                        <span>
                          <code className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono font-bold text-ink">
                            {exp.code}
                          </code>
                          {exp.name}
                        </span>
                        <span className="font-mono text-ink-secondary">
                          ({formatRp(exp.amount)})
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2.5 font-mono font-bold text-ink-secondary">
                      <span>Subtotal Beban Operasional Tunai</span>
                      <span>({formatRp(incomeStatement.totalCashOperatingExpenses)})</span>
                    </div>
                  </div>
                </div>

                {/* Beban Non-Kas (504) */}
                <div>
                  <div className="mb-2 font-mono text-[11px] font-bold uppercase text-ink-muted">
                    BEBAN NON-KAS (PENYUSUTAN ASET TETAP — AKUN 504)
                  </div>
                  <div className="divide-y divide-hairline">
                    <div className="flex justify-between py-2.5">
                      <span>
                        <code className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono font-bold text-ink">
                          504
                        </code>
                        Beban Penyusutan Aset Kos (Non-Kas)
                      </span>
                      <span className="font-mono text-ink-secondary">
                        ({formatRp(incomeStatement.depreciationExpense)})
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5 font-mono font-bold text-ink">
                      <span>Total Beban Akrual</span>
                      <span>({formatRp(incomeStatement.totalExpenses)})</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Line */}
                <div
                  className={`flex items-center justify-between rounded border px-4 py-3.5 font-mono text-sm font-bold ${
                    incomeStatement.netIncome >= 0
                      ? 'border-emerald-border bg-emerald-soft text-emerald-forest'
                      : 'border-terracotta-border bg-terracotta-soft text-terracotta'
                  }`}
                >
                  <span>LABA (RUGI) BERSIH AKRUAL</span>
                  <span>{formatRp(incomeStatement.netIncome, true)}</span>
                </div>
              </div>
            </div>

            {/* Sidebar: Perubahan Ekuitas & Akses Cepat ke Jembatan */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-4">
              <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
                <h3 className="border-b border-hairline pb-3 font-display text-base font-bold text-ink">
                  Laporan Perubahan Ekuitas (Kumulatif)
                </h3>
                <div className="mt-3 divide-y divide-hairline text-xs tabular-nums">
                  <div className="flex justify-between py-2.5">
                    <span>Modal Awal Pemilik (301)</span>
                    <span className="font-mono font-semibold">
                      {formatRp(equityStatement.openingCapital)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span>Laba Bersih Kumulatif</span>
                    <span className="font-mono font-semibold text-emerald-forest">
                      {formatRp(equityStatement.netIncome, true)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span>Prive Pemilik (302)</span>
                    <span className="font-mono text-terracotta">
                      ({formatRp(equityStatement.drawings)})
                    </span>
                  </div>
                  <div className="flex justify-between pt-3 font-mono text-sm font-bold text-ink">
                    <span>EKUITAS AKHIR</span>
                    <span>{formatRp(equityStatement.endingEquity)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-emerald-border bg-emerald-soft p-5 text-xs">
                <span className="font-mono text-[10.5px] font-bold uppercase text-emerald-forest">
                  MENGAPA LABA BEDA DENGAN KAS?
                </span>
                <p className="mt-1.5 leading-relaxed text-ink-secondary">
                  Laba Bersih Akrual periode ini sebesar{' '}
                  <strong className="font-mono text-ink">
                    {formatRp(incomeStatement.netIncome, true)}
                  </strong>
                  , sedangkan Arus Kas Operasi bersih sebesar{' '}
                  <strong className="font-mono text-emerald-forest">
                    {formatRp(accrualToCashBridge.netOperatingCashFlow, true)}
                  </strong>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('bridge')}
                  className="mt-3 inline-flex items-center gap-1 font-mono text-xs font-bold text-emerald-forest hover:underline"
                >
                  Lihat Jembatan Akrual vs Kas →
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            SUB-TAB 3: JEMBATAN AKRUAL VS KAS (FLAGSHIP INSIGHT TAB)
           ================================================================== */}
        {activeSubTab === 'bridge' && (
          <section className="space-y-5">
            {/* Hero Insight Banner */}
            <div className="rounded-md border border-emerald-border bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-4">
                <div className="max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-forest">
                    <Sparkles className="h-3.5 w-3.5" />
                    INSIGHT UTAMA PEMILIK KOS • ACCRUAL-TO-CASH BRIDGE
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold text-ink">
                    Jembatan Rekonsiliasi: Mengapa Laba Akrual Berbeda dengan Uang Kas?
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    Dalam bisnis kos, uang tunai di rekening sering terlihat lebih besar (karena sewa tahunan di muka &amp; deposit titipan) atau lebih kecil (karena penghuni menunggak) dibanding laba usaha sebenarnya. Tabel jembatan ini membuktikan selisih keduanya secara matematis hingga <strong className="font-mono text-ink">Rp 0</strong>.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                  <div className="rounded border border-hairline bg-alabaster px-4 py-3">
                    <span className="block text-[10px] uppercase text-ink-muted">Laba Bersih Akrual</span>
                    <strong className="mt-1 block text-base font-bold text-ink">
                      {formatRp(accrualToCashBridge.startingAccrualNetIncome, true)}
                    </strong>
                  </div>
                  <div className="rounded border border-emerald-border bg-emerald-soft px-4 py-3">
                    <span className="block text-[10px] uppercase text-emerald-forest">
                      Arus Kas Operasi Bersih
                    </span>
                    <strong className="mt-1 block text-base font-bold text-emerald-forest">
                      {formatRp(accrualToCashBridge.netOperatingCashFlow, true)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Bridge Waterfall Table */}
              <div className="mt-5 space-y-2.5">
                {/* Starting Point */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-hairline-strong bg-alabaster px-4 py-3 font-mono text-xs tabular-nums">
                  <div>
                    <span className="mr-2 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">
                      START
                    </span>
                    <strong className="font-sans text-sm text-ink">
                      Laba (Rugi) Bersih Akrual — {statementBundle.periodLabel}
                    </strong>
                  </div>
                  <strong className="text-sm font-bold text-ink">
                    {formatRp(accrualToCashBridge.startingAccrualNetIncome, true)}
                  </strong>
                </div>

                {/* 4 Adjustment Rows with Owner-Friendly Explanations */}
                {accrualToCashBridge.adjustments.map((adj) => {
                  const isPositive = adj.amount > 0;
                  const isNegative = adj.amount < 0;
                  return (
                    <div
                      key={adj.id}
                      className="grid gap-3 rounded border border-hairline bg-white px-4 py-3.5 sm:grid-cols-[1fr_auto] sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-sm font-mono text-xs font-bold ${
                              isPositive
                                ? 'bg-emerald-soft text-emerald-forest'
                                : isNegative
                                ? 'bg-terracotta-soft text-terracotta'
                                : 'bg-alabaster text-ink-muted'
                            }`}
                          >
                            {isPositive ? '+' : isNegative ? '−' : '·'}
                          </span>
                          <span className="rounded border border-hairline bg-alabaster px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink">
                            Akun {adj.accountCode}
                          </span>
                          <strong className="text-xs font-bold text-ink sm:text-sm">
                            {adj.label}
                          </strong>
                        </div>
                        <p className="mt-1.5 pl-7 text-xs leading-relaxed text-ink-secondary">
                          {adj.ownerExplanation}
                        </p>
                      </div>

                      <div className="pl-7 text-left font-mono text-sm font-bold tabular-nums sm:pl-0 sm:text-right">
                        <span
                          className={
                            isPositive
                              ? 'text-emerald-forest'
                              : isNegative
                              ? 'text-terracotta'
                              : 'text-ink-muted'
                          }
                        >
                          {adj.amount === 0 ? 'Rp 0' : formatRp(adj.amount, true)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Ending Reconciled Operating Cash Flow */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded border-2 border-emerald-forest bg-emerald-soft px-4 py-4 font-mono tabular-nums">
                  <div>
                    <span className="block text-[10.5px] font-bold uppercase tracking-wider text-emerald-forest">
                      HASIL AKHIR JEMBATAN (METODE TIDAK LANGSUNG)
                    </span>
                    <strong className="font-sans text-sm font-extrabold text-ink sm:text-base">
                      Arus Kas Bersih dari Aktivitas Operasi
                    </strong>
                  </div>
                  <div className="text-right">
                    <strong className="block text-lg font-bold text-emerald-forest">
                      {formatRp(accrualToCashBridge.netOperatingCashFlow, true)}
                    </strong>
                    <span className="block text-[11px] font-semibold text-emerald-forest">
                      Cocok dengan mutasi Kas Operasi Akun 101 (Selisih{' '}
                      {formatRp(accrualToCashBridge.bridgeDifference)})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            SUB-TAB 4: LAPORAN ARUS KAS (DIRECT CASH FLOW STATEMENT)
           ================================================================== */}
        {activeSubTab === 'cashflow' && (
          <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                  CASH FLOW STATEMENT • METODE LANGSUNG
                </span>
                <h3 className="mt-0.5 font-display text-lg font-bold text-ink">
                  Laporan Arus Kas — {cashFlowStatement.periodLabel}
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded border border-emerald-border bg-emerald-soft px-3 py-1 font-mono text-xs font-semibold text-emerald-forest tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Cocok 100% Saldo Akun 101: {formatRp(cashFlowStatement.ledgerAccount101Balance)}
              </span>
            </div>

            <div className="mt-5 grid gap-6 lg:grid-cols-12">
              {/* Arus Kas Masuk & Keluar Operasi */}
              <div className="space-y-5 text-xs tabular-nums lg:col-span-8">
                {/* Inflows */}
                <div>
                  <div className="mb-2 font-mono text-[11px] font-bold uppercase text-emerald-forest">
                    ARUS KAS MASUK (AKTIVITAS OPERASI)
                  </div>
                  <div className="divide-y divide-hairline">
                    {cashFlowStatement.operatingInflows.map((item) => (
                      <div key={item.label} className="flex justify-between py-2.5">
                        <span>
                          <code className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink">
                            {item.code}
                          </code>
                          {item.label}
                        </span>
                        <span className="font-mono font-semibold text-emerald-forest">
                          {formatRp(item.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2.5 font-mono font-bold text-ink">
                      <span>Total Arus Kas Masuk Operasi</span>
                      <span>{formatRp(cashFlowStatement.totalOperatingInflow)}</span>
                    </div>
                  </div>
                </div>

                {/* Outflows */}
                <div>
                  <div className="mb-2 font-mono text-[11px] font-bold uppercase text-terracotta">
                    ARUS KAS KELUAR (AKTIVITAS OPERASI)
                  </div>
                  <div className="divide-y divide-hairline">
                    {cashFlowStatement.operatingOutflows.map((item) => (
                      <div key={item.label} className="flex justify-between py-2.5">
                        <span>
                          <code className="mr-2 rounded bg-alabaster px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-ink">
                            {item.code}
                          </code>
                          {item.label}
                        </span>
                        <span className="font-mono text-terracotta">
                          ({formatRp(item.amount)})
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between py-2.5 font-mono font-bold text-ink">
                      <span>Total Arus Kas Keluar Operasi</span>
                      <span>({formatRp(cashFlowStatement.totalOperatingOutflow)})</span>
                    </div>
                  </div>
                </div>

                {/* Investing & Financing if any */}
                {(cashFlowStatement.investing.net !== 0 ||
                  cashFlowStatement.financing.net !== 0) && (
                  <div className="border-t border-hairline pt-3">
                    <div className="mb-2 font-mono text-[11px] font-bold uppercase text-ink-muted">
                      AKTIVITAS INVESTASI &amp; PENDANAAN
                    </div>
                    <div className="divide-y divide-hairline">
                      <div className="flex justify-between py-2">
                        <span>Aktivitas Investasi (Aset Tetap 103)</span>
                        <span className="font-mono font-semibold">
                          {formatRp(cashFlowStatement.investing.net, true)}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span>Aktivitas Pendanaan (Modal 301 / Prive 302)</span>
                        <span className="font-mono font-semibold">
                          {formatRp(cashFlowStatement.financing.net, true)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Cash Balance Roll-Forward Card */}
              <div className="flex flex-col justify-between rounded-md border border-hairline-strong bg-alabaster p-5 font-mono text-xs tabular-nums lg:col-span-4">
                <div className="space-y-3">
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">
                    REKONSILIASI SALDO KAS (AKUN 101)
                  </span>

                  <div className="flex justify-between border-b border-hairline pb-2">
                    <span className="text-ink-secondary">Saldo Kas Awal Periode</span>
                    <strong className="text-ink">
                      {formatRp(cashFlowStatement.openingCashBalance)}
                    </strong>
                  </div>

                  <div className="flex justify-between border-b border-hairline pb-2">
                    <span className="text-ink-secondary">Arus Kas Bersih Operasi</span>
                    <strong
                      className={
                        cashFlowStatement.netOperatingCashFlow >= 0
                          ? 'text-emerald-forest'
                          : 'text-terracotta'
                      }
                    >
                      {formatRp(cashFlowStatement.netOperatingCashFlow, true)}
                    </strong>
                  </div>

                  <div className="flex justify-between border-b border-hairline pb-2">
                    <span className="text-ink-secondary">Mutasi Kas Bersih Periode</span>
                    <strong className="text-ink">
                      {formatRp(cashFlowStatement.netCashChange, true)}
                    </strong>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  <div className="rounded border border-emerald-border bg-emerald-soft p-3.5 text-emerald-forest">
                    <span className="block text-[10px] font-bold uppercase">
                      SALDO KAS AKHIR PERIODE
                    </span>
                    <strong className="mt-1 block text-lg font-bold">
                      {formatRp(cashFlowStatement.endingCashBalance)}
                    </strong>
                  </div>

                  <div className="flex justify-between text-[11px] text-ink-secondary">
                    <span>Buku Besar Akun 101:</span>
                    <strong>{formatRp(cashFlowStatement.ledgerAccount101Balance)}</strong>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold text-emerald-forest">
                    <span>Selisih Kas:</span>
                    <span>{formatRp(cashFlowStatement.cashLedgerDifference)}</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================================================================
            SUB-TAB 5: NERACA (BALANCE SHEET 2 KOLOM SALING MENGUNCI)
           ================================================================== */}
        {activeSubTab === 'balance' && (
          <section className="grid gap-5 lg:grid-cols-2">
            {/* Kolom Kiri: ASET */}
            <div className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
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
            <div className="flex flex-col justify-between rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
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
      </div>

      {/* ====================================================================
          OFFICIAL PRINT / SAVE-AS-PDF REPORT SHEET (Vector Quality, hidden on screen)
         ==================================================================== */}
      <article className="hidden print:block text-ink">
        {/* Kop Laporan Resmi Properti Kos Pemilik — Dikelola dengan KELOLAKOSTT */}
        <div className="border-b-2 border-ink pb-4">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                {kostProfile?.kostName || 'Rumah Kos Sejahtera'}
              </h1>
              <p className="text-xs font-medium text-ink-secondary">
                {kostProfile?.kostAddress || 'Jl. Merdeka No. 10'} • Telp/WA:{' '}
                {kostProfile?.kostPhone || '0812-3456-7890'} • Pemilik:{' '}
                {kostProfile?.ownerName || 'Pemilik Kos'}
              </p>
              <p className="mt-1 font-mono text-[10px] text-ink-muted">
                Laporan Keuangan Resmi — Basis Akuntansi Akrual (14 Chart of Accounts) •{' '}
                <strong className="text-emerald-forest">Dikelola dengan KELOLAKOSTT</strong>
              </p>
            </div>
            <div className="text-right font-mono text-[10.5px]">
              <div>
                <strong>Periode:</strong> {statementBundle.periodLabel}
              </div>
              <div>
                <strong>Tanggal Cetak:</strong> {getTodayYmd()}
              </div>
              <div className="mt-1 font-bold text-emerald-forest">
                ✓ {reconciliation.badgeLabel}
              </div>
            </div>
          </div>
        </div>

        {/* 1. Laporan Laba Rugi (Print) */}
        <section className="print-avoid-break mt-5">
          <h2 className="border-b border-ink pb-1 font-display text-sm font-bold uppercase">
            1. Laporan Laba Rugi (Income Statement — Basis Akrual)
          </h2>
          <table className="mt-2 w-full border-collapse text-xs tabular-nums">
            <tbody>
              {incomeStatement.revenues.map((r) => (
                <tr key={r.code} className="border-b border-hairline">
                  <td className="py-1 font-mono w-14">{r.code}</td>
                  <td className="py-1">{r.name}</td>
                  <td className="py-1 text-right font-mono">{formatRp(r.amount)}</td>
                </tr>
              ))}
              <tr className="border-b border-ink/40 font-bold">
                <td className="py-1.5" colSpan={2}>Total Pendapatan Akrual</td>
                <td className="py-1.5 text-right font-mono">{formatRp(incomeStatement.totalRevenue)}</td>
              </tr>
              {incomeStatement.cashOperatingExpenses.map((e) => (
                <tr key={e.code} className="border-b border-hairline">
                  <td className="py-1 font-mono">{e.code}</td>
                  <td className="py-1">{e.name}</td>
                  <td className="py-1 text-right font-mono">({formatRp(e.amount)})</td>
                </tr>
              ))}
              <tr className="border-b border-hairline">
                <td className="py-1 font-mono">504</td>
                <td className="py-1">Beban Penyusutan Aset Kos (Non-Kas)</td>
                <td className="py-1 text-right font-mono">({formatRp(incomeStatement.depreciationExpense)})</td>
              </tr>
              <tr className="border-b border-ink/40 font-bold">
                <td className="py-1.5" colSpan={2}>Total Beban Akrual</td>
                <td className="py-1.5 text-right font-mono">({formatRp(incomeStatement.totalExpenses)})</td>
              </tr>
              <tr className="bg-emerald-soft font-bold">
                <td className="px-2 py-2" colSpan={2}>LABA (RUGI) BERSIH AKRUAL</td>
                <td className="px-2 py-2 text-right font-mono text-emerald-forest">
                  {formatRp(incomeStatement.netIncome, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* 2. Jembatan Laba Akrual vs Kas (Print) */}
        <section className="print-avoid-break mt-6">
          <h2 className="border-b border-ink pb-1 font-display text-sm font-bold uppercase">
            2. Jembatan Rekonsiliasi Laba Akrual vs Kas (Accrual-to-Cash Bridge)
          </h2>
          <table className="mt-2 w-full border-collapse text-xs tabular-nums">
            <tbody>
              <tr className="border-b border-ink/40 font-bold">
                <td className="py-1.5 w-20 font-mono">START</td>
                <td className="py-1.5">Laba Bersih Akrual</td>
                <td className="py-1.5 text-right font-mono">
                  {formatRp(accrualToCashBridge.startingAccrualNetIncome, true)}
                </td>
              </tr>
              {accrualToCashBridge.adjustments.map((adj) => (
                <tr key={adj.id} className="border-b border-hairline">
                  <td className="py-1.5 font-mono text-[10.5px]">{adj.accountCode}</td>
                  <td className="py-1.5">
                    <div className="font-semibold">({adj.direction}) {adj.label}</div>
                    <div className="text-[10px] text-ink-secondary">{adj.ownerExplanation}</div>
                  </td>
                  <td className="py-1.5 text-right font-mono font-semibold">
                    {adj.amount === 0 ? 'Rp 0' : formatRp(adj.amount, true)}
                  </td>
                </tr>
              ))}
              <tr className="bg-emerald-soft font-bold">
                <td className="px-2 py-2 font-mono">AKUN 101</td>
                <td className="px-2 py-2">ARUS KAS BERSIH DARI AKTIVITAS OPERASI</td>
                <td className="px-2 py-2 text-right font-mono text-emerald-forest">
                  {formatRp(accrualToCashBridge.netOperatingCashFlow, true)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* 3. Laporan Arus Kas (Print) */}
        <section className="print-avoid-break mt-6">
          <h2 className="border-b border-ink pb-1 font-display text-sm font-bold uppercase">
            3. Laporan Arus Kas (Cash Flow Statement — Metode Langsung)
          </h2>
          <table className="mt-2 w-full border-collapse text-xs tabular-nums">
            <tbody>
              {cashFlowStatement.operatingInflows.map((i) => (
                <tr key={i.label} className="border-b border-hairline">
                  <td className="py-1 font-mono w-24 text-[10.5px]">{i.code}</td>
                  <td className="py-1">Kas Masuk: {i.label}</td>
                  <td className="py-1 text-right font-mono">{formatRp(i.amount)}</td>
                </tr>
              ))}
              {cashFlowStatement.operatingOutflows.map((o) => (
                <tr key={o.label} className="border-b border-hairline">
                  <td className="py-1 font-mono text-[10.5px]">{o.code}</td>
                  <td className="py-1">Kas Keluar: {o.label}</td>
                  <td className="py-1 text-right font-mono">({formatRp(o.amount)})</td>
                </tr>
              ))}
              <tr className="border-b border-hairline font-semibold">
                <td className="py-1.5" colSpan={2}>Mutasi Kas Bersih Periode</td>
                <td className="py-1.5 text-right font-mono">
                  {formatRp(cashFlowStatement.netCashChange, true)}
                </td>
              </tr>
              <tr className="border-b border-hairline">
                <td className="py-1.5" colSpan={2}>Saldo Kas Awal Periode</td>
                <td className="py-1.5 text-right font-mono">
                  {formatRp(cashFlowStatement.openingCashBalance)}
                </td>
              </tr>
              <tr className="bg-emerald-soft font-bold">
                <td className="px-2 py-2" colSpan={2}>
                  SALDO KAS AKHIR PERIODE (VERIFIKASI AKUN 101: SELISIH {formatRp(cashFlowStatement.cashLedgerDifference)})
                </td>
                <td className="px-2 py-2 text-right font-mono text-emerald-forest">
                  {formatRp(cashFlowStatement.endingCashBalance)}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Footer Audit Print */}
        <footer className="mt-6 flex justify-between border-t border-hairline pt-3 font-mono text-[10px] text-ink-muted">
          <span>Dikelola dengan KELOLAKOSTT • Neraca: {balanceSheet.statusLabel}</span>
          <span>Total Aset {formatRp(balanceSheet.totalAssets)} = Liabilitas + Ekuitas</span>
        </footer>
      </article>

      {isClosingConfirmOpen && (
        <MonthlyClosingConfirmModal
          periodLabel={closingStatus.currentPeriodLabel}
          lastClosingDateLabel={closingStatus.latestClosingDateLabel}
          hasClosedCurrentMonth={closingStatus.hasClosedCurrentMonth}
          amortizableTenantCount={closingPreview.amortizableTenantCount}
          amortizableRoomNumbers={closingPreview.amortizableRoomNumbers}
          estimatedAmortization={closingPreview.estimatedAmortization}
          depreciationAmount={depreciationInput}
          isProcessing={activeAction === 'closing'}
          onCancel={() => setIsClosingConfirmOpen(false)}
          onConfirm={handleConfirmMonthlyClosing}
        />
      )}
    </div>
  );
}
