/**
 * KOSTNARA — Standalone Client-Side Accrual Accounting & Financial Intelligence Engine
 * 100% pure in-memory + localStorage engine (no external backend required).
 * Enforces ACID-like atomic state transitions and SUM(Debit) === SUM(Credit).
 */

export const STORAGE_KEY = 'kostnara_standalone_v1';

export const STANDARD_COA = [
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

const COA_MAP = Object.fromEntries(STANDARD_COA.map((a) => [a.code, a]));

function roundIdr(value) {
  return Math.round(Number(value || 0));
}

function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

function nextId(list) {
  if (!Array.isArray(list) || list.length === 0) return 1;
  return Math.max(...list.map((item) => Number(item.id) || 0)) + 1;
}

/**
 * Validasi ketat jurnal ganda: SUM(Debit) === SUM(Credit) && SUM(Debit) > 0
 */
function appendBalancedJournal(draft, { date = new Date().toISOString(), description, referenceType, lines }) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new Error('Ayat jurnal wajib memiliki minimal 2 baris (Debit dan Kredit).');
  }

  let totalDebit = 0;
  let totalCredit = 0;
  let lineCounter = 1;

  const normalizedLines = lines.map((line) => {
    const debit = roundIdr(line.debit);
    const credit = roundIdr(line.credit);

    if (debit < 0 || credit < 0) {
      throw new Error(`Nominal Debit/Kredit akun ${line.accountCode} tidak boleh negatif.`);
    }
    if ((debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
      throw new Error(`Baris jurnal akun ${line.accountCode} harus mengisi tepat satu sisi Debit atau Kredit.`);
    }
    const acc = COA_MAP[String(line.accountCode)];
    if (!acc) {
      throw new Error(`Kode akun CoA '${line.accountCode}' tidak terdaftar.`);
    }

    totalDebit += debit;
    totalCredit += credit;

    return {
      id: lineCounter++,
      accountCode: acc.code,
      accountName: acc.name,
      debit,
      credit,
    };
  });

  if (totalDebit <= 0 || totalDebit !== totalCredit) {
    throw new Error(
      `Jurnal tidak seimbang! Total Debit (${totalDebit}) !== Total Kredit (${totalCredit}).`
    );
  }

  const journal = {
    id: nextId(draft.journals),
    date: typeof date === 'string' ? date : new Date(date).toISOString(),
    description,
    referenceType,
    createdAt: new Date().toISOString(),
    totalDebit,
    totalCredit,
    isBalanced: true,
    lines: normalizedLines,
  };

  draft.journals.push(journal);
  return journal;
}

function getNetCreditBalance(journals, accountCode) {
  let debit = 0;
  let credit = 0;
  for (const j of journals) {
    for (const l of j.lines) {
      if (l.accountCode === accountCode) {
        debit += roundIdr(l.debit);
        credit += roundIdr(l.credit);
      }
    }
  }
  return roundIdr(credit - debit);
}

/* ============================================================================
   CORE MUTATIONS (Immutable Draft -> Atomic Commit -> localStorage)
   ============================================================================ */

