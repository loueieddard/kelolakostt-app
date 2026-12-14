const prisma = require('../lib/prisma');
const { getFinancialStatements } = require('./accountingEngine');

function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * 1. ALGORITMA KESEHATAN BISNIS (`KOST-Index`) & OWNER DECISION CENTER
 * Formula PRD v1.0 (skala 0 - 100):
 *   KOST-Index = 0.30(S_okupansi) + 0.25(S_bayar) + 0.25(S_efisiensi) + 0.20(S_maintenance)
 *
 * - S_okupansi    (30%): (Kamar Terisi / Total Kamar) * 100
 * - S_bayar       (25%): (Penghuni Lunas Tepat Waktu / Total Penghuni Aktif) * 100
 * - S_efisiensi   (25%): max(0, 100 - (Total Beban Operasional / Total Pendapatan * 100))
 * - S_maintenance (20%): max(0, 100 - (Biaya Perbaikan Bulanan / Total Pendapatan * 200))
 */
async function calculateKostIndex() {
  const [rooms, activeTenants, statements] = await Promise.all([
    prisma.room.findMany({ orderBy: { roomNumber: 'asc' } }),
    prisma.tenant.findMany({
      where: { status: 'ACTIVE' },
      include: { room: true },
    }),
    getFinancialStatements(),
  ]);

  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const activeTenantsCount = activeTenants.length;
  const onTimeTenantsCount = activeTenants.filter((t) => t.isPaidOnTime).length;

  const { incomeStatement, balanceSheet, accountBalances } = statements;
  const totalRevenue = incomeStatement.totalRevenue;
  const operatingExpenses = incomeStatement.operatingExpenses; // 501 + 502 + 503
  const maintenanceExpense = accountBalances['502']?.balance || 0;
  const cashBalance = accountBalances['101']?.balance || 0;
  const receivablesBalance = accountBalances['102']?.balance || 0;
  const deferredRevenueBalance = accountBalances['202']?.balance || 0;
  const depositLiabilityBalance = accountBalances['201']?.balance || 0;

  // Skor per komponen (dengan proteksi division by zero)
  const occupancyScore =
    totalRooms > 0 ? clamp((occupiedRooms / totalRooms) * 100, 0, 100) : 0;

  const paymentTimelinessScore =
    activeTenantsCount > 0
      ? clamp((onTimeTenantsCount / activeTenantsCount) * 100, 0, 100)
      : 0;

  const operationalEfficiencyScore =
    totalRevenue > 0
      ? clamp(100 - (operatingExpenses / totalRevenue) * 100, 0, 100)
      : 0;

  const maintenanceRatioScore =
    totalRevenue > 0
      ? clamp(100 - (maintenanceExpense / totalRevenue) * 200, 0, 100)
      : 0;

  // Skor komposit berbobot
  const weightedOccupancy = occupancyScore * 0.3;
  const weightedPayment = paymentTimelinessScore * 0.25;
  const weightedEfficiency = operationalEfficiencyScore * 0.25;
  const weightedMaintenance = maintenanceRatioScore * 0.2;

  const compositeScore = round2(
    weightedOccupancy + weightedPayment + weightedEfficiency + weightedMaintenance
  );

  let grade = 'PERLU TINDAKAN SEGERA';
  let status = 'CRITICAL';
  if (compositeScore >= 85) {
    grade = 'PRIMA & OPTIMAL';
    status = 'EXCELLENT';
  } else if (compositeScore >= 70) {
    grade = 'SEHAT TERKENDALI';
    status = 'HEALTHY';
  } else if (compositeScore >= 50) {
    grade = 'WASPADA MARGIN';
    status = 'WARNING';
  }

  // Identifikasi kamar dengan biaya perbaikan tertinggi (Room-Level Unit Economics)
  const sortedByMaint = [...rooms].sort(
    (a, b) => b.totalMaintenanceCost - a.totalMaintenanceCost
  );
  const highestMaintenanceRoom =
    sortedByMaint.length > 0 && sortedByMaint[0].totalMaintenanceCost > 0
      ? {
          roomId: sortedByMaint[0].id,
          roomNumber: sortedByMaint[0].roomNumber,
          type: sortedByMaint[0].type,
          monthlyRate: sortedByMaint[0].monthlyRate,
          totalMaintenanceCost: sortedByMaint[0].totalMaintenanceCost,
          maintenanceToRatePercent:
            sortedByMaint[0].monthlyRate > 0
              ? round2(
                  (sortedByMaint[0].totalMaintenanceCost / sortedByMaint[0].monthlyRate) * 100
                )
              : 0,
        }
      : null;

  // Owner Decision Center — Rule-Based Actionable Alerts
  const decisionAlerts = [];

  // Rule 1: Kamar "Vampir" Biaya Perbaikan (> 30% dari tarif bulanan kamar)
  for (const room of rooms) {
    if (room.monthlyRate > 0 && room.totalMaintenanceCost > room.monthlyRate * 0.3) {
      const ratioPct = round2((room.totalMaintenanceCost / room.monthlyRate) * 100);
      decisionAlerts.push({
        id: `VAMPIRE_ROOM_${room.roomNumber}`,
        severity: 'HIGH',
        category: 'UNIT_ECONOMICS',
        roomNumber: room.roomNumber,
        title: `Peringatan Kamar Vampir: Unit ${room.roomNumber} (${ratioPct}% dari tarif)`,
        message: `Akumulasi biaya perbaikan kamar ${room.roomNumber} sebesar Rp ${Math.round(
          room.totalMaintenanceCost
        ).toLocaleString('id-ID')} telah melampaui ambang wajar 30% dari tarif sewa (Rp ${Math.round(
          room.monthlyRate
        ).toLocaleString('id-ID')}).`,
        recommendedAction: `Audit unit AC/pipa di kamar ${room.roomNumber} dan pertimbangkan penggantian komponen permanen daripada servis berulang.`,
      });
    }
  }

  // Rule 2: Okupansi rendah (< 70%) atau peluang kenaikan tarif (>= 80%)
  if (occupancyScore < 70) {
    decisionAlerts.push({
      id: 'LOW_OCCUPANCY_RISK',
      severity: 'MEDIUM',
      category: 'OCCUPANCY',
      title: `Okupansi Rendah (${round2(occupancyScore)}%) — Risiko Mendekati BEP`,
      message: `Saat ini hanya ${occupiedRooms} dari ${totalRooms} kamar yang terisi. Pendapatan berisiko turun di bawah biaya tetap operasional.`,
      recommendedAction:
        'Jalankan Simulator Elastisitas Tarif untuk menguji skenario promo diskon -10% atau paket termin 6 bulan.',
    });
  } else if (occupancyScore >= 80) {
    decisionAlerts.push({
      id: 'PRICING_POWER_OPPORTUNITY',
      severity: 'OPPORTUNITY',
      category: 'PRICING',
      title: `Okupansi Kuat (${round2(occupancyScore)}%) — Peluang Optimasi Tarif`,
      message: `${occupiedRooms} dari ${totalRooms} kamar terisi. Daya serap pasar menunjukkan ruang penyesuaian tarif atau upgrade unit kosong ke tipe VIP.`,
      recommendedAction:
        'Uji skenario kenaikan tarif +5% s.d. +10% atau upgrade kamar kosong di Lab Simulator untuk memantau Break-Even Occupancy.',
    });
  }

  // Rule 3: Ketepatan Pembayaran (< 100%)
  if (activeTenantsCount > 0 && onTimeTenantsCount < activeTenantsCount) {
    const lateCount = activeTenantsCount - onTimeTenantsCount;
    decisionAlerts.push({
      id: 'LATE_PAYMENT_FOLLOWUP',
      severity: 'MEDIUM',
      category: 'CASHFLOW',
      title: `${lateCount} Penghuni Terlambat Bayar`,
      message: `Skor ketepatan bayar saat ini ${round2(
        paymentTimelinessScore
      )}%. Keterlambatan menghambat arus kas operasional bulanan.`,
      recommendedAction:
        'Kirim pengingat jatuh tempo dan aktifkan skema insentif potongan ringan untuk pembayaran termin 3 atau 6 bulan.',
    });
  }

  // Rule 4: Peringatan Akrual (Dana Terkunci di 201 & 202 bukan laba bebas)
  if (deferredRevenueBalance + depositLiabilityBalance > 0) {
    decisionAlerts.push({
      id: 'ACCRUAL_CASH_GUARD',
      severity: 'INFO',
      category: 'ACCOUNTING',
      title: 'Kunci Akrual: Kas Terikat Liabilitas Deposit & Sewa di Muka',
      message: `Dari saldo kas Rp ${Math.round(cashBalance).toLocaleString(
        'id-ID'
      )}, sebesar Rp ${Math.round(
        deferredRevenueBalance + depositLiabilityBalance
      ).toLocaleString('id-ID')} merupakan kewajiban (201 Deposit & 202 Sewa Diterima di Muka).`,
      recommendedAction:
        'Jangan menarik dana kewajiban sebagai Prive; tunggu amortisasi bulanan melalui Tutup Buku untuk mengakui pendapatan riil.',
    });
  }

  return {
    kostIndex: {
      score: compositeScore,
      grade,
      status,
      formula:
        'KOST-Index = 0.30(S_okupansi) + 0.25(S_bayar) + 0.25(S_efisiensi) + 0.20(S_maintenance)',
      components: {
        occupancy: {
          weight: 0.3,
          rawScore: round2(occupancyScore),
          weightedScore: round2(weightedOccupancy),
          detail: `${occupiedRooms}/${totalRooms} kamar terisi`,
        },
        paymentTimeliness: {
          weight: 0.25,
          rawScore: round2(paymentTimelinessScore),
          weightedScore: round2(weightedPayment),
          detail: `${onTimeTenantsCount}/${activeTenantsCount} penghuni tepat waktu`,
        },
        operationalEfficiency: {
          weight: 0.25,
          rawScore: round2(operationalEfficiencyScore),
          weightedScore: round2(weightedEfficiency),
          detail: `Beban Ops Rp ${Math.round(operatingExpenses).toLocaleString(
            'id-ID'
          )} / Pendapatan Rp ${Math.round(totalRevenue).toLocaleString('id-ID')}`,
        },
        maintenanceRatio: {
          weight: 0.2,
          rawScore: round2(maintenanceRatioScore),
          weightedScore: round2(weightedMaintenance),
          detail: `Beban 502 Rp ${Math.round(maintenanceExpense).toLocaleString('id-ID')}`,
        },
      },
    },
    kpis: {
      totalRooms,
      occupiedRooms,
      availableRooms: rooms.filter((r) => r.status === 'AVAILABLE').length,
      occupancyRatePercent: round2(occupancyScore),
      cashBalance,
      receivablesBalance,
      deferredRevenueBalance,
      depositLiabilityBalance,
      totalRevenue,
      operatingExpenses,
      netIncome: incomeStatement.netIncome,
      highestMaintenanceRoom,
      balanceSheetStatus: {
        isBalanced: balanceSheet.isBalanced,
        difference: balanceSheet.difference,
        label: balanceSheet.statusLabel,
      },
    },
    decisionAlerts,
  };
}

