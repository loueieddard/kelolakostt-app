const prisma = require('../lib/prisma');

/**
 * Custom domain error for accounting & business rule violations.
 */
class AccountingError extends Error {
  constructor(message, statusCode = 400, code = 'ACCOUNTING_ERROR', details = null) {
    super(message);
    this.name = 'AccountingError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * 14 Akun Standar Chart of Accounts (CoA) sesuai PRD KOSTNARA v1.0.
 */
const STANDARD_COA = [
  { code: '101', name: 'Kas', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '102', name: 'Piutang Sewa Penghuni', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '103', name: 'Bangunan & Furnitur Kos', type: 'ASSET', normalBalance: 'DEBIT' },
  { code: '104', name: 'Akumulasi Penyusutan Aset Kos', type: 'ASSET', normalBalance: 'CREDIT' },
  { code: '201', name: 'Utang Deposit Penghuni', type: 'LIABILITY', normalBalance: 'CREDIT' },
  { code: '202', name: 'Pendapatan Sewa Diterima di Muka', type: 'LIABILITY', normalBalance: 'CREDIT' },
  { code: '301', name: 'Modal Pemilik', type: 'EQUITY', normalBalance: 'CREDIT' },
  { code: '302', name: 'Prive', type: 'EQUITY', normalBalance: 'DEBIT' },
  { code: '401', name: 'Pendapatan Sewa Kamar', type: 'REVENUE', normalBalance: 'CREDIT' },
  { code: '402', name: 'Pendapatan Denda & Utilitas', type: 'REVENUE', normalBalance: 'CREDIT' },
  { code: '501', name: 'Beban Listrik, Air & Internet', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '502', name: 'Beban Perbaikan & Maintenance Kamar', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '503', name: 'Beban Kebersihan & Operasional', type: 'EXPENSE', normalBalance: 'DEBIT' },
  { code: '504', name: 'Beban Penyusutan Aset Kos', type: 'EXPENSE', normalBalance: 'DEBIT' },
];

const EXPENSE_CATEGORY_TO_COA = {
  UTILITY: '501',
  MAINTENANCE: '502',
  OPERATIONAL: '503',
};

function roundIdr(value) {
  return Math.round(Number(value || 0));
}

/**
 * Core Double-Entry Journal Creator.
 * MUST be executed inside an active Prisma transaction (`tx`) to guarantee ACID atomicity.
 * Strictly enforces: SUM(Debit) === SUM(Credit) && SUM(Debit) > 0.
 */
async function postBalancedJournal(tx, { date = new Date(), description, referenceType, lines }) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new AccountingError(
      'Ayat jurnal wajib memiliki minimal 2 baris (Debit dan Kredit).',
      400,
      'INVALID_JOURNAL_LINES'
    );
  }

  let totalDebit = 0;
  let totalCredit = 0;

  const normalizedLines = lines.map((line) => {
    const debit = roundIdr(line.debit);
    const credit = roundIdr(line.credit);

    if (debit < 0 || credit < 0) {
      throw new AccountingError(
        `Nominal Debit/Kredit pada akun ${line.accountCode} tidak boleh negatif.`,
        400,
        'NEGATIVE_JOURNAL_AMOUNT'
      );
    }

    if (debit > 0 && credit > 0) {
      throw new AccountingError(
        `Baris jurnal akun ${line.accountCode} tidak boleh memiliki Debit dan Kredit secara bersamaan.`,
        400,
        'BOTH_SIDES_POPULATED'
      );
    }

    if (debit === 0 && credit === 0) {
      throw new AccountingError(
        `Baris jurnal akun ${line.accountCode} tidak boleh bernilai nol pada kedua sisi.`,
        400,
        'ZERO_JOURNAL_LINE'
      );
    }

    totalDebit += debit;
    totalCredit += credit;

    return {
      accountCode: String(line.accountCode),
      debit,
      credit,
    };
  });

  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new AccountingError(
      `Jurnal tidak seimbang! Total Debit (${totalDebit}) !== Total Kredit (${totalCredit}). Transaksi dibatalkan (ROLLBACK).`,
      400,
      'UNBALANCED_JOURNAL',
      { totalDebit, totalCredit, difference: totalDebit - totalCredit }
    );
  }

  return tx.journalHeader.create({
    data: {
      date: date instanceof Date ? date : new Date(date),
      description,
      referenceType,
      lines: {
        create: normalizedLines,
      },
    },
    include: {
      lines: {
        include: {
          account: true,
        },
      },
    },
  });
}

