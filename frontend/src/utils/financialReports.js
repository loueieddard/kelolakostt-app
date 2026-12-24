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
   EKSPOR EXCEL (.XLSX) MULTI-SHEET DENGAN STYLING EDITORIAL RAMP (EXCELJS)
   ============================================================================ */
const RAMP_XLSX = {
  ink: 'FF0C0A08',
  obsidian: 'FF1A1919',
  paper: 'FFFFFFFF',
  zebra: 'FFF9FAFB',
  bone: 'FFF4F2F0',
  ash: 'FF6D6C6B',
  hairline: 'FFE5E7EB',
  highlighter: 'FFE4F222',
  fontFamily: 'Calibri',
  currencyFmt: '"Rp" #,##0;-"Rp" #,##0;"Rp" 0',
  percentFmt: '0.0%',
};

const THIN_HAIRLINE_EDGE = { style: 'thin', color: { argb: RAMP_XLSX.hairline } };
const THIN_INK_EDGE = { style: 'thin', color: { argb: RAMP_XLSX.ink } };
const MEDIUM_INK_EDGE = { style: 'medium', color: { argb: RAMP_XLSX.ink } };
const DOUBLE_INK_EDGE = { style: 'double', color: { argb: RAMP_XLSX.ink } };

function solidFill(argb) {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb },
  };
}