export function applyCheckIn(currentState, data) {
  const draft = cloneState(currentState);
  const {
    name,
    phone,
    roomId,
    durationMonths = 1,
    depositAmount = 0,
    checkInDate = new Date().toISOString(),
    isPaidOnTime = true,
  } = data;

  const cleanName = String(name || '').trim();
  const cleanPhone = String(phone || '').trim();
  const cleanDuration = Math.floor(Number(durationMonths));
  const cleanDeposit = roundIdr(depositAmount);

  if (cleanName.length < 2) throw new Error('Nama penghuni minimal 2 karakter.');
  if (cleanPhone.length < 8) throw new Error('Nomor WhatsApp minimal 8 digit.');
  if (cleanDuration < 1 || cleanDuration > 36) throw new Error('Durasi sewa harus antara 1 s.d. 36 bulan.');
  if (cleanDeposit < 0) throw new Error('Nominal deposit tidak boleh negatif.');

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);
  if (room.status !== 'AVAILABLE') {
    throw new Error(`Kamar ${room.roomNumber} saat ini berstatus ${room.status} dan tidak tersedia.`);
  }

  const monthlyRate = roundIdr(room.monthlyRate);
  const totalRentAmount = roundIdr(monthlyRate * cleanDuration);
  const prepaidMonthsRemaining = cleanDuration > 1 ? cleanDuration : 0;

  const tenant = {
    id: nextId(draft.tenants),
    name: cleanName,
    phone: cleanPhone,
    roomId: room.id,
    checkInDate: typeof checkInDate === 'string' ? checkInDate : new Date(checkInDate).toISOString(),
    checkOutDate: null,
    prepaidMonthsRemaining,
    depositHeld: cleanDeposit,
    status: 'ACTIVE',
    isPaidOnTime: Boolean(isPaidOnTime),
  };

  draft.tenants.push(tenant);
  room.status = 'OCCUPIED';

  if (cleanDuration === 1) {
    appendBalancedJournal(draft, {
      date: tenant.checkInDate,
      description: `Check-In ${tenant.name} (${room.roomNumber}) — Sewa Bulanan (1 Bulan)`,
      referenceType: 'CHECKIN',
      lines: [
        { accountCode: '101', debit: totalRentAmount, credit: 0 },
        { accountCode: '401', debit: 0, credit: totalRentAmount },
      ],
    });
  } else {
    appendBalancedJournal(draft, {
      date: tenant.checkInDate,
      description: `Check-In ${tenant.name} (${room.roomNumber}) — Sewa Dibayar di Muka (${cleanDuration} Bulan)`,
      referenceType: 'CHECKIN',
      lines: [
        { accountCode: '101', debit: totalRentAmount, credit: 0 },
        { accountCode: '202', debit: 0, credit: totalRentAmount },
      ],
    });
  }

  if (cleanDeposit > 0) {
    appendBalancedJournal(draft, {
      date: tenant.checkInDate,
      description: `Penerimaan Uang Deposit ${tenant.name} (${room.roomNumber})`,
      referenceType: 'CHECKIN',
      lines: [
        { accountCode: '101', debit: cleanDeposit, credit: 0 },
        { accountCode: '201', debit: 0, credit: cleanDeposit },
      ],
    });
  }

  return {
    nextState: draft,
    message: `Check-in ${tenant.name} di kamar ${room.roomNumber} berhasil dicatat dengan jurnal akrual seimbang.`,
  };
}

export function applyCheckOut(currentState, { tenantId, damageDeduction = 0, note = '' }) {
  const draft = cloneState(currentState);
  const cleanDeduction = roundIdr(damageDeduction);
  if (cleanDeduction < 0) throw new Error('Potongan kerusakan tidak boleh negatif.');

  const tenant = draft.tenants.find((t) => Number(t.id) === Number(tenantId));
  if (!tenant) throw new Error(`Penghuni dengan ID ${tenantId} tidak ditemukan.`);
  if (tenant.status !== 'ACTIVE') throw new Error(`Penghuni ${tenant.name} sudah berstatus ${tenant.status}.`);

  const room = draft.rooms.find((r) => Number(r.id) === Number(tenant.roomId));
  const depositHeld = roundIdr(tenant.depositHeld);

  if (cleanDeduction > depositHeld) {
    throw new Error(
      `Potongan kerusakan (Rp ${cleanDeduction.toLocaleString('id-ID')}) melebihi deposit ditahan (Rp ${depositHeld.toLocaleString('id-ID')}).`
    );
  }

  const netRefund = depositHeld - cleanDeduction;

  if (depositHeld > 0) {
    const lines = [{ accountCode: '201', debit: depositHeld, credit: 0 }];
    if (netRefund > 0) {
      lines.push({ accountCode: '101', debit: 0, credit: netRefund });
    }
    if (cleanDeduction > 0) {
      lines.push({ accountCode: '402', debit: 0, credit: cleanDeduction });
    }

    const suffix = String(note || '').trim() ? ` — ${String(note).trim()}` : '';
    appendBalancedJournal(draft, {
      date: new Date().toISOString(),
      description: `Check-Out & Rekonsiliasi Deposit ${tenant.name} (${room?.roomNumber || '-'})${suffix}`,
      referenceType: 'CHECKOUT',
      lines,
    });
  }

  tenant.status = 'CHECKED_OUT';
  tenant.checkOutDate = new Date().toISOString();
  tenant.depositHeld = 0;
  tenant.prepaidMonthsRemaining = 0;

  if (room) {
    room.status = 'AVAILABLE';
  }

  return {
    nextState: draft,
    message: `Check-out ${tenant.name} berhasil. Sisa deposit dikembalikan: Rp ${netRefund.toLocaleString('id-ID')}.`,
  };
}