/**
 * Helper internal: menghitung saldo bersih akun tertentu dalam transaksi saat ini.
 */
async function getAccountNetCreditBalance(tx, accountCode) {
  const agg = await tx.journalLine.aggregate({
    where: { accountCode },
    _sum: { debit: true, credit: true },
  });
  return roundIdr((agg._sum.credit || 0) - (agg._sum.debit || 0));
}

/**
 * 1. PROCESS CHECK-IN (ACID Transaction)
 * - depositAmount > 0  -> Debit 101 Kas / Kredit 201 Utang Deposit Penghuni
 * - durationMonths = 1 -> Debit 101 Kas / Kredit 401 Pendapatan Sewa Kamar
 * - durationMonths > 1 -> Debit 101 Kas / Kredit 202 Pendapatan Sewa Diterima di Muka
 */
async function processCheckIn(data) {
  const {
    name,
    phone,
    roomId,
    durationMonths = 1,
    depositAmount = 0,
    checkInDate = new Date(),
    isPaidOnTime = true,
  } = data;

  const cleanDuration = Math.floor(Number(durationMonths));
  const cleanDeposit = roundIdr(depositAmount);

  if (cleanDuration < 1) {
    throw new AccountingError('Durasi sewa minimal 1 bulan.', 400, 'INVALID_DURATION');
  }
  if (cleanDeposit < 0) {
    throw new AccountingError('Nominal deposit tidak boleh negatif.', 400, 'INVALID_DEPOSIT');
  }

  return prisma.$transaction(async (tx) => {
    const room = await tx.room.findUnique({ where: { id: Number(roomId) } });
    if (!room) {
      throw new AccountingError(`Kamar dengan ID ${roomId} tidak ditemukan.`, 404, 'ROOM_NOT_FOUND');
    }
    if (room.status !== 'AVAILABLE') {
      throw new AccountingError(
        `Kamar ${room.roomNumber} saat ini berstatus ${room.status} dan tidak tersedia untuk check-in.`,
        409,
        'ROOM_NOT_AVAILABLE'
      );
    }

    const monthlyRate = roundIdr(room.monthlyRate);
    const totalRentAmount = roundIdr(monthlyRate * cleanDuration);
    const prepaidMonthsRemaining = cleanDuration > 1 ? cleanDuration : 0;

    const tenant = await tx.tenant.create({
      data: {
        name: name.trim(),
        phone: phone.trim(),
        roomId: room.id,
        checkInDate: new Date(checkInDate),
        prepaidMonthsRemaining,
        depositHeld: cleanDeposit,
        status: 'ACTIVE',
        isPaidOnTime: Boolean(isPaidOnTime),
      },
      include: { room: true },
    });

    const updatedRoom = await tx.room.update({
      where: { id: room.id },
      data: { status: 'OCCUPIED' },
    });

    const journals = [];

    // Jurnal Penerimaan Sewa (Akrual vs Bulanan)
    if (cleanDuration === 1) {
      const rentJournal = await postBalancedJournal(tx, {
        date: checkInDate,
        description: `Check-In ${tenant.name} (${room.roomNumber}) — Sewa Bulanan (1 Bulan)`,
        referenceType: 'CHECKIN',
        lines: [
          { accountCode: '101', debit: totalRentAmount, credit: 0 },
          { accountCode: '401', debit: 0, credit: totalRentAmount },
        ],
      });
      journals.push(rentJournal);
    } else {
      const prepaidJournal = await postBalancedJournal(tx, {
        date: checkInDate,
        description: `Check-In ${tenant.name} (${room.roomNumber}) — Sewa Dibayar di Muka (${cleanDuration} Bulan)`,
        referenceType: 'CHECKIN',
        lines: [
          { accountCode: '101', debit: totalRentAmount, credit: 0 },
          { accountCode: '202', debit: 0, credit: totalRentAmount },
        ],
      });
      journals.push(prepaidJournal);
    }

    // Jurnal Penerimaan Uang Jaminan (Deposit)
    if (cleanDeposit > 0) {
      const depositJournal = await postBalancedJournal(tx, {
        date: checkInDate,
        description: `Penerimaan Uang Deposit ${tenant.name} (${room.roomNumber})`,
        referenceType: 'CHECKIN',
        lines: [
          { accountCode: '101', debit: cleanDeposit, credit: 0 },
          { accountCode: '201', debit: 0, credit: cleanDeposit },
        ],
      });
      journals.push(depositJournal);
    }

    return {
      tenant,
      room: updatedRoom,
      accountingSummary: {
        monthlyRate,
        durationMonths: cleanDuration,
        totalRentAmount,
        depositAmount: cleanDeposit,
        totalCashReceived: totalRentAmount + cleanDeposit,
        revenueRecognition: cleanDuration === 1 ? '401_IMMEDIATE_REVENUE' : '202_DEFERRED_LIABILITY',
      },
      journals,
    };
  });
}

