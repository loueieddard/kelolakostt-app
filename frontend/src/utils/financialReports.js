/**
 * KELOLAKOSTT — Centralized Financial Statements Aggregator & CSV Exporter (Tahap 3)
 *
 * Generates 3 mathematically reconciled financial statements from the 14 CoA journals:
 *  1. Laporan Laba Rugi (Income Statement — Accrual Basis)
 *  2. Jembatan Rekonsiliasi "Laba Akrual vs Kas" (Accrual-to-Cash Operating Bridge)
 *  3. Laporan Arus Kas (Direct Cash Flow Statement reconciled 100% with Account 101)
 */

import { STANDARD_COA, getTodayYmd } from '../engine/kostEngine.js';

function roundIdr(val) {
  return Math.round(Number(val || 0));
}

function getJournalYmd(journal) {
  if (!journal?.date) return getTodayYmd();
  if (typeof journal.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(journal.date)) {
    return journal.date.slice(0, 10);
  }
  const d = new Date(journal.date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeAccountDeltas(journals) {
  const sums = {};
  for (const acc of STANDARD_COA) {
    sums[acc.code] = { debit: 0, credit: 0 };
  }

  for (const j of journals) {
    for (const line of j.lines || []) {
      if (sums[line.accountCode]) {
        sums[line.accountCode].debit += roundIdr(line.debit);
        sums[line.accountCode].credit += roundIdr(line.credit);
      }
    }
  }

  const deltas = {};
  for (const acc of STANDARD_COA) {
    const s = sums[acc.code];
    deltas[acc.code] =
      acc.normalBalance === 'DEBIT' ? s.debit - s.credit : s.credit - s.debit;
  }
  return { sums, deltas };
}

function formatMonthLabelId(ym) {
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m) return ym;
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1)
  );
}

/**
 * Fungsi selector/kalkulator terpusat `generateFinancialStatements(journals, periodFilter)`
 * @param {Array} journals - Daftar ayat jurnal ganda dari state KostContext
 * @param {string} periodFilter - 'ALL' (Semua Periode) | 'CURRENT_MONTH' (Bulan Berjalan) | 'YYYY-MM'
 */