export function applyRecordExpense(currentState, data) {
  const draft = cloneState(currentState);
  const { category, roomId = null, description, amount, date = new Date().toISOString() } = data;
  const cleanAmount = roundIdr(amount);
  const cleanDesc = String(description || '').trim();
  const accountCode = EXPENSE_CATEGORY_TO_COA[category];

  if (!accountCode) throw new Error('Kategori pengeluaran harus UTILITY, MAINTENANCE, atau OPERATIONAL.');
  if (cleanDesc.length < 3) throw new Error('Deskripsi pengeluaran minimal 3 karakter.');
  if (cleanAmount <= 0) throw new Error('Nominal pengeluaran harus lebih besar dari Rp 0.');

  let targetRoom = null;
  if (roomId !== null && roomId !== undefined && roomId !== '') {
    targetRoom = draft.rooms.find((r) => Number(r.id) === Number(roomId));
    if (!targetRoom) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);
  }

  const expense = {
    id: nextId(draft.expenses),
    date: typeof date === 'string' ? date : new Date(date).toISOString(),
    category,
    roomId: targetRoom ? targetRoom.id : null,
    description: cleanDesc,
    amount: cleanAmount,
  };
  draft.expenses.push(expense);

  if (category === 'MAINTENANCE' && targetRoom) {
    targetRoom.totalMaintenanceCost = roundIdr(targetRoom.totalMaintenanceCost + cleanAmount);
  }

  const roomTag = targetRoom ? ` [${targetRoom.roomNumber}]` : '';
  appendBalancedJournal(draft, {
    date: expense.date,
    description: `Beban ${category}${roomTag}: ${cleanDesc}`,
    referenceType: 'EXPENSE',
    lines: [
      { accountCode, debit: cleanAmount, credit: 0 },
      { accountCode: '101', debit: 0, credit: cleanAmount },
    ],
  });

  let fairBillSplit = null;
  if (category === 'UTILITY') {
    const activeTenants = draft.tenants.filter((t) => t.status === 'ACTIVE');
    const activeCount = activeTenants.length;
    const sharePerTenant = activeCount > 0 ? roundIdr(cleanAmount / activeCount) : 0;

    fairBillSplit = {
      totalUtilityAmount: cleanAmount,
      activeTenantsCount: activeCount,
      fairSharePerTenant: sharePerTenant,
      breakdown: activeTenants.map((t) => {
        const rm = draft.rooms.find((r) => r.id === t.roomId);
        return {
          tenantId: t.id,
          tenantName: t.name,
          roomNumber: rm?.roomNumber || '-',
          amountDue: sharePerTenant,
        };
      }),
    };
    draft.lastFairBillSplit = fairBillSplit;
  }

  return {
    nextState: draft,
    fairBillSplit,
    message: `Pengeluaran ${category} sebesar Rp ${cleanAmount.toLocaleString('id-ID')} berhasil dijurnal.`,
  };
}