/**
 * 2. PROCESS CHECK-OUT & DEPOSIT RECONCILIATION (ACID Transaction)
 * - Debit 201 Utang Deposit Penghuni (depositHeld)
 * - Kredit 101 Kas (netRefund = depositHeld - damageDeduction)
 * - Kredit 402 Pendapatan Denda & Utilitas (damageDeduction)
 */
async function processCheckOut(tenantId, damageDeduction = 0, note = '') {
  const cleanDeduction = roundIdr(damageDeduction);
  if (cleanDeduction < 0) {
    throw new AccountingError('Potongan kerusakan tidak boleh negatif.', 400, 'INVALID_DEDUCTION');
  }

  return prisma.$transaction(async (tx) => {
    const tenant = await tx.tenant.findUnique({
      where: { id: Number(tenantId) },
      include: { room: true },
    });

    if (!tenant) {
      throw new AccountingError(`Penghuni dengan ID ${tenantId} tidak ditemukan.`, 404, 'TENANT_NOT_FOUND');
    }
    if (tenant.status !== 'ACTIVE') {
      throw new AccountingError(
        `Penghuni ${tenant.name} sudah berstatus ${tenant.status}.`,
        409,
        'TENANT_ALREADY_CHECKED_OUT'
      );
    }

    const depositHeld = roundIdr(tenant.depositHeld);
    if (cleanDeduction > depositHeld) {
      throw new AccountingError(
        `Potongan kerusakan (Rp ${cleanDeduction.toLocaleString('id-ID')}) melebihi deposit ditahan (Rp ${depositHeld.toLocaleString('id-ID')}).`,
        400,
        'DEDUCTION_EXCEEDS_DEPOSIT'
      );
    }

    const netRefund = depositHeld - cleanDeduction;
    let journal = null;

    if (depositHeld > 0) {
      const lines = [{ accountCode: '201', debit: depositHeld, credit: 0 }];
      if (netRefund > 0) {
        lines.push({ accountCode: '101', debit: 0, credit: netRefund });
      }
      if (cleanDeduction > 0) {
        lines.push({ accountCode: '402', debit: 0, credit: cleanDeduction });
      }

      const descSuffix = note ? ` — ${note}` : '';
      journal = await postBalancedJournal(tx, {
        date: new Date(),
        description: `Check-Out & Rekonsiliasi Deposit ${tenant.name} (${tenant.room.roomNumber})${descSuffix}`,
        referenceType: 'CHECKOUT',
        lines,
      });
    }

    const updatedTenant = await tx.tenant.update({
      where: { id: tenant.id },
      data: {
        status: 'CHECKED_OUT',
        checkOutDate: new Date(),
        depositHeld: 0,
        prepaidMonthsRemaining: 0,
      },
    });

    const updatedRoom = await tx.room.update({
      where: { id: tenant.roomId },
      data: { status: 'AVAILABLE' },
    });

    return {
      tenant: updatedTenant,
      room: updatedRoom,
      reconciliation: {
        depositHeld,
        damageDeduction: cleanDeduction,
        netRefund,
      },
      journal,
    };
  });
}