function estimateWrappedRowHeight(values, colWidths, wrapColIndices = [], minHeight = 22) {
  let maxLines = 1;
  for (const colIdx of wrapColIndices) {
    const raw = values[colIdx];
    if (raw === null || raw === undefined) continue;
    const text = String(raw);
    const width = Math.max(12, (colWidths[colIdx] || 24) - 4);
    const paragraphs = text.split('\n');
    let totalLines = 0;
    for (const p of paragraphs) {
      totalLines += Math.max(1, Math.ceil(p.length / width));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  }
  return maxLines > 1 ? Math.max(minHeight, maxLines * 15 + 8) : minHeight;
}

function buildStyledSheet(
  workbook,
  {
    name,
    bannerTitle,
    metadataRows,
    headers,
    colWidths,
    currencyColIndices = [],
    wrapColIndices = [],
    tableRows,
  }
) {
  const sheet = workbook.addWorksheet(name, {
    pageSetup: {
      orientation: headers.length >= 4 ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  const colCount = headers.length;
  const currencySet = new Set(currencyColIndices);
  const wrapSet = new Set(wrapColIndices);

  sheet.columns = colWidths.map((width) => ({ width }));

  // 1. Banner Judul (Baris 1): merge selebar tabel, 14pt bold, #0c0a08 bg, #ffffff text, height 30
  const bannerRow = sheet.addRow([bannerTitle]);
  bannerRow.height = 30;
  sheet.mergeCells(1, 1, 1, colCount);
  for (let c = 1; c <= colCount; c += 1) {
    const cell = bannerRow.getCell(c);
    cell.fill = solidFill(RAMP_XLSX.ink);
    cell.font = {
      name: RAMP_XLSX.fontFamily,
      size: 14,
      bold: true,
      color: { argb: RAMP_XLSX.paper },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  }

  // 2. Blok Metadata (#f4f2f0 bg, label 10pt bold #6d6c6b, nilai 10pt #0c0a08)
  for (const [label, value] of metadataRows) {
    const row = sheet.addRow([label, value]);
    const rowNum = row.number;
    row.height = 20;
    if (colCount > 2) {
      sheet.mergeCells(rowNum, 2, rowNum, colCount);
    }

    for (let c = 1; c <= colCount; c += 1) {
      const cell = row.getCell(c);
      cell.fill = solidFill(RAMP_XLSX.bone);
      cell.border = {
        top: THIN_HAIRLINE_EDGE,
        bottom: THIN_HAIRLINE_EDGE,
        left: c === 1 ? THIN_HAIRLINE_EDGE : undefined,
        right: c === colCount ? THIN_HAIRLINE_EDGE : undefined,
      };
      if (c === 1) {
        cell.font = {
          name: RAMP_XLSX.fontFamily,
          size: 10,
          bold: true,
          color: { argb: RAMP_XLSX.ash },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      } else if (c === 2) {
        cell.font = {
          name: RAMP_XLSX.fontFamily,
          size: 10,
          bold: false,
          color: { argb: RAMP_XLSX.ink },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }
    }
  }

  // Baris pemisah tipis antara blok metadata dan tabel utama
  const spacerRow = sheet.addRow([]);
  spacerRow.height = 10;

  // 3. Header Tabel (#1a1919 bg, putih bold, height 24, border bawah tebal)
  const headerRow = sheet.addRow(headers);
  const headerRowNumber = headerRow.number;
  headerRow.height = 24;
  for (let c = 1; c <= colCount; c += 1) {
    const cell = headerRow.getCell(c);
    cell.fill = solidFill(RAMP_XLSX.obsidian);
    cell.font = {
      name: RAMP_XLSX.fontFamily,
      size: 10,
      bold: true,
      color: { argb: RAMP_XLSX.paper },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: currencySet.has(c - 1) ? 'right' : 'left',
      wrapText: true,
    };
    cell.border = {
      top: THIN_INK_EDGE,
      left: THIN_INK_EDGE,
      right: THIN_INK_EDGE,
      bottom: MEDIUM_INK_EDGE,
    };
  }

  // 4. Baris Data, Section, Subtotal, Total, dan Audit
  let zebraIndex = 0;
  for (const rowSpec of tableRows) {
    const { values, kind = 'data', percentColIndex = -1 } = rowSpec;
    const paddedValues = Array.from({ length: colCount }, (_, idx) =>
      values[idx] === undefined ? '' : values[idx]
    );
    const row = sheet.addRow(paddedValues);

    const isSection = kind === 'section';
    const isSubtotal = kind === 'subtotal';
    const isTotal = kind === 'total';
    const isAudit = kind === 'audit';

    let fillArgb = RAMP_XLSX.paper;
    if (isAudit) {
      fillArgb = RAMP_XLSX.highlighter;
    } else if (isSection || isSubtotal || isTotal) {
      fillArgb = RAMP_XLSX.bone;
    } else {
      fillArgb = zebraIndex % 2 === 0 ? RAMP_XLSX.paper : RAMP_XLSX.zebra;
      zebraIndex += 1;
    }

    const baseHeight = isTotal ? 25 : isAudit ? 24 : isSubtotal ? 23 : isSection ? 22 : 21;
    row.height = estimateWrappedRowHeight(paddedValues, colWidths, wrapColIndices, baseHeight);

    for (let c = 1; c <= colCount; c += 1) {
      const colIdx = c - 1;
      const cell = row.getCell(c);
      const isCurrency = currencySet.has(colIdx) && typeof cell.value === 'number';
      const isPercent = colIdx === percentColIndex && typeof cell.value === 'number';

      cell.fill = solidFill(fillArgb);
      cell.font = {
        name: RAMP_XLSX.fontFamily,
        size: isTotal ? 10.5 : isSection ? 9.5 : 10,
        bold: isSection || isSubtotal || isTotal || isAudit,
        color: { argb: isSection ? RAMP_XLSX.ash : RAMP_XLSX.ink },
      };

      if (isPercent) {
        cell.numFmt = RAMP_XLSX.percentFmt;
      } else if (isCurrency) {
        cell.numFmt = RAMP_XLSX.currencyFmt;
      }

      cell.alignment = {
        vertical: 'middle',
        horizontal: isCurrency || isPercent || currencySet.has(colIdx) ? 'right' : 'left',
        wrapText: wrapSet.has(colIdx) || isSection,
      };

      if (isTotal || isAudit) {
        cell.border = {
          top: THIN_INK_EDGE,
          bottom: DOUBLE_INK_EDGE,
          left: isAudit ? THIN_INK_EDGE : THIN_HAIRLINE_EDGE,
          right: isAudit ? THIN_INK_EDGE : THIN_HAIRLINE_EDGE,
        };
      } else if (isSubtotal) {
        cell.border = {
          top: THIN_INK_EDGE,
          bottom: THIN_HAIRLINE_EDGE,
          left: THIN_HAIRLINE_EDGE,
          right: THIN_HAIRLINE_EDGE,
        };
      } else {
        cell.border = {
          top: THIN_HAIRLINE_EDGE,
          bottom: THIN_HAIRLINE_EDGE,
          left: THIN_HAIRLINE_EDGE,
          right: THIN_HAIRLINE_EDGE,
        };
      }
    }
  }

  const lastTableRowNumber = sheet.rowCount;

  // Auto-filter pada baris header tabel
  sheet.autoFilter = {
    from: { row: headerRowNumber, column: 1 },
    to: { row: lastTableRowNumber, column: colCount },
  };

  // Sembunyikan gridlines bawaan + freeze header tabel agar rapi saat digulir & dicetak
  sheet.views = [
    {
      state: 'frozen',
      ySplit: headerRowNumber,
      showGridLines: false,
    },
  ];

  return sheet;
}

export function buildFinancialReportWorkbook(
  ExcelJS,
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

  const workbook = new ExcelJS.Workbook();
  workbook.creator = ownerName;
  workbook.lastModifiedBy = 'KELOLAKOSTT';
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.title = `Laporan Keuangan ${kostName}`;
  workbook.subject = `Laporan Keuangan Akrual & Arus Kas (${periodLabel})`;
  workbook.company = kostName;

  /* --------------------------------------------------------------------------
     SHEET 1: Laba Rugi (Kode Akun | Komponen | Nominal (Rp))
     -------------------------------------------------------------------------- */
  buildStyledSheet(workbook, {
    name: 'Laba Rugi',
    bannerTitle: `${kostName.toUpperCase()} : LAPORAN LABA RUGI (BASIS AKRUAL)`,
    metadataRows: [
      ['Nama Kos', `${kostName} (${kostAddress})`],
      ['Pengelola & Kontak', `${ownerName} | Telp/WA: ${kostPhone}`],
      ['Periode Laporan', periodLabel],
      ['Tanggal Ekspor', exportDate],
      ['Status Rekonsiliasi', reconciliation.badgeLabel],
    ],
    headers: ['Kode Akun', 'Komponen', 'Nominal (Rp)'],
    colWidths: [18, 50, 24],
    currencyColIndices: [2],
    wrapColIndices: [1],
    tableRows: [
      { kind: 'section', values: ['', 'PENDAPATAN AKRUAL (DIAKUI)', ''] },
      ...incomeStatement.revenues.map((r) => ({
        kind: 'data',
        values: [r.code, r.name, roundIdr(r.amount)],
      })),
      {
        kind: 'subtotal',
        values: ['', 'Total Pendapatan Akrual', roundIdr(incomeStatement.totalRevenue)],
      },
      { kind: 'section', values: ['', 'BEBAN OPERASIONAL TUNAI (AKUN 501-503)', ''] },
      ...incomeStatement.cashOperatingExpenses.map((e) => ({
        kind: 'data',
        values: [e.code, e.name, -roundIdr(e.amount)],
      })),
      {
        kind: 'subtotal',
        values: [
          '',
          'Subtotal Beban Operasional Tunai',
          -roundIdr(incomeStatement.totalCashOperatingExpenses),
        ],
      },
      { kind: 'section', values: ['', 'BEBAN NON-KAS (PENYUSUTAN ASET)', ''] },
      {
        kind: 'data',
        values: [
          '504',
          'Beban Penyusutan Aset Kos (Non-Kas)',
          -roundIdr(incomeStatement.depreciationExpense),
        ],
      },
      {
        kind: 'subtotal',
        values: ['', 'Total Beban Akrual', -roundIdr(incomeStatement.totalExpenses)],
      },
      {
        kind: 'total',
        values: ['', 'LABA (RUGI) BERSIH AKRUAL', roundIdr(incomeStatement.netIncome)],
      },
      {
        kind: 'data',
        percentColIndex: 2,
        values: [
          'RASIO',
          'Net Operating Margin (%)',
          Number(incomeStatement.operatingMarginPercent || 0) / 100,
        ],
      },
    ],
  });

  /* --------------------------------------------------------------------------
     SHEET 2: Jembatan Akrual-Kas
     (Akun Terkait | Komponen Penyesuaian | Dampak Kas (Rp) | Penjelasan)
     -------------------------------------------------------------------------- */
  buildStyledSheet(workbook, {
    name: 'Jembatan Akrual-Kas',
    bannerTitle: `${kostName.toUpperCase()} : JEMBATAN REKONSILIASI LABA AKRUAL VS KAS`,
    metadataRows: [
      ['Nama Kos', kostName],
      ['Periode Laporan', periodLabel],
      ['Tanggal Ekspor', exportDate],
      ['Status Rekonsiliasi', reconciliation.badgeLabel],
    ],
    headers: ['Akun Terkait', 'Komponen Penyesuaian', 'Dampak Kas (Rp)', 'Penjelasan'],
    colWidths: [18, 44, 24, 58],
    currencyColIndices: [2],
    wrapColIndices: [1, 3],
    tableRows: [
      {
        kind: 'subtotal',
        values: [
          'Laba Rugi',
          'Laba Bersih Akrual (Titik Awal)',
          roundIdr(accrualToCashBridge.startingAccrualNetIncome),
          'Laba berdasarkan prinsip akuntansi akrual pada periode laporan.',
        ],
      },
      ...accrualToCashBridge.adjustments.map((adj) => ({
        kind: 'data',
        values: [
          adj.accountCode,
          `(${adj.direction}) ${adj.label}`,
          roundIdr(adj.amount),
          adj.ownerExplanation,
        ],
      })),
      {
        kind: 'total',
        values: [
          '101',
          'ARUS KAS BERSIH DARI AKTIVITAS OPERASI',
          roundIdr(accrualToCashBridge.netOperatingCashFlow),
          'Hasil rekonsiliasi arus kas operasi metode tidak langsung.',
        ],
      },
      {
        kind: 'data',
        values: [
          '101',
          'Mutasi Kas Operasional Buku Besar (Akun 101)',
          roundIdr(accrualToCashBridge.actualOperatingCashDelta),
          'Mutasi aktual kas aktivitas operasi tercatat di buku besar Akun 101.',
        ],
      },
      {
        kind: 'audit',
        values: [
          'AUDIT',
          'Selisih Rekonsiliasi Jembatan (BALANCE CHECK)',
          roundIdr(accrualToCashBridge.bridgeDifference),
          accrualToCashBridge.isBridgeReconciled
            ? 'Rekonsiliasi Akrual-Kas klir (Selisih Rp 0).'
            : 'Terdapat selisih rekonsiliasi yang perlu diperiksa.',
        ],
      },
    ],
  });

  /* --------------------------------------------------------------------------
     SHEET 3: Arus Kas (Akun Lawan | Kategori Arus Kas | Nominal (Rp))
     -------------------------------------------------------------------------- */
  buildStyledSheet(workbook, {
    name: 'Arus Kas',
    bannerTitle: `${kostName.toUpperCase()} : LAPORAN ARUS KAS (METODE LANGSUNG)`,
    metadataRows: [
      ['Nama Kos', kostName],
      ['Periode Laporan', periodLabel],
      ['Tanggal Ekspor', exportDate],
      ['Status Rekonsiliasi', reconciliation.badgeLabel],
    ],
    headers: ['Akun Lawan', 'Kategori Arus Kas', 'Nominal (Rp)'],
    colWidths: [18, 52, 24],
    currencyColIndices: [2],
    wrapColIndices: [1],
    tableRows: [
      { kind: 'section', values: ['', 'ARUS KAS MASUK OPERASI', ''] },
      ...cashFlowStatement.operatingInflows.map((i) => ({
        kind: 'data',
        values: [i.code, i.label, roundIdr(i.amount)],
      })),
      {
        kind: 'subtotal',
        values: ['', 'Total Arus Kas Masuk Operasi', roundIdr(cashFlowStatement.totalOperatingInflow)],
      },
      { kind: 'section', values: ['', 'ARUS KAS KELUAR OPERASI', ''] },
      ...cashFlowStatement.operatingOutflows.map((o) => ({
        kind: 'data',
        values: [o.code, o.label, -roundIdr(o.amount)],
      })),
      {
        kind: 'subtotal',
        values: [
          '',
          'Total Arus Kas Keluar Operasi',
          -roundIdr(cashFlowStatement.totalOperatingOutflow),
        ],
      },
      {
        kind: 'total',
        values: [
          '',
          'ARUS KAS BERSIH AKTIVITAS OPERASI',
          roundIdr(cashFlowStatement.netOperatingCashFlow),
        ],
      },
      {
        kind: 'data',
        values: ['103', 'Arus Kas Bersih Aktivitas Investasi', roundIdr(cashFlowStatement.investing.net)],
      },
      {
        kind: 'data',
        values: [
          '301 / 302',
          'Arus Kas Bersih Aktivitas Pendanaan',
          roundIdr(cashFlowStatement.financing.net),
        ],
      },
      {
        kind: 'subtotal',
        values: [
          '',
          'Kenaikan / (Penurunan) Kas Bersih Periode',
          roundIdr(cashFlowStatement.netCashChange),
        ],
      },
      {
        kind: 'data',
        values: ['101', 'Saldo Kas Awal Periode', roundIdr(cashFlowStatement.openingCashBalance)],
      },
      {
        kind: 'total',
        values: ['101', 'SALDO KAS AKHIR PERIODE', roundIdr(cashFlowStatement.endingCashBalance)],
      },
      {
        kind: 'data',
        values: [
          '101',
          'Saldo Buku Besar Akun 101',
          roundIdr(cashFlowStatement.ledgerAccount101Balance),
        ],
      },
      {
        kind: 'audit',
        values: [
          'AUDIT',
          'Selisih Saldo Kas vs Buku Besar Akun 101',
          roundIdr(cashFlowStatement.cashLedgerDifference),
        ],
      },
    ],
  });

  /* --------------------------------------------------------------------------
     SHEET 4: Neraca (Kelompok | Kode Akun | Nama Akun | Nominal (Rp))
     -------------------------------------------------------------------------- */
  if (balanceSheet) {
    const assetsList = Array.isArray(balanceSheet.assets) ? balanceSheet.assets : [];
    const liabilitiesList = Array.isArray(balanceSheet.liabilities) ? balanceSheet.liabilities : [];
    const equity = balanceSheet.equity || {};

    buildStyledSheet(workbook, {
      name: 'Neraca',
      bannerTitle: `${kostName.toUpperCase()} : NERACA POSISI KEUANGAN (BALANCE SHEET)`,
      metadataRows: [
        ['Nama Kos', kostName],
        ['Tanggal Neraca', exportDate],
        ['Periode Acuan', periodLabel],
        ['Status Neraca', balanceSheet.statusLabel || '-'],
      ],
      headers: ['Kelompok', 'Kode Akun', 'Nama Akun', 'Nominal (Rp)'],
      colWidths: [22, 14, 46, 24],
      currencyColIndices: [3],
      wrapColIndices: [2],
      tableRows: [
        { kind: 'section', values: ['ASET', '', 'POSISI ASET (AKTIVA)', ''] },
        ...assetsList.map((acc) => ({
          kind: 'data',
          values: [
            'ASET',
            acc.code,
            acc.isContra ? `${acc.name} (Kontra Aset)` : acc.name,
            acc.isContra ? -roundIdr(acc.balance) : roundIdr(acc.balance),
          ],
        })),
        {
          kind: 'total',
          values: ['ASET', '', 'TOTAL ASET', roundIdr(balanceSheet.totalAssets)],
        },
        { kind: 'section', values: ['LIABILITAS', '', 'POSISI LIABILITAS (KEWAJIBAN)', ''] },
        ...liabilitiesList.map((acc) => ({
          kind: 'data',
          values: ['LIABILITAS', acc.code, acc.name, roundIdr(acc.balance)],
        })),
        {
          kind: 'subtotal',
          values: ['LIABILITAS', '', 'Subtotal Liabilitas', roundIdr(balanceSheet.totalLiabilities)],
        },
        { kind: 'section', values: ['EKUITAS', '', 'POSISI EKUITAS PEMILIK', ''] },
        {
          kind: 'data',
          values: ['EKUITAS', '301', 'Modal Pemilik', roundIdr(equity.ownerCapital)],
        },
        {
          kind: 'data',
          values: [
            'EKUITAS',
            '-',
            'Laba Bersih Periode Berjalan',
            roundIdr(equity.currentPeriodNetIncome),
          ],
        },
        {
          kind: 'data',
          values: [
            'EKUITAS',
            '302',
            'Prive Pemilik (Kontra Ekuitas)',
            -roundIdr(equity.drawings),
          ],
        },
        {
          kind: 'subtotal',
          values: ['EKUITAS', '', 'Subtotal Ekuitas Akhir', roundIdr(equity.endingEquity)],
        },
        {
          kind: 'total',
          values: [
            'LIABILITAS & EKUITAS',
            '',
            'TOTAL LIABILITAS + EKUITAS',
            roundIdr(balanceSheet.totalLiabilitiesAndEquity),
          ],
        },
        {
          kind: 'audit',
          values: [
            'AUDIT / BALANCE',
            '-',
            balanceSheet.statusLabel || 'Status Neraca',
            roundIdr(balanceSheet.difference),
          ],
        },
      ],
    });
  }

  return workbook;
}

export async function downloadFinancialReportXlsx(
  statementBundle,
  balanceSheet = null,
  kostProfile = null
) {
  const ExcelModule = await import('exceljs');
  const ExcelJS = ExcelModule.default || ExcelModule;
  const workbook = buildFinancialReportWorkbook(
    ExcelJS,
    statementBundle,
    balanceSheet,
    kostProfile
  );
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const safePeriod = String(statementBundle.periodFilter || 'ALL').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `KELOLAKOSTT_Laporan_Keuangan_${safePeriod}_${getTodayYmd()}.xlsx`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}