export function applyMonthlyClosing(currentState, depreciationAmount = 1000000, closingDate = new Date().toISOString()) {
  const draft = cloneState(currentState);
  const cleanDepr = roundIdr(depreciationAmount);
  if (cleanDepr < 0) throw new Error('Nominal penyusutan bulanan tidak boleh negatif.');

  const prepaidTenants = draft.tenants.filter(
    (t) => t.status === 'ACTIVE' && Number(t.prepaidMonthsRemaining) > 0
  );

  const availableDeferred = getNetCreditBalance(draft.journals, '202');
  let totalAmortized = 0;
  const amortizedRooms = [];

  for (const tenant of prepaidTenants) {
    const room = draft.rooms.find((r) => r.id === tenant.roomId);
    const rate = roundIdr(room?.monthlyRate || 0);
    if (rate > 0 && totalAmortized + rate <= availableDeferred) {
      totalAmortized += rate;
      tenant.prepaidMonthsRemaining -= 1;
      amortizedRooms.push(room.roomNumber);
    }
  }

  if (totalAmortized > 0) {
    appendBalancedJournal(draft, {
      date: closingDate,
      description: `Tutup Buku — Amortisasi Sewa 1 Bulan (${amortizedRooms.length} kamar: ${amortizedRooms.join(', ')})`,
      referenceType: 'CLOSING',
      lines: [
        { accountCode: '202', debit: totalAmortized, credit: 0 },
        { accountCode: '401', debit: 0, credit: totalAmortized },
      ],
    });
  }

  if (cleanDepr > 0) {
    appendBalancedJournal(draft, {
      date: closingDate,
      description: 'Tutup Buku — Beban Penyusutan Bangunan & Furnitur Kos Bulanan',
      referenceType: 'CLOSING',
      lines: [
        { accountCode: '504', debit: cleanDepr, credit: 0 },
        { accountCode: '104', debit: 0, credit: cleanDepr },
      ],
    });
  }

  return {
    nextState: draft,
    message: `Tutup buku bulanan selesai. ${amortizedRooms.length} penghuni diamortisasi (Rp ${totalAmortized.toLocaleString('id-ID')}) dan penyusutan Rp ${cleanDepr.toLocaleString('id-ID')} tercatat.`,
  };
}

/* ============================================================================
   SEED DATA GENERATOR (10 Kamar, 14 CoA, 1 Bulan Transaksi & 1 Tutup Buku)
   ============================================================================ */