/**
 * 3. RECORD EXPENSE & FAIR BILL SPLIT (ACID Transaction)
 * - Debit 501 / 502 / 503 | Kredit 101 Kas
 * - Jika MAINTENANCE + roomId -> akumulasi ke Room.totalMaintenanceCost
 * - Jika UTILITY -> otomatis hitung Fair Bill Split dibagi seluruh penghuni aktif
 */
async function recordExpense(data) {
  const { category, roomId = null, description, amount, date = new Date() } = data;
  const cleanAmount = roundIdr(amount);

  const accountCode = EXPENSE_CATEGORY_TO_COA[category];
  if (!accountCode) {
    throw new AccountingError(
      `Kategori pengeluaran '${category}' tidak valid. Gunakan UTILITY, MAINTENANCE, atau OPERATIONAL.`,
      400,
      'INVALID_EXPENSE_CATEGORY'
    );
  }
  if (cleanAmount <= 0) {
    throw new AccountingError('Nominal pengeluaran harus lebih besar dari Rp 0.', 400, 'INVALID_AMOUNT');
  }

  return prisma.$transaction(async (tx) => {
    let targetRoom = null;

    if (roomId !== null && roomId !== undefined) {
      targetRoom = await tx.room.findUnique({ where: { id: Number(roomId) } });
      if (!targetRoom) {
        throw new AccountingError(`Kamar dengan ID ${roomId} tidak ditemukan.`, 404, 'ROOM_NOT_FOUND');
      }
    }

    const expense = await tx.expense.create({
      data: {
        date: new Date(date),
        category,
        roomId: targetRoom ? targetRoom.id : null,
        description: description.trim(),
        amount: cleanAmount,
      },
      include: { room: true },
    });

    if (category === 'MAINTENANCE' && targetRoom) {
      targetRoom = await tx.room.update({
        where: { id: targetRoom.id },
        data: {
          totalMaintenanceCost: {
            increment: cleanAmount,
          },
        },
      });
    }

    const roomTag = targetRoom ? ` [${targetRoom.roomNumber}]` : '';
    const journal = await postBalancedJournal(tx, {
      date,
      description: `Beban ${category}${roomTag}: ${description.trim()}`,
      referenceType: 'EXPENSE',
      lines: [
        { accountCode, debit: cleanAmount, credit: 0 },
        { accountCode: '101', debit: 0, credit: cleanAmount },
      ],
    });

    // Hitung Fair Bill Split untuk utilitas bersama
    let fairBillSplit = null;
    if (category === 'UTILITY') {
      const activeTenants = await tx.tenant.findMany({
        where: { status: 'ACTIVE' },
        include: { room: true },
      });
      const activeCount = activeTenants.length;
      const sharePerTenant = activeCount > 0 ? roundIdr(cleanAmount / activeCount) : 0;

      fairBillSplit = {
        totalUtilityAmount: cleanAmount,
        activeTenantsCount: activeCount,
        fairSharePerTenant: sharePerTenant,
        breakdown: activeTenants.map((t) => ({
          tenantId: t.id,
          tenantName: t.name,
          roomNumber: t.room.roomNumber,
          amountDue: sharePerTenant,
        })),
      };
    }

    return {
      expense,
      updatedRoom: targetRoom,
      journal,
      fairBillSplit,
    };
  });
}

/**
 * 4. RUN MONTHLY CLOSING & AMORTIZATION (ACID Transaction)
 * - Memindai penghuni ACTIVE dengan prepaidMonthsRemaining > 0:
 *   Debit 202 Pendapatan Sewa Diterima di Muka / Kredit 401 Pendapatan Sewa Kamar
 *   Mengurangi prepaidMonthsRemaining sebanyak 1.
 * - Mencatat beban penyusutan bulanan:
 *   Debit 504 Beban Penyusutan Aset Kos / Kredit 104 Akumulasi Penyusutan Aset Kos
 */
