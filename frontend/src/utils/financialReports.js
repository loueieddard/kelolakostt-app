/**
 * KELOLAKOSTT: Centralized Financial Statements Aggregator & Excel (.xlsx) Exporter
 *
 * Generates mathematically reconciled financial statements from the 14 CoA journals:
 *  1. Laporan Laba Rugi (Income Statement, Accrual Basis)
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
   EKSPOR EXCEL ASLI (.XLSX) MULTI-SHEET DENGAN FORMAT ANGKA RUPIAH & LEBAR KOLOM
   ============================================================================ */
const IDR_EXCEL_NUM_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp "0';
const PCT_EXCEL_NUM_FMT = '0.0%';

function applySheetFormatting(XLSX, worksheet, rows, { currencyColumns = [], percentCells = [], minColWidths = [] }) {
  const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
  const currencySet = new Set(currencyColumns);
  const percentKeySet = new Set(percentCells.map(([r, c]) => `${r}:${c}`));

  for (let r = range.s.r; r <= range.e.r; r += 1) {
    for (let c = range.s.c; c <= range.e.c; c += 1) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = worksheet[addr];
      if (!cell || cell.t !== 'n') continue;

      if (percentKeySet.has(`${r}:${c}`)) {
        cell.z = PCT_EXCEL_NUM_FMT;
      } else if (currencySet.has(c)) {
        cell.z = IDR_EXCEL_NUM_FMT;
      }
    }
  }

  const colCount = Math.max(
    minColWidths.length,
    rows.reduce((max, row) => Math.max(max, Array.isArray(row) ? row.length : 0), 0)
  );

  const cols = [];
  for (let c = 0; c < colCount; c += 1) {
    let maxLen = minColWidths[c] || 12;
    for (let r = 1; r < rows.length; r += 1) {
      const row = rows[r];
      const val = Array.isArray(row) ? row[c] : undefined;
      if (val === null || val === undefined) continue;
      if (typeof val === 'number') {
        const formattedLen = `Rp ${Math.abs(Math.round(val)).toLocaleString('id-ID')}`.length + 4;
        if (formattedLen > maxLen) maxLen = formattedLen;
      } else {
        const strLen = String(val).length + 3;
        if (strLen > maxLen) maxLen = strLen;
      }
    }
    cols.push({ wch: Math.min(Math.max(maxLen, minColWidths[c] || 12), 72) });
  }

  worksheet['!cols'] = cols;
  if (colCount > 1) {
    worksheet['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } }];
  }
  return worksheet;
}