/**
 * 2. LAB SIMULATOR KOSTNARA (`runWhatIfSimulation`)
 * READ-ONLY: Menarik baseline aktual dari database tanpa mengubah 1 baris pun di DB.
 * Mendukung 3 skenario pemodelan keuangan sesuai PRD Section 4.5:
 *   1. Elastisitas Tarif & Break-Even Occupancy
 *   2. Capital Budgeting Upgrade & Renovasi Kamar (Payback Period & ROI tahunan)
 *   3. Stress-Test Arus Kas 6 Bulan & Cash Runway
 */
async function runWhatIfSimulation(params = {}) {
  const [rooms, statements] = await Promise.all([
    prisma.room.findMany({ orderBy: { roomNumber: 'asc' } }),
    getFinancialStatements(),
  ]);

  const totalRooms = rooms.length > 0 ? rooms.length : 10;
  const currentOccupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const averageMonthlyRate =
    rooms.length > 0
      ? Math.round(rooms.reduce((sum, r) => sum + r.monthlyRate, 0) / rooms.length)
      : 850000;

  const { accountBalances, incomeStatement } = statements;
  const baselineCash = accountBalances['101']?.balance || 0;
  const baselineUtilityCost = accountBalances['501']?.balance || 1280000;
  const baselineMaintenanceCost = accountBalances['502']?.balance || 0;
  const baselineOperationalCost = accountBalances['503']?.balance || 450000;
  const baselineOperatingExpenses =
    incomeStatement.operatingExpenses > 0
      ? incomeStatement.operatingExpenses
      : baselineUtilityCost + baselineOperationalCost;

  const baselineRevenue = currentOccupiedRooms * averageMonthlyRate;
  const baselineOperatingProfit = baselineRevenue - baselineOperatingExpenses;

  // =========================================================================
  // SKENARIO 1: Elastisitas Tarif & Break-Even Occupancy
  // =========================================================================
  const tariffInput = params.tariffElasticity || {};
  const tariffChangePercent = clamp(Number(tariffInput.tariffChangePercent ?? 0), -20, 40);
  const simulatedOccupiedRooms = clamp(
    Math.round(Number(tariffInput.simulatedOccupiedRooms ?? currentOccupiedRooms)),
    0,
    totalRooms
  );
  const utilityIncreasePercent = clamp(Number(tariffInput.utilityIncreasePercent ?? 0), 0, 50);

  const simulatedAverageRate = Math.round(
    averageMonthlyRate * (1 + tariffChangePercent / 100)
  );
  const simulatedUtilityCost = Math.round(
    baselineUtilityCost * (1 + utilityIncreasePercent / 100)
  );
  const simulatedTotalOperatingCost =
    simulatedUtilityCost + baselineMaintenanceCost + baselineOperationalCost;

  const simulatedMonthlyRevenue = simulatedAverageRate * simulatedOccupiedRooms;
  const simulatedOperatingProfit = simulatedMonthlyRevenue - simulatedTotalOperatingCost;

  // Proteksi division-by-zero untuk Break-Even Occupancy
  const breakEvenRoomsExact =
    simulatedAverageRate > 0 ? round2(simulatedTotalOperatingCost / simulatedAverageRate) : null;
  const breakEvenRoomsMin =
    breakEvenRoomsExact !== null ? Math.ceil(breakEvenRoomsExact) : null;
  const breakEvenOccupancyPercent =
    breakEvenRoomsMin !== null && totalRooms > 0
      ? round2((breakEvenRoomsMin / totalRooms) * 100)
      : null;

  // Batas toleransi penurunan penghuni agar tetap tidak rugi (vs BEP) & vs profit baseline
  const safetyMarginRoomsVsBep =
    breakEvenRoomsMin !== null ? simulatedOccupiedRooms - breakEvenRoomsMin : null;

  const minRoomsToMatchBaselineProfit =
    simulatedAverageRate > 0
      ? Math.ceil((baselineOperatingProfit + simulatedTotalOperatingCost) / simulatedAverageRate)
      : null;
  const maxVacancyToleranceVsBaseline =
    minRoomsToMatchBaselineProfit !== null
      ? Math.max(0, currentOccupiedRooms - minRoomsToMatchBaselineProfit)
      : 0;

  // Data kurva untuk grafik Recharts (0 s.d. totalRooms)
  const breakEvenCurve = [];
  for (let occ = 0; occ <= totalRooms; occ++) {
    const rev = occ * simulatedAverageRate;
    const profit = rev - simulatedTotalOperatingCost;
    breakEvenCurve.push({
      occupiedRooms: occ,
      occupancyPercent: round2((occ / totalRooms) * 100),
      revenue: rev,
      operatingCost: simulatedTotalOperatingCost,
      operatingProfit: profit,
      isAboveBreakEven: profit >= 0,
    });
  }

  const tariffElasticity = {
    inputs: {
      tariffChangePercent,
      simulatedOccupiedRooms,
      utilityIncreasePercent,
    },
    outputs: {
      simulatedAverageRate,
      simulatedMonthlyRevenue,
      simulatedTotalOperatingCost,
      simulatedOperatingProfit,
      status:
        simulatedOperatingProfit > 0
          ? 'UNTUNG'
          : simulatedOperatingProfit < 0
          ? 'RUGI'
          : 'IMPAS',
      breakEvenRoomsExact,
      breakEvenRoomsMin,
      breakEvenOccupancyPercent,
      safetyMarginRoomsVsBep,
      maxVacancyToleranceVsBaseline,
      advisoryNote:
        breakEvenRoomsMin !== null && simulatedOccupiedRooms < breakEvenRoomsMin
          ? `PERINGATAN: Okupansi ${simulatedOccupiedRooms} kamar berada di bawah titik impas (${breakEvenRoomsMin} kamar). Defisit Rp ${Math.abs(
              simulatedOperatingProfit
            ).toLocaleString('id-ID')}/bulan.`
          : `AMAN: Kenaikan tarif ${tariffChangePercent}% dengan ${simulatedOccupiedRooms} kamar terisi masih memiliki bantalan ${safetyMarginRoomsVsBep} kamar di atas BEP dan toleransi penurunan ${maxVacancyToleranceVsBaseline} penghuni untuk mempertahankan laba baseline.`,
    },
    breakEvenCurve,
  };

  // =========================================================================
  // SKENARIO 2: Capital Budgeting Upgrade & Renovasi Kamar (Division-by-Zero Safe)
  // =========================================================================
  const upgradeInput = params.roomUpgrade || {};
  const upgradeRoomCount = Math.max(0, Math.round(Number(upgradeInput.upgradeRoomCount ?? 2)));
  const renovationCostPerRoom = Math.max(
    0,
    Math.round(Number(upgradeInput.renovationCostPerRoom ?? 4500000))
  );
  const rateIncreasePerRoom = Math.max(
    0,
    Math.round(Number(upgradeInput.rateIncreasePerRoom ?? 300000))
  );
  const extraMonthlyUtilityPerRoom = Math.max(
    0,
    Math.round(Number(upgradeInput.extraMonthlyUtilityPerRoom ?? 75000))
  );

  const totalInvestment = upgradeRoomCount * renovationCostPerRoom;
  const netMonthlyGainPerRoom = rateIncreasePerRoom - extraMonthlyUtilityPerRoom;
  const additionalMonthlyNetProfit = upgradeRoomCount * netMonthlyGainPerRoom;
  const additionalAnnualNetProfit = additionalMonthlyNetProfit * 12;

  let paybackPeriodMonths = null;
  let annualRoiPercent = null;
  let feasibility = 'NOT_FEASIBLE';
  let capitalAdvisory = '';

  if (upgradeRoomCount === 0 || totalInvestment === 0) {
    paybackPeriodMonths = 0;
    annualRoiPercent = 0;
    feasibility = 'NO_INVESTMENT';
    capitalAdvisory = 'Tidak ada kamar atau modal renovasi yang disimulasikan.';
  } else if (additionalMonthlyNetProfit <= 0) {
    // Proteksi division by zero / net gain negatif
    paybackPeriodMonths = null;
    annualRoiPercent = round2((additionalAnnualNetProfit / totalInvestment) * 100);
    feasibility = 'NOT_FEASIBLE';
    capitalAdvisory =
      'TIDAK LAYAK: Tambahan beban listrik/utilitas menyamai atau melebihi kenaikan tarif sewa sehingga modal renovasi tidak pernah kembali.';
  } else {
    paybackPeriodMonths = round2(totalInvestment / additionalMonthlyNetProfit);
    annualRoiPercent = round2((additionalAnnualNetProfit / totalInvestment) * 100);
    if (paybackPeriodMonths <= 18) {
      feasibility = 'HIGHLY_FEASIBLE';
      capitalAdvisory = `SANGAT LAYAK: Modal Rp ${totalInvestment.toLocaleString(
        'id-ID'
      )} kembali dalam ${paybackPeriodMonths} bulan dengan ROI tahunan ${annualRoiPercent}%.`;
    } else if (paybackPeriodMonths <= 36) {
      feasibility = 'MODERATE';
      capitalAdvisory = `CUKUP LAYAK: Payback Period ${paybackPeriodMonths} bulan (ROI ${annualRoiPercent}%/tahun). Pastikan tingkat hunian kamar VIP terjaga.`;
    } else {
      feasibility = 'LONG_PAYBACK';
      capitalAdvisory = `PAYBACK PANJANG: Modal baru kembali dalam ${paybackPeriodMonths} bulan. Pertimbangkan menekan biaya renovasi per kamar atau menaikkan selisih tarif VIP.`;
    }
  }

  const roomUpgrade = {
    inputs: {
      upgradeRoomCount,
      renovationCostPerRoom,
      rateIncreasePerRoom,
      extraMonthlyUtilityPerRoom,
    },
    outputs: {
      totalInvestment,
      netMonthlyGainPerRoom,
      additionalMonthlyNetProfit,
      additionalAnnualNetProfit,
      paybackPeriodMonths,
      annualRoiPercent,
      feasibility,
      advisoryNote: capitalAdvisory,
    },
  };

  // =========================================================================
  // SKENARIO 3: Stress-Test Arus Kas 6 Bulan & Cash Runway
  // =========================================================================
  const stressInput = params.cashStressTest || {};
  const crisisOccupancyRate = clamp(Number(stressInput.crisisOccupancyRate ?? 50), 0, 100);
  const unexpectedCapex = Math.max(0, Math.round(Number(stressInput.unexpectedCapex ?? 5000000)));
  const capexMonth = clamp(Math.round(Number(stressInput.capexMonth ?? 2)), 1, 6);
  const projectionMonths = clamp(Math.round(Number(stressInput.months ?? 6)), 1, 12);

  const crisisOccupiedRooms = Math.round((totalRooms * crisisOccupancyRate) / 100);
  const monthlyCrisisInflow = crisisOccupiedRooms * averageMonthlyRate;
  const monthlyRecurringOutflow = baselineOperatingExpenses;
  const monthlyRecurringNetCashflow = monthlyCrisisInflow - monthlyRecurringOutflow;

  let runningCash = baselineCash;
  let lowestCashBalance = baselineCash;
  let firstNegativeMonth = null;
  const projections = [];

  for (let m = 1; m <= projectionMonths; m++) {
    const capexThisMonth = m === capexMonth ? unexpectedCapex : 0;
    const totalOutflow = monthlyRecurringOutflow + capexThisMonth;
    const netCashflow = monthlyCrisisInflow - totalOutflow;
    const openingCash = runningCash;
    runningCash = openingCash + netCashflow;

    if (runningCash < lowestCashBalance) {
      lowestCashBalance = runningCash;
    }
    if (runningCash < 0 && firstNegativeMonth === null) {
      firstNegativeMonth = m;
    }

    projections.push({
      month: m,
      label: `Bulan ke-${m}`,
      openingCash,
      cashInflow: monthlyCrisisInflow,
      operatingOutflow: monthlyRecurringOutflow,
      unexpectedCapex: capexThisMonth,
      netCashflow,
      endingCash: runningCash,
      isDeficitCash: runningCash < 0,
    });
  }

  // Hitung Cash Runway (proteksi division by zero saat cashflow >= 0)
  const monthlyBurnRate =
    monthlyRecurringNetCashflow < 0 ? Math.abs(monthlyRecurringNetCashflow) : 0;
  const cashAfterCapex = Math.max(0, baselineCash - unexpectedCapex);
  const cashRunwayMonths =
    monthlyBurnRate > 0 ? round2(cashAfterCapex / monthlyBurnRate) : null;

  const cashStressTest = {
    inputs: {
      crisisOccupancyRate,
      crisisOccupiedRooms,
      unexpectedCapex,
      capexMonth,
      projectionMonths,
    },
    outputs: {
      startingCashBalance: baselineCash,
      monthlyCrisisInflow,
      monthlyRecurringOutflow,
      monthlyRecurringNetCashflow,
      monthlyBurnRate,
      endingCashAfterPeriod: runningCash,
      lowestCashBalance,
      hasCashShortfall: firstNegativeMonth !== null,
      firstNegativeMonth,
      cashRunwayMonths,
      cashRunwayLabel:
        monthlyBurnRate === 0
          ? 'AMAN (ARUS KAS OPERASIONAL POSITIF)'
          : `${cashRunwayMonths} Bulan`,
      advisoryNote:
        firstNegativeMonth !== null
          ? `BAHAYA LIKUIDITAS: Kas diproyeksikan defisit mulai Bulan ke-${firstNegativeMonth}. Siapkan dana cadangan minimal Rp ${Math.abs(
              lowestCashBalance
            ).toLocaleString('id-ID')}.`
          : `TERKENDALI: Saldo kas tetap positif selama ${projectionMonths} bulan krisis (titik terendah Rp ${lowestCashBalance.toLocaleString(
              'id-ID'
            )}).`,
    },
    projections,
  };

  return {
    readOnlyConfirmed: true,
    generatedAt: new Date().toISOString(),
    baseline: {
      totalRooms,
      currentOccupiedRooms,
      averageMonthlyRate,
      baselineCash,
      baselineOperatingExpenses,
      baselineRevenue,
      baselineOperatingProfit,
    },
    scenarios: {
      tariffElasticity,
      roomUpgrade,
      cashStressTest,
    },
  };
}

module.exports = {
  calculateKostIndex,
  runWhatIfSimulation,
};