export function generateFinancialStatements(journals = [], periodFilter = 'ALL') {
  const todayYmd = getTodayYmd();
  const currentYm = todayYmd.slice(0, 7);

  const isCurrentMonthMode = periodFilter === 'CURRENT_MONTH';
  const targetYm = isCurrentMonthMode
    ? currentYm
    : /^\d{4}-\d{2}$/.test(periodFilter)
    ? periodFilter
    : null;

  const periodLabel = targetYm
    ? isCurrentMonthMode
      ? `Bulan Berjalan (${formatMonthLabelId(targetYm)})`
      : `Periode ${formatMonthLabelId(targetYm)}`
    : 'Semua Periode (Kumulatif)';

  // Pisahkan jurnal saldo awal/periode sebelumnya vs jurnal periode aktif
  const priorJournals = [];
  const periodJournals = [];

  for (const j of journals) {
    const jYmd = getJournalYmd(j);
    const jYm = jYmd.slice(0, 7);

    if (j.referenceType === 'INIT') {
      // Saldo awal neraca masuk saldo kas awal periode (bukan arus kas operasi periode berjalan)
      priorJournals.push(j);
      continue;
    }

    if (!targetYm) {
      periodJournals.push(j);
    } else if (jYm < targetYm) {
      priorJournals.push(j);
    } else if (jYm === targetYm) {
      periodJournals.push(j);
    }
  }

  const { deltas: priorDeltas } = computeAccountDeltas(priorJournals);
  const { deltas: periodDeltas } = computeAccountDeltas(periodJournals);
  const { deltas: endingDeltas } = computeAccountDeltas([...priorJournals, ...periodJournals]);

  /* ==========================================================================
     1. LAPORAN LABA RUGI (INCOME STATEMENT — BASIS AKRUAL)
     ========================================================================== */
  const rentRevenue = periodDeltas['401'] || 0;
  const otherRevenue = periodDeltas['402'] || 0;
  const totalAccrualRevenue = roundIdr(rentRevenue + otherRevenue);

  const utilityExpense = periodDeltas['501'] || 0;
  const maintenanceExpense = periodDeltas['502'] || 0;
  const operationalExpense = periodDeltas['503'] || 0;
  const totalCashOperatingExpenses = roundIdr(
    utilityExpense + maintenanceExpense + operationalExpense
  );

  const depreciationExpense = periodDeltas['504'] || 0;
  const totalAccrualExpenses = roundIdr(totalCashOperatingExpenses + depreciationExpense);
  const accrualNetIncome = roundIdr(totalAccrualRevenue - totalAccrualExpenses);

  const incomeStatement = {
    periodLabel,
    revenues: [
      { code: '401', name: 'Pendapatan Sewa Kamar Diakui', amount: rentRevenue },
      { code: '402', name: 'Pendapatan Denda, Utilitas & Ganti Rugi', amount: otherRevenue },
    ],
    totalRevenue: totalAccrualRevenue,
    cashOperatingExpenses: [
      { code: '501', name: 'Beban Listrik, Air & Internet', amount: utilityExpense },
      { code: '502', name: 'Beban Perbaikan & Maintenance Kamar', amount: maintenanceExpense },
      { code: '503', name: 'Beban Kebersihan & Operasional', amount: operationalExpense },
    ],
    totalCashOperatingExpenses,
    nonCashExpenses: [
      { code: '504', name: 'Beban Penyusutan Aset Kos (Non-Kas)', amount: depreciationExpense },
    ],
    depreciationExpense,
    totalExpenses: totalAccrualExpenses,
    netIncome: accrualNetIncome,
    operatingMarginPercent:
      totalAccrualRevenue > 0
        ? Math.round((accrualNetIncome / totalAccrualRevenue) * 1000) / 10
        : 0,
  };

  /* ==========================================================================
     2. JEMBATAN REKONSILIASI "LABA AKRUAL VS KAS" (ACCRUAL-TO-CASH BRIDGE)
     Persamaan Matematis:
       Net Operating Cash Flow (Indirect)
         = Accrual Net Income
         + Non-Cash Depreciation (Δ104 / Akun 504)
         + Δ202 Sewa Dibayar di Muka (Unearned Revenue)
         + Δ201 Deposit Penghuni
         - Δ102 Piutang Sewa & Denda
     ========================================================================== */
  const adjDepreciation = periodDeltas['104'] || 0; // Sama dengan 504 saat penyusutan dicatat normal
  const adjUnearnedRevenue = periodDeltas['202'] || 0; // (+) kas sewa tahunan diterima di muka, (-) amortisasi tutup buku
  const adjTenantDeposit = periodDeltas['201'] || 0; // (+) setoran deposit baru, (-) pengembalian deposit checkout
  const adjReceivables = -(periodDeltas['102'] || 0); // (-) piutang naik (belum dibayar tunai), (+) piutang dilunasi tunai

  const netOperatingCashFlowIndirect = roundIdr(
    accrualNetIncome + adjDepreciation + adjUnearnedRevenue + adjTenantDeposit + adjReceivables
  );

  // Investasi & Pendanaan (jika ada transaksi aset tetap 103, modal 301, atau prive 302 di periode berjalan)
  const investingCashDelta = -(periodDeltas['103'] || 0);
  const financingCashDelta = roundIdr((periodDeltas['301'] || 0) - (periodDeltas['302'] || 0));

  // Mutasi kas aktual langsung pada buku besar Akun 101 di periode ini
  const actualPeriodCashDelta = periodDeltas['101'] || 0;
  const actualOperatingCashDelta = roundIdr(
    actualPeriodCashDelta - investingCashDelta - financingCashDelta
  );

  const bridgeDifference = roundIdr(netOperatingCashFlowIndirect - actualOperatingCashDelta);

  const accrualToCashBridge = {
    startingAccrualNetIncome: accrualNetIncome,
    adjustments: [
      {
        id: 'depreciation',
        accountCode: '504 / 104',
        label: 'Beban Penyusutan Aset Tetap (Non-Kas)',
        amount: adjDepreciation,
        direction: adjDepreciation >= 0 ? '+' : '-',
        ownerExplanation:
          'Ditambah kembali karena penyusutan bangunan & furnitur mengurangi laba akuntansi, namun tidak ada uang tunai keluar dari rekening.',
      },
      {
        id: 'unearned_revenue',
        accountCode: '202',
        label: 'Perubahan Sewa Dibayar di Muka (Unearned Revenue)',
        amount: adjUnearnedRevenue,
        direction: adjUnearnedRevenue >= 0 ? '+' : '-',
        ownerExplanation:
          adjUnearnedRevenue >= 0
            ? 'Kas sewa 3/6/12 bulan sudah Anda terima di depan, namun belum boleh diakui seluruhnya sebagai laba bulan ini.'
            : 'Sebagian pendapatan bulan ini berasal dari amortisasi sewa di muka yang uangnya sudah diterima di bulan sebelumnya.',
      },
      {
        id: 'deposit_liability',
        accountCode: '201',
        label: 'Perubahan Deposit / Uang Jaminan Penghuni',
        amount: adjTenantDeposit,
        direction: adjTenantDeposit >= 0 ? '+' : '-',
        ownerExplanation:
          adjTenantDeposit >= 0
            ? 'Uang titipan deposit penghuni menambah saldo kas di tangan, tetapi bukan laba karena wajib dikembalikan saat checkout.'
            : 'Pengembalian deposit saat penghuni checkout mengurangi saldo kas, tanpa mengurangi laba usaha.',
      },
      {
        id: 'receivables',
        accountCode: '102',
        label: 'Perubahan Piutang Sewa & Denda Penghuni',
        amount: adjReceivables,
        direction: adjReceivables >= 0 ? '+' : '-',
        ownerExplanation:
          adjReceivables < 0
            ? 'Sebagian sewa/denda sudah diakui sebagai pendapatan akrual, namun penghuni menunggak sehingga uangnya belum masuk kas.'
            : 'Pelunasan piutang tunggakan periode sebelumnya mendatangkan uang tunai masuk ke kas.',
      },
    ],
    netOperatingCashFlow: netOperatingCashFlowIndirect,
    actualOperatingCashDelta,
    bridgeDifference,
    isBridgeReconciled: bridgeDifference === 0,
    totalGapVsAccrualProfit: roundIdr(netOperatingCashFlowIndirect - accrualNetIncome),
  };

  /* ==========================================================================
     3. LAPORAN ARUS KAS (DIRECT CASH FLOW STATEMENT — COCOK 100% AKUN 101)
     ========================================================================== */
  const inflowBuckets = {
    rentAndReceivables: {
      code: '401 / 102',
      label: 'Penerimaan Sewa Bulanan & Pelunasan Piutang',
      amount: 0,
    },
    prepaidRent: {
      code: '202',
      label: 'Penerimaan Sewa Multi-Bulan Dibayar di Muka',
      amount: 0,
    },
    tenantDeposit: {
      code: '201',
      label: 'Penerimaan Setoran Deposit Penghuni',
      amount: 0,
    },
    penaltiesAndCheckoutExtra: {
      code: '402 / Checkout',
      label: 'Penerimaan Denda & Tambahan Bayar Ganti Rugi Checkout',
      amount: 0,
    },
  };

  const outflowBuckets = {
    utility: {
      code: '501',
      label: 'Pembayaran Listrik, Air & Internet',
      amount: 0,
    },
    maintenance: {
      code: '502',
      label: 'Pembayaran Perbaikan & Maintenance Kamar',
      amount: 0,
    },
    operational: {
      code: '503',
      label: 'Pembayaran Kebersihan & Operasional',
      amount: 0,
    },
    depositRefund: {
      code: '201',
      label: 'Pengembalian Sisa Deposit Penghuni (Checkout)',
      amount: 0,
    },
  };

  let investingCashInflow = 0;
  let investingCashOutflow = 0;
  let financingCashInflow = 0;
  let financingCashOutflow = 0;

  for (const j of periodJournals) {
    const lines = j.lines || [];
    let cashDebit = 0;
    let cashCredit = 0;
    for (const l of lines) {
      if (l.accountCode === '101') {
        cashDebit += roundIdr(l.debit);
        cashCredit += roundIdr(l.credit);
      }
    }
    const netCash = cashDebit - cashCredit;
    if (netCash === 0) continue;

    if (netCash > 0) {
      // Arus Kas Masuk
      const creditLines = lines.filter((l) => l.credit > 0 && l.accountCode !== '101');
      const totalCounterCredits = creditLines.reduce((s, l) => s + roundIdr(l.credit), 0);

      if (j.referenceType === 'CHECKOUT') {
        inflowBuckets.penaltiesAndCheckoutExtra.amount += netCash;
      } else if (totalCounterCredits === netCash) {
        // 1-to-1 exact attribution by credit account code
        for (const cl of creditLines) {
          const amt = roundIdr(cl.credit);
          if (cl.accountCode === '401' || cl.accountCode === '102') {
            inflowBuckets.rentAndReceivables.amount += amt;
          } else if (cl.accountCode === '202') {
            inflowBuckets.prepaidRent.amount += amt;
          } else if (cl.accountCode === '201') {
            inflowBuckets.tenantDeposit.amount += amt;
          } else if (cl.accountCode === '402') {
            inflowBuckets.penaltiesAndCheckoutExtra.amount += amt;
          } else if (cl.accountCode === '301') {
            financingCashInflow += amt;
          } else if (cl.accountCode === '103') {
            investingCashInflow += amt;
          } else {
            inflowBuckets.rentAndReceivables.amount += amt;
          }
        }
      } else {
        inflowBuckets.penaltiesAndCheckoutExtra.amount += netCash;
      }
    } else {
      // Arus Kas Keluar
      const outAmt = Math.abs(netCash);
      const debitLines = lines.filter((l) => l.debit > 0 && l.accountCode !== '101');
      const totalCounterDebits = debitLines.reduce((s, l) => s + roundIdr(l.debit), 0);

      if (j.referenceType === 'CHECKOUT') {
        outflowBuckets.depositRefund.amount += outAmt;
      } else if (totalCounterDebits === outAmt) {
        for (const dl of debitLines) {
          const amt = roundIdr(dl.debit);
          if (dl.accountCode === '501') {
            outflowBuckets.utility.amount += amt;
          } else if (dl.accountCode === '502') {
            outflowBuckets.maintenance.amount += amt;
          } else if (dl.accountCode === '503') {
            outflowBuckets.operational.amount += amt;
          } else if (dl.accountCode === '201') {
            outflowBuckets.depositRefund.amount += amt;
          } else if (dl.accountCode === '103') {
            investingCashOutflow += amt;
          } else if (dl.accountCode === '302') {
            financingCashOutflow += amt;
          } else {
            outflowBuckets.operational.amount += amt;
          }
        }
      } else {
        outflowBuckets.operational.amount += outAmt;
      }
    }
  }

  const operatingInflows = Object.values(inflowBuckets);
  const operatingOutflows = Object.values(outflowBuckets);

  const totalOperatingInflow = operatingInflows.reduce((s, i) => s + i.amount, 0);
  const totalOperatingOutflow = operatingOutflows.reduce((s, i) => s + i.amount, 0);
  const netOperatingCashFlowDirect = roundIdr(totalOperatingInflow - totalOperatingOutflow);

  const netInvestingCashFlow = roundIdr(investingCashInflow - investingCashOutflow);
  const netFinancingCashFlow = roundIdr(financingCashInflow - financingCashOutflow);

  const totalNetCashChange = roundIdr(
    netOperatingCashFlowDirect + netInvestingCashFlow + netFinancingCashFlow
  );

  const openingCashBalance = priorDeltas['101'] || 0;
  const endingCashBalance = roundIdr(openingCashBalance + totalNetCashChange);
  const ledgerAccount101AtPeriodEnd = endingDeltas['101'] || 0;
  const cashLedgerDifference = roundIdr(endingCashBalance - ledgerAccount101AtPeriodEnd);
  const directVsIndirectDiff = roundIdr(
    netOperatingCashFlowDirect - netOperatingCashFlowIndirect
  );

  const cashFlowStatement = {
    periodLabel,
    operatingInflows,
    totalOperatingInflow,
    operatingOutflows,
    totalOperatingOutflow,
    netOperatingCashFlow: netOperatingCashFlowDirect,
    investing: {
      inflow: investingCashInflow,
      outflow: investingCashOutflow,
      net: netInvestingCashFlow,
    },
    financing: {
      inflow: financingCashInflow,
      outflow: financingCashOutflow,
      net: netFinancingCashFlow,
    },
    netCashChange: totalNetCashChange,
    openingCashBalance,
    endingCashBalance,
    ledgerAccount101Balance: ledgerAccount101AtPeriodEnd,
    cashLedgerDifference,
    directVsIndirectDiff,
    isCashReconciled: cashLedgerDifference === 0 && directVsIndirectDiff === 0,
  };

  const overallReconciliationDiff = roundIdr(
    Math.abs(bridgeDifference) + Math.abs(cashLedgerDifference) + Math.abs(directVsIndirectDiff)
  );

  return {
    periodFilter,
    periodLabel,
    generatedAt: new Date().toISOString(),
    periodJournalCount: periodJournals.length,
    incomeStatement,
    accrualToCashBridge,
    cashFlowStatement,
    reconciliation: {
      isFullyReconciled: overallReconciliationDiff === 0,
      difference: overallReconciliationDiff,
      badgeLabel:
        overallReconciliationDiff === 0
          ? 'Rekonsiliasi Akrual-Kas Klir (Selisih Rp 0)'
          : `Selisih Rekonsiliasi: Rp ${overallReconciliationDiff.toLocaleString('id-ID')}`,
    },
  };
}