export function buildFinancialReportWorkbook(
  XLSX,
  statementBundle,
  balanceSheet = null,
  kostProfile = null
) {
  const { periodLabel, incomeStatement, accrualToCashBridge, cashFlowStatement, reconciliation } =
    statementBundle;

  const kostName = kostProfile?.kostName || 'Rumah Kos Sejahtera';
  const kostAddress = kostProfile?.kostAddress || 'Jl. Merdeka No. 10';
  const kostPhone = kostProfile?.kostPhone || '0812-3456-7890';
  const ownerName = kostProfile?.ownerName || 'Pemilik Kos';
  const exportDate = getTodayYmd();

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: `Laporan Keuangan ${kostName}`,
    Subject: `Laporan Keuangan Akrual & Arus Kas (${periodLabel})`,
    Author: ownerName,
    Company: kostName,
  };

  /* --------------------------------------------------------------------------
     SHEET 1: Laba Rugi
     -------------------------------------------------------------------------- */
  const incomeRows = [
    [`${kostName.toUpperCase()} : LAPORAN LABA RUGI (BASIS AKRUAL)`],
    ['Nama Kos', kostName, null],
    ['Alamat & Kontak', `${kostAddress} | Telp/WA: ${kostPhone}`, null],
    ['Pemilik / Pengelola', ownerName, null],
    ['Periode Laporan', periodLabel, null],
    ['Tanggal Ekspor', exportDate, null],
    ['Status Rekonsiliasi', reconciliation.badgeLabel, null],
    [],
    ['Kode Akun', 'Komponen', 'Nominal (Rp)'],
    ...incomeStatement.revenues.map((r) => [r.code, r.name, roundIdr(r.amount)]),
    ['', 'Total Pendapatan Akrual', roundIdr(incomeStatement.totalRevenue)],
    ...incomeStatement.cashOperatingExpenses.map((e) => [e.code, e.name, -roundIdr(e.amount)]),
    ['', 'Subtotal Beban Operasional Tunai', -roundIdr(incomeStatement.totalCashOperatingExpenses)],
    ['504', 'Beban Penyusutan Aset Kos (Non-Kas)', -roundIdr(incomeStatement.depreciationExpense)],
    ['', 'Total Beban Akrual', -roundIdr(incomeStatement.totalExpenses)],
    ['', 'LABA (RUGI) BERSIH AKRUAL', roundIdr(incomeStatement.netIncome)],
    ['', 'Net Operating Margin (%)', Number(incomeStatement.operatingMarginPercent || 0) / 100],
  ];

  const incomeMarginRowIndex = incomeRows.length - 1;
  const incomeSheet = applySheetFormatting(
    XLSX,
    XLSX.utils.aoa_to_sheet(incomeRows),
    incomeRows,
    {
      currencyColumns: [2],
      percentCells: [[incomeMarginRowIndex, 2]],
      minColWidths: [20, 46, 24],
    }
  );
  XLSX.utils.book_append_sheet(workbook, incomeSheet, 'Laba Rugi');

  /* --------------------------------------------------------------------------
     SHEET 2: Jembatan Akrual-Kas
     -------------------------------------------------------------------------- */
  const bridgeRows = [
    [`${kostName.toUpperCase()} : JEMBATAN REKONSILIASI LABA AKRUAL VS KAS`],
    ['Nama Kos', kostName, null, null],
    ['Periode Laporan', periodLabel, null, null],
    ['Tanggal Ekspor', exportDate, null, null],
    ['Status Rekonsiliasi', reconciliation.badgeLabel, null, null],
    [],
    ['Akun Terkait', 'Komponen Penyesuaian', 'Dampak Kas (Rp)', 'Penjelasan'],
    [
      'Laba Rugi',
      'Laba Bersih Akrual (Titik Awal)',
      roundIdr(accrualToCashBridge.startingAccrualNetIncome),
      'Laba berdasarkan prinsip akuntansi akrual',
    ],
    ...accrualToCashBridge.adjustments.map((adj) => [
      adj.accountCode,
      `(${adj.direction}) ${adj.label}`,
      roundIdr(adj.amount),
      adj.ownerExplanation,
    ]),
    [
      '101',
      'ARUS KAS BERSIH DARI AKTIVITAS OPERASI',
      roundIdr(accrualToCashBridge.netOperatingCashFlow),
      'Hasil rekonsiliasi metode tidak langsung',
    ],
    [
      '101',
      'Mutasi Kas Operasional Buku Besar (Akun 101)',
      roundIdr(accrualToCashBridge.actualOperatingCashDelta),
      'Mutasi aktual kas operasi pada buku besar Akun 101',
    ],
    [
      'AUDIT',
      'Selisih Rekonsiliasi Jembatan',
      roundIdr(accrualToCashBridge.bridgeDifference),
      accrualToCashBridge.isBridgeReconciled
        ? 'Rekonsiliasi klir (selisih Rp 0)'
        : 'Terdapat selisih rekonsiliasi yang perlu diperiksa',
    ],
  ];

  const bridgeSheet = applySheetFormatting(
    XLSX,
    XLSX.utils.aoa_to_sheet(bridgeRows),
    bridgeRows,
    {
      currencyColumns: [2],
      minColWidths: [18, 46, 24, 68],
    }
  );
  XLSX.utils.book_append_sheet(workbook, bridgeSheet, 'Jembatan Akrual-Kas');

  /* --------------------------------------------------------------------------
     SHEET 3: Arus Kas
     -------------------------------------------------------------------------- */
  const cashFlowRows = [
    [`${kostName.toUpperCase()} : LAPORAN ARUS KAS (METODE LANGSUNG)`],
    ['Nama Kos', kostName, null],
    ['Periode Laporan', periodLabel, null],
    ['Tanggal Ekspor', exportDate, null],
    ['Status Rekonsiliasi', reconciliation.badgeLabel, null],
    [],
    ['Akun Lawan', 'Kategori Arus Kas', 'Nominal (Rp)'],
    ['', 'ARUS KAS MASUK OPERASI', null],
    ...cashFlowStatement.operatingInflows.map((i) => [i.code, i.label, roundIdr(i.amount)]),
    ['', 'Total Arus Kas Masuk Operasi', roundIdr(cashFlowStatement.totalOperatingInflow)],
    [],
    ['', 'ARUS KAS KELUAR OPERASI', null],
    ...cashFlowStatement.operatingOutflows.map((o) => [o.code, o.label, -roundIdr(o.amount)]),
    ['', 'Total Arus Kas Keluar Operasi', -roundIdr(cashFlowStatement.totalOperatingOutflow)],
    [],
    ['', 'Arus Kas Bersih Aktivitas Operasi', roundIdr(cashFlowStatement.netOperatingCashFlow)],
    ['103', 'Arus Kas Bersih Aktivitas Investasi', roundIdr(cashFlowStatement.investing.net)],
    ['301 / 302', 'Arus Kas Bersih Aktivitas Pendanaan', roundIdr(cashFlowStatement.financing.net)],
    ['', 'Kenaikan / (Penurunan) Kas Bersih Periode', roundIdr(cashFlowStatement.netCashChange)],
    ['101', 'Saldo Kas Awal Periode', roundIdr(cashFlowStatement.openingCashBalance)],
    ['101', 'SALDO KAS AKHIR PERIODE', roundIdr(cashFlowStatement.endingCashBalance)],
    ['101', 'Saldo Buku Besar Akun 101', roundIdr(cashFlowStatement.ledgerAccount101Balance)],
    ['AUDIT', 'Selisih Saldo Kas vs Buku Besar', roundIdr(cashFlowStatement.cashLedgerDifference)],
  ];

  const cashFlowSheet = applySheetFormatting(
    XLSX,
    XLSX.utils.aoa_to_sheet(cashFlowRows),
    cashFlowRows,
    {
      currencyColumns: [2],
      minColWidths: [18, 52, 24],
    }
  );
  XLSX.utils.book_append_sheet(workbook, cashFlowSheet, 'Arus Kas');

  /* --------------------------------------------------------------------------
     SHEET 4: Neraca (jika tersedia)
     -------------------------------------------------------------------------- */
  if (balanceSheet) {
    const assetsList = Array.isArray(balanceSheet.assets) ? balanceSheet.assets : [];
    const liabilitiesList = Array.isArray(balanceSheet.liabilities) ? balanceSheet.liabilities : [];
    const equity = balanceSheet.equity || {};

    const balanceRows = [
      [`${kostName.toUpperCase()} : NERACA POSISI KEUANGAN (BALANCE SHEET)`],
      ['Nama Kos', kostName, null, null],
      ['Tanggal Neraca', exportDate, null, null],
      ['Status Neraca', balanceSheet.statusLabel || '-', null, null],
      [],
      ['Kelompok', 'Kode Akun', 'Nama Akun', 'Nominal (Rp)'],
      ...assetsList.map((acc) => [
        'ASET',
        acc.code,
        acc.isContra ? `${acc.name} (Kontra Aset)` : acc.name,
        acc.isContra ? -roundIdr(acc.balance) : roundIdr(acc.balance),
      ]),
      ['ASET', '', 'TOTAL ASET', roundIdr(balanceSheet.totalAssets)],
      [],
      ...liabilitiesList.map((acc) => ['LIABILITAS', acc.code, acc.name, roundIdr(acc.balance)]),
      ['LIABILITAS', '', 'Subtotal Liabilitas', roundIdr(balanceSheet.totalLiabilities)],
      [],
      ['EKUITAS', '301', 'Modal Pemilik', roundIdr(equity.ownerCapital)],
      ['EKUITAS', '-', 'Laba Bersih Periode Berjalan', roundIdr(equity.currentPeriodNetIncome)],
      ['EKUITAS', '302', 'Prive Pemilik (Kontra Ekuitas)', -roundIdr(equity.drawings)],
      ['EKUITAS', '', 'Subtotal Ekuitas Akhir', roundIdr(equity.endingEquity)],
      [],
      [
        'LIABILITAS & EKUITAS',
        '',
        'TOTAL LIABILITAS + EKUITAS',
        roundIdr(balanceSheet.totalLiabilitiesAndEquity),
      ],
      ['AUDIT', '-', balanceSheet.statusLabel || 'Status Neraca', roundIdr(balanceSheet.difference)],
    ];

    const balanceSheetWs = applySheetFormatting(
      XLSX,
      XLSX.utils.aoa_to_sheet(balanceRows),
      balanceRows,
      {
        currencyColumns: [3],
        minColWidths: [22, 14, 46, 24],
      }
    );
    XLSX.utils.book_append_sheet(workbook, balanceSheetWs, 'Neraca');
  }

  return workbook;
}

export async function downloadFinancialReportXlsx(
  statementBundle,
  balanceSheet = null,
  kostProfile = null
) {
  const XLSX = await import('xlsx');
  const workbook = buildFinancialReportWorkbook(
    XLSX,
    statementBundle,
    balanceSheet,
    kostProfile
  );
  const safePeriod = String(statementBundle.periodFilter || 'ALL').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `KELOLAKOSTT_Laporan_Keuangan_${safePeriod}_${getTodayYmd()}.xlsx`;

  XLSX.writeFile(workbook, filename, { bookType: 'xlsx' });
  return filename;
}