async function runMonthlyClosing(depreciationAmount = 1000000, closingDate = new Date()) {
  const cleanDepr = roundIdr(depreciationAmount);
  if (cleanDepr < 0) {
    throw new AccountingError('Nominal penyusutan bulanan tidak boleh negatif.', 400, 'INVALID_DEPRECIATION');
  }

  return prisma.$transaction(async (tx) => {
    const prepaidTenants = await tx.tenant.findMany({
      where: {
        status: 'ACTIVE',
        prepaidMonthsRemaining: { gt: 0 },
      },
      include: { room: true },
    });

    const availableDeferredBalance = await getAccountNetCreditBalance(tx, '202');
    let totalAmortized = 0;
    const amortizedDetails = [];

    for (const tenant of prepaidTenants) {
      const monthlyRate = roundIdr(tenant.room.monthlyRate);
      if (totalAmortized + monthlyRate <= availableDeferredBalance) {
        totalAmortized += monthlyRate;
        const remainingAfter = tenant.prepaidMonthsRemaining - 1;

        await tx.tenant.update({
          where: { id: tenant.id },
          data: { prepaidMonthsRemaining: remainingAfter },
        });

        amortizedDetails.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          roomNumber: tenant.room.roomNumber,
          amortizedAmount: monthlyRate,
          prepaidMonthsRemainingAfter: remainingAfter,
        });
      }
    }

    const journals = [];

    // Jurnal 1: Amortisasi Sewa Diterima di Muka (202 -> 401)
    if (totalAmortized > 0) {
      const roomList = amortizedDetails.map((d) => d.roomNumber).join(', ');
      const amortJournal = await postBalancedJournal(tx, {
        date: closingDate,
        description: `Tutup Buku — Amortisasi Sewa 1 Bulan (${amortizedDetails.length} kamar: ${roomList})`,
        referenceType: 'CLOSING',
        lines: [
          { accountCode: '202', debit: totalAmortized, credit: 0 },
          { accountCode: '401', debit: 0, credit: totalAmortized },
        ],
      });
      journals.push(amortJournal);
    }

    // Jurnal 2: Penyusutan Aset Kos Bulanan (504 -> 104)
    if (cleanDepr > 0) {
      const deprJournal = await postBalancedJournal(tx, {
        date: closingDate,
        description: 'Tutup Buku — Beban Penyusutan Bangunan & Furnitur Kos Bulanan',
        referenceType: 'CLOSING',
        lines: [
          { accountCode: '504', debit: cleanDepr, credit: 0 },
          { accountCode: '104', debit: 0, credit: cleanDepr },
        ],
      });
      journals.push(deprJournal);
    }

    return {
      closingDate: new Date(closingDate),
      amortizedTenantsCount: amortizedDetails.length,
      totalAmortizedAmount: totalAmortized,
      depreciationAmount: cleanDepr,
      amortizedDetails,
      journals,
    };
  });
}

/**
 * 5. GET FINANCIAL STATEMENTS (Single Source of Truth dari JournalLine)
 * Menghasilkan:
 * - generalJournal (Jurnal Umum)
 * - trialBalance (Neraca Saldo per 14 Akun CoA)
 * - incomeStatement (Laporan Laba Rugi)
 * - equityStatement (Laporan Perubahan Ekuitas)
 * - balanceSheet (Neraca dengan isBalanced & difference)
 */