/* ============================================================================
   EKSPOR EXCEL (.CSV dengan UTF-8 BOM \uFEFF agar langsung rapi di Microsoft Excel)
   ============================================================================ */
function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFinancialReportCsv(statementBundle, balanceSheet = null, kostProfile = null) {
  const { periodLabel, incomeStatement, accrualToCashBridge, cashFlowStatement, reconciliation } =
    statementBundle;
  const kostName = kostProfile?.kostName || 'Rumah Kos Sejahtera';
  const kostAddress = kostProfile?.kostAddress || 'Jl. Merdeka No. 10';
  const kostPhone = kostProfile?.kostPhone || '0812-3456-7890';
  const ownerName = kostProfile?.ownerName || 'Pemilik Kos';

  const rows = [
    [`${kostName.toUpperCase()} — LAPORAN KEUANGAN TERINTEGRASI (AKUNTANSI AKRUAL & ARUS KAS)`],
    ['Identitas Kos', `${kostName} | ${kostAddress} | Telp/WA: ${kostPhone} | Pemilik: ${ownerName}`],
    ['Sistem', 'Dikelola dengan KELOLAKOSTT'],
    ['Periode Laporan', periodLabel],
    ['Tanggal Ekspor', getTodayYmd()],
    ['Status Rekonsiliasi Akrual-Kas', reconciliation.badgeLabel],
    [],
    ['1. LAPORAN LABA RUGI (INCOME STATEMENT — BASIS AKRUAL)'],
    ['Kode Akun', 'Komponen', 'Nominal (Rp)'],
    ...incomeStatement.revenues.map((r) => [r.code, r.name, r.amount]),
    ['', 'Total Pendapatan Akrual', incomeStatement.totalRevenue],
    ...incomeStatement.cashOperatingExpenses.map((e) => [e.code, e.name, -e.amount]),
    ['', 'Subtotal Beban Operasional Tunai', -incomeStatement.totalCashOperatingExpenses],
    ['504', 'Beban Penyusutan Aset Kos (Non-Kas)', -incomeStatement.depreciationExpense],
    ['', 'Total Beban Akrual', -incomeStatement.totalExpenses],
    ['', 'LABA (RUGI) BERSIH AKRUAL', incomeStatement.netIncome],
    [],
    ['2. JEMBATAN REKONSILIASI LABA AKRUAL VS KAS (ACCRUAL-TO-CASH BRIDGE)'],
    ['Akun Terkait', 'Komponen Penyesuaian', 'Dampak Kas (Rp)', 'Penjelasan Pemilik Kos'],
    ['Laba Rugi', 'Laba Bersih Akrual (Titik Awal)', accrualToCashBridge.startingAccrualNetIncome, 'Laba berdasarkan prinsip akuntansi akrual'],
    ...accrualToCashBridge.adjustments.map((adj) => [
      adj.accountCode,
      `(${adj.direction}) ${adj.label}`,
      adj.amount,
      adj.ownerExplanation,
    ]),
    [
      '101',
      'ARUS KAS BERSIH DARI AKTIVITAS OPERASI',
      accrualToCashBridge.netOperatingCashFlow,
      `Selisih terhadap mutasi kas operasional buku besar Akun 101: Rp ${accrualToCashBridge.bridgeDifference}`,
    ],
    [],
    ['3. LAPORAN ARUS KAS (CASH FLOW STATEMENT — METODE LANGSUNG)'],
    ['Akun Lawan', 'Kategori Arus Kas', 'Nominal (Rp)'],
    ['', '--- ARUS KAS MASUK OPERASI ---', ''],
    ...cashFlowStatement.operatingInflows.map((i) => [i.code, i.label, i.amount]),
    ['', 'Total Arus Kas Masuk Operasi', cashFlowStatement.totalOperatingInflow],
    ['', '--- ARUS KAS KELUAR OPERASI ---', ''],
    ...cashFlowStatement.operatingOutflows.map((o) => [o.code, o.label, -o.amount]),
    ['', 'Total Arus Kas Keluar Operasi', -cashFlowStatement.totalOperatingOutflow],
    ['', 'Arus Kas Bersih Aktivitas Operasi', cashFlowStatement.netOperatingCashFlow],
    ['103', 'Arus Kas Bersih Aktivitas Investasi', cashFlowStatement.investing.net],
    ['301 / 302', 'Arus Kas Bersih Aktivitas Pendanaan', cashFlowStatement.financing.net],
    ['', 'Kenaikan / (Penurunan) Kas Bersih Periode', cashFlowStatement.netCashChange],
    ['101', 'Saldo Kas Awal Periode', cashFlowStatement.openingCashBalance],
    ['101', 'SALDO KAS AKHIR PERIODE (COCOK 100% AKUN 101)', cashFlowStatement.endingCashBalance],
  ];

  if (balanceSheet) {
    rows.push(
      [],
      ['4. RINGKASAN NERACA (BALANCE SHEET)'],
      ['Kategori', 'Keterangan', 'Nominal (Rp)'],
      ['ASET', 'Total Aset (termasuk Akun 104 Kontra Aset)', balanceSheet.totalAssets],
      ['LIABILITAS', 'Total Liabilitas (Akun 201 Deposit + 202 Sewa Muka)', balanceSheet.totalLiabilities],
      ['EKUITAS', 'Ekuitas Akhir Pemilik', balanceSheet.equity.endingEquity],
      ['AUDIT', balanceSheet.statusLabel, balanceSheet.difference]
    );
  }

  const csvBody = rows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  // UTF-8 BOM (\uFEFF) agar langsung terbuka rapi kolomnya di Microsoft Excel
  return '\uFEFF' + csvBody;
}

export function downloadFinancialReportCsv(statementBundle, balanceSheet = null, kostProfile = null) {
  const csvContent = buildFinancialReportCsv(statementBundle, balanceSheet, kostProfile);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safePeriod = String(statementBundle.periodFilter || 'ALL').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `KELOLAKOSTT_Laporan_Keuangan_${safePeriod}_${getTodayYmd()}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