export function createSeededState() {
  let state = {
    version: 1,
    rooms: [
      { id: 1, roomNumber: 'K-01', type: 'VIP', monthlyRate: 1100000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 2, roomNumber: 'K-02', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 3, roomNumber: 'K-03', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 4, roomNumber: 'K-04', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 5, roomNumber: 'K-05', type: 'VIP', monthlyRate: 1100000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 6, roomNumber: 'K-06', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 7, roomNumber: 'K-07', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 8, roomNumber: 'K-08', type: 'VIP', monthlyRate: 1100000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 9, roomNumber: 'K-09', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 10, roomNumber: 'K-10', type: 'STANDAR', monthlyRate: 800000, status: 'AVAILABLE', totalMaintenanceCost: 0 },
    ],
    tenants: [],
    expenses: [],
    journals: [],
    lastFairBillSplit: null,
  };

  // Saldo Awal Neraca (INIT) — 100% Seimbang
  appendBalancedJournal(state, {
    date: '2026-11-01T08:00:00.000Z',
    description: 'Saldo Awal Neraca — Modal Pemilik, Kas Awal, & Aset Tetap Kos 10 Kamar',
    referenceType: 'INIT',
    lines: [
      { accountCode: '101', debit: 25000000, credit: 0 },
      { accountCode: '103', debit: 420000000, credit: 0 },
      { accountCode: '104', debit: 0, credit: 22500000 },
      { accountCode: '301', debit: 0, credit: 422500000 },
    ],
  });

  // 8 Penghuni Aktif (Kombinasi Termin 1, 3, 6, dan 12 Bulan + Deposit)
  const checkIns = [
    { name: 'Dimas Pratama', phone: '081234560001', roomId: 1, durationMonths: 6, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-02T09:00:00.000Z' },
    { name: 'Raka Mahendra', phone: '081234560002', roomId: 2, durationMonths: 12, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-02T10:30:00.000Z' },
    { name: 'Nadia Putri', phone: '081234560003', roomId: 3, durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-03T11:00:00.000Z' },
    { name: 'Budi Santoso', phone: '081234560004', roomId: 4, durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-03T13:00:00.000Z' },
    { name: 'Aulia Rahman', phone: '081234560005', roomId: 5, durationMonths: 3, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-04T09:15:00.000Z' },
    { name: 'Fajar Nugroho', phone: '081234560006', roomId: 6, durationMonths: 1, depositAmount: 700000, isPaidOnTime: false, checkInDate: '2026-11-08T14:20:00.000Z' },
    { name: 'Siti Rahmawati', phone: '081234560007', roomId: 7, durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-05T08:45:00.000Z' },
    { name: 'Kevin Wijaya', phone: '081234560008', roomId: 8, durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, checkInDate: '2026-11-05T15:00:00.000Z' },
  ];

  for (const item of checkIns) {
    state = applyCheckIn(state, item).nextState;
  }

  // Pengeluaran 1 Bulan (Utilitas, Operasional, & Kamar Vampir K-04)
  state = applyRecordExpense(state, {
    category: 'UTILITY',
    description: 'Tagihan Listrik Area Bersama, PDAM & Internet Fiber 100 Mbps',
    amount: 1280000,
    date: '2026-11-12T10:00:00.000Z',
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'OPERATIONAL',
    description: 'Jasa Kebersihan Mingguan, Iuran Sampah & Keamanan Lingkungan',
    amount: 450000,
    date: '2026-11-15T10:00:00.000Z',
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 4,
    description: 'Servis Kompresor AC, Isi Freon & Perbaikan Kebocoran Pipa Kamar Mandi',
    amount: 480000,
    date: '2026-11-18T11:30:00.000Z',
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 1,
    description: 'Cuci AC Rutin & Pembersihan Filter',
    amount: 75000,
    date: '2026-11-20T09:00:00.000Z',
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 3,
    description: 'Penggantian Kran Wastafel & Seal Karet',
    amount: 50000,
    date: '2026-11-22T14:00:00.000Z',
  }).nextState;

  // 1 Kali Tutup Buku Bulanan (Amortisasi 202->401 & Penyusutan 504->104)
  state = applyMonthlyClosing(state, 1000000, '2026-11-30T23:59:00.000Z').nextState;

  return state;
}

/* ============================================================================
   DERIVED FINANCIAL STATEMENTS, ROOMS, TENANTS, KOST-INDEX & SIMULATOR
   ============================================================================ */

export function computeFinancialStatements(state) {
  const sums = {};
  for (const acc of STANDARD_COA) {
    sums[acc.code] = { debit: 0, credit: 0 };
  }

  for (const j of state.journals) {
    for (const l of j.lines) {
      if (sums[l.accountCode]) {
        sums[l.accountCode].debit += roundIdr(l.debit);
        sums[l.accountCode].credit += roundIdr(l.credit);
      }
    }
  }

  const accountBalances = {};
  const trialBalance = STANDARD_COA.map((acc) => {
    const s = sums[acc.code];
    const balance = acc.normalBalance === 'DEBIT' ? s.debit - s.credit : s.credit - s.debit;
    const entry = {
      ...acc,
      totalDebit: s.debit,
      totalCredit: s.credit,
      balance,
    };
    accountBalances[acc.code] = entry;
    return entry;
  });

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

  const ownerCapital = accountBalances['301']?.balance || 0;
  const ownerDrawings = accountBalances['302']?.balance || 0;
  const endingEquity = ownerCapital + netIncome - ownerDrawings;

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

  const generalJournal = [...state.journals].sort((a, b) => {
    const dateDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
    return dateDiff !== 0 ? dateDiff : b.id - a.id;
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

export function computeEnrichedRooms(state) {
  return state.rooms.map((room) => {
    const activeTenant =
      state.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE') || null;
    const maintenanceRatioPercent =
      room.monthlyRate > 0 ? round2((room.totalMaintenanceCost / room.monthlyRate) * 100) : 0;

    return {
      ...room,
      activeTenant,
      unitEconomics: {
        monthlyRate: room.monthlyRate,
        totalMaintenanceCost: room.totalMaintenanceCost,
        maintenanceRatioPercent,
        isVampireRoomWarning: maintenanceRatioPercent > 30,
        estimatedNetUnitContribution:
          room.status === 'OCCUPIED'
            ? room.monthlyRate - room.totalMaintenanceCost
            : -room.totalMaintenanceCost,
      },
    };
  });
}

export function computeEnrichedTenants(state) {
  return state.tenants.map((t) => ({
    ...t,
    room: state.rooms.find((r) => r.id === t.roomId) || null,
  }));
}

export function computeDashboardAnalytics(state, statements) {
  const { rooms, tenants } = state;
  const activeTenants = tenants.filter((t) => t.status === 'ACTIVE');

  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const activeTenantsCount = activeTenants.length;
  const onTimeTenantsCount = activeTenants.filter((t) => t.isPaidOnTime).length;

  const { incomeStatement, balanceSheet, accountBalances } = statements;
  const totalRevenue = incomeStatement.totalRevenue;
  const operatingExpenses = incomeStatement.operatingExpenses;
  const maintenanceExpense = accountBalances['502']?.balance || 0;
  const cashBalance = accountBalances['101']?.balance || 0;
  const receivablesBalance = accountBalances['102']?.balance || 0;
  const deferredRevenueBalance = accountBalances['202']?.balance || 0;
  const depositLiabilityBalance = accountBalances['201']?.balance || 0;

  const occupancyScore = totalRooms > 0 ? clamp((occupiedRooms / totalRooms) * 100, 0, 100) : 0;
  const paymentTimelinessScore =
    activeTenantsCount > 0 ? clamp((onTimeTenantsCount / activeTenantsCount) * 100, 0, 100) : 0;
  const operationalEfficiencyScore =
    totalRevenue > 0 ? clamp(100 - (operatingExpenses / totalRevenue) * 100, 0, 100) : 0;
  const maintenanceRatioScore =
    totalRevenue > 0 ? clamp(100 - (maintenanceExpense / totalRevenue) * 200, 0, 100) : 0;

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

  const sortedByMaint = [...rooms].sort((a, b) => b.totalMaintenanceCost - a.totalMaintenanceCost);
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
              ? round2((sortedByMaint[0].totalMaintenanceCost / sortedByMaint[0].monthlyRate) * 100)
              : 0,
        }
      : null;

  const decisionAlerts = [];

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

  if (activeTenantsCount > 0 && onTimeTenantsCount < activeTenantsCount) {
    const lateCount = activeTenantsCount - onTimeTenantsCount;
    decisionAlerts.push({
      id: 'LATE_PAYMENT_FOLLOWUP',
      severity: 'MEDIUM',
      category: 'CASHFLOW',
      title: `${lateCount} Penghuni Terlambat Bayar`,
      message: `Skor ketepatan bayar saat ini ${round2(paymentTimelinessScore)}%. Keterlambatan menghambat arus kas operasional bulanan.`,
      recommendedAction:
        'Kirim pengingat jatuh tempo dan aktifkan skema insentif potongan ringan untuk pembayaran termin 3 atau 6 bulan.',
    });
  }

  if (deferredRevenueBalance + depositLiabilityBalance > 0) {
    decisionAlerts.push({
      id: 'ACCRUAL_CASH_GUARD',
      severity: 'INFO',
      category: 'ACCOUNTING',
      title: 'Kunci Akrual: Kas Terikat Liabilitas Deposit & Sewa di Muka',
      message: `Dari saldo kas Rp ${Math.round(cashBalance).toLocaleString('id-ID')}, sebesar Rp ${Math.round(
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
 * Pure Synchronous In-Memory What-If Simulator (0ms latency, Read-Only, Division-by-Zero Safe)
 */
export function computeWhatIfSimulation(state, statements, params = {}) {
  const { rooms } = state;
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

  // 1. Elastisitas Tarif & Break-Even Occupancy
  const tariffInput = params.tariffElasticity || {};
  const tariffChangePercent = clamp(Number(tariffInput.tariffChangePercent ?? 0), -20, 40);
  const simulatedOccupiedRooms = clamp(
    Math.round(Number(tariffInput.simulatedOccupiedRooms ?? currentOccupiedRooms)),
    0,
    totalRooms
  );
  const utilityIncreasePercent = clamp(Number(tariffInput.utilityIncreasePercent ?? 0), 0, 50);

  const simulatedAverageRate = Math.round(averageMonthlyRate * (1 + tariffChangePercent / 100));
  const simulatedUtilityCost = Math.round(baselineUtilityCost * (1 + utilityIncreasePercent / 100));
  const simulatedTotalOperatingCost =
    simulatedUtilityCost + baselineMaintenanceCost + baselineOperationalCost;

  const simulatedMonthlyRevenue = simulatedAverageRate * simulatedOccupiedRooms;
  const simulatedOperatingProfit = simulatedMonthlyRevenue - simulatedTotalOperatingCost;

  const breakEvenRoomsExact =
    simulatedAverageRate > 0 ? round2(simulatedTotalOperatingCost / simulatedAverageRate) : null;
  const breakEvenRoomsMin = breakEvenRoomsExact !== null ? Math.ceil(breakEvenRoomsExact) : null;
  const breakEvenOccupancyPercent =
    breakEvenRoomsMin !== null && totalRooms > 0
      ? round2((breakEvenRoomsMin / totalRooms) * 100)
      : null;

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

  // 2. Capital Budgeting Upgrade & Renovasi Kamar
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
  let annualRoiPercent = 0;
  let feasibility = 'NOT_FEASIBLE';
  let capitalAdvisory = '';

  if (upgradeRoomCount === 0 || totalInvestment === 0) {
    paybackPeriodMonths = 0;
    annualRoiPercent = 0;
    feasibility = 'NO_INVESTMENT';
    capitalAdvisory = 'Tidak ada kamar atau modal renovasi yang disimulasikan.';
  } else if (additionalMonthlyNetProfit <= 0) {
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

  // 3. Stress-Test Arus Kas 6 Bulan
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

    if (runningCash < lowestCashBalance) lowestCashBalance = runningCash;
    if (runningCash < 0 && firstNegativeMonth === null) firstNegativeMonth = m;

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

  const monthlyBurnRate =
    monthlyRecurringNetCashflow < 0 ? Math.abs(monthlyRecurringNetCashflow) : 0;
  const cashAfterCapex = Math.max(0, baselineCash - unexpectedCapex);
  const cashRunwayMonths = monthlyBurnRate > 0 ? round2(cashAfterCapex / monthlyBurnRate) : null;

  return {
    readOnlyConfirmed: true,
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
      tariffElasticity: {
        inputs: { tariffChangePercent, simulatedOccupiedRooms, utilityIncreasePercent },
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
      },
      roomUpgrade: {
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
      },
      cashStressTest: {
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
      },
    },
  };
}

/**
 * Muat state dari localStorage atau otomatis inisialisasi dengan seed seimbang bila kosong.
 */
export function loadInitialState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        Array.isArray(parsed.rooms) &&
        Array.isArray(parsed.tenants) &&
        Array.isArray(parsed.journals) &&
        parsed.rooms.length > 0
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean seeded state if storage is unavailable or corrupted
  }

  const seeded = createSeededState();
  saveStateToStorage(seeded);
  return seeded;
}

export function saveStateToStorage(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}