async function getFinancialStatements() {
  const [accounts, journals, groupedLines] = await Promise.all([
    prisma.account.findMany({ orderBy: { code: 'asc' } }),
    prisma.journalHeader.findMany({
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      include: {
        lines: {
          include: { account: true },
          orderBy: { id: 'asc' },
        },
      },
    }),
    prisma.journalLine.groupBy({
      by: ['accountCode'],
      _sum: { debit: true, credit: true },
    }),
  ]);

  const sumByCode = new Map();
  for (const row of groupedLines) {
    sumByCode.set(row.accountCode, {
      debit: roundIdr(row._sum.debit || 0),
      credit: roundIdr(row._sum.credit || 0),
    });
  }

  const accountBalances = {};
  const trialBalance = accounts.map((acc) => {
    const sums = sumByCode.get(acc.code) || { debit: 0, credit: 0 };
    const normalSideBalance =
      acc.normalBalance === 'DEBIT'
        ? sums.debit - sums.credit
        : sums.credit - sums.debit;

    const entry = {
      code: acc.code,
      name: acc.name,
      type: acc.type,
      normalBalance: acc.normalBalance,
      totalDebit: sums.debit,
      totalCredit: sums.credit,
      balance: normalSideBalance,
    };

    accountBalances[acc.code] = entry;
    return entry;
  });

  // 1. Income Statement (Laporan Laba Rugi)
  const revenueAccounts = trialBalance.filter((a) => a.type === 'REVENUE');
  const expenseAccounts = trialBalance.filter((a) => a.type === 'EXPENSE');

  const totalRevenue = revenueAccounts.reduce((acc, a) => acc + a.balance, 0);
  const totalExpenses = expenseAccounts.reduce((acc, a) => acc + a.balance, 0);
  const operatingExpenses = ['501', '502', '503'].reduce(
    (sum, code) => sum + (accountBalances[code]?.balance || 0),
    0
  );
  const depreciationExpense = accountBalances['504']?.balance || 0;
  const netIncome = totalRevenue - totalExpenses;

  // 2. Statement of Owner's Equity (Laporan Perubahan Ekuitas)
  const ownerCapital = accountBalances['301']?.balance || 0;
  const ownerDrawings = accountBalances['302']?.balance || 0;
  const endingEquity = ownerCapital + netIncome - ownerDrawings;

  // 3. Balance Sheet (Neraca — Akun Kontra 104 Mengurangi Total Aset)
  const assetAccounts = trialBalance
    .filter((a) => a.type === 'ASSET')
    .map((a) => ({
      ...a,
      isContra: a.normalBalance === 'CREDIT',
      netImpact: a.normalBalance === 'DEBIT' ? a.balance : -a.balance,
    }));

  const liabilityAccounts = trialBalance.filter((a) => a.type === 'LIABILITY');

  const totalAssets = assetAccounts.reduce((acc, a) => acc + a.netImpact, 0);
  const totalLiabilities = liabilityAccounts.reduce((acc, a) => acc + a.balance, 0);
  const totalLiabilitiesAndEquity = totalLiabilities + endingEquity;
  const difference = roundIdr(totalAssets - totalLiabilitiesAndEquity);
  const isBalanced = difference === 0;

  // Format General Journal
  const generalJournal = journals.map((j) => {
    const totalDebit = j.lines.reduce((sum, l) => sum + roundIdr(l.debit), 0);
    const totalCredit = j.lines.reduce((sum, l) => sum + roundIdr(l.credit), 0);
    return {
      id: j.id,
      date: j.date,
      description: j.description,
      referenceType: j.referenceType,
      createdAt: j.createdAt,
      totalDebit,
      totalCredit,
      isBalanced: totalDebit === totalCredit,
      lines: j.lines.map((l) => ({
        id: l.id,
        accountCode: l.accountCode,
        accountName: l.account.name,
        debit: roundIdr(l.debit),
        credit: roundIdr(l.credit),
      })),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    accountBalances,
    trialBalance,
    generalJournal,
    incomeStatement: {
      revenues: revenueAccounts,
      totalRevenue,
      expenses: expenseAccounts,
      operatingExpenses,
      depreciationExpense,
      totalExpenses,
      netIncome,
    },
    equityStatement: {
      openingCapital: ownerCapital,
      netIncome,
      drawings: ownerDrawings,
      endingEquity,
    },
    balanceSheet: {
      assets: assetAccounts,
      totalAssets,
      liabilities: liabilityAccounts,
      totalLiabilities,
      equity: {
        ownerCapital,
        drawings: ownerDrawings,
        currentPeriodNetIncome: netIncome,
        endingEquity,
      },
      totalLiabilitiesAndEquity,
      isBalanced,
      difference,
      statusLabel: isBalanced ? 'NERACA SEIMBANG (BALANCE)' : 'NERACA TIDAK SEIMBANG',
    },
  };
}

module.exports = {
  AccountingError,
  STANDARD_COA,
  EXPENSE_CATEGORY_TO_COA,
  postBalancedJournal,
  processCheckIn,
  processCheckOut,
  recordExpense,
  runMonthlyClosing,
  getFinancialStatements,
};
