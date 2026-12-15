/**
 * KOSTNARA — Standalone Client-Side Accrual Accounting & Financial Intelligence Engine
 * 100% pure in-memory + localStorage engine (no external backend required).
 * Enforces ACID-like atomic state transitions and SUM(Debit) === SUM(Credit).
 *
 * Includes Tahap 1 Billing Module & Tahap 2 Checkout/Deposit Reconciliation:
 * - Due Date & Payment Status ('Lunas' | 'Mendekati Jatuh Tempo' | 'Menunggak')
 * - Late Fee Accrual (assessLateFee) & Rent Payment Settlement (recordRentPayment)
 * - Receivables Aging Buckets (1–7 Hari, 8–30 Hari, > 30 Hari)
 * - Itemized Checkout & Deposit Reconciliation (processRoomCheckout) + checkoutHistory
 * - Auto-migration for legacy localStorage snapshots
 */

export const STORAGE_KEY = 'kostnara_standalone_v1';
export const DEFAULT_LATE_FEE_PER_DAY = 15000;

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

/* ============================================================================
   CALENDAR DATE HELPERS (YYYY-MM-DD, Local Timezone Safe)
   ============================================================================ */
export function formatDateYmd(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayYmd() {
  return formatDateYmd(new Date());
}

export function addDaysYmd(ymd, deltaDays) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatDateYmd(dt);
}

export function addMonthsYmd(ymd, deltaMonths) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  const target = new Date(y, m - 1 + deltaMonths, 1);
  const lastDayOfTargetMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDayOfTargetMonth);
  return formatDateYmd(new Date(target.getFullYear(), target.getMonth(), clampedDay));
}

/**
 * Selisih hari kalender: (toYmd - fromYmd)
 * Negatif berarti toYmd sudah lewat dari fromYmd.
 */
export function diffCalendarDays(fromYmd, toYmd) {
  const [y1, m1, d1] = String(fromYmd).split('-').map(Number);
  const [y2, m2, d2] = String(toYmd).split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86400000);
}

/**
 * Evaluasi status pembayaran kamar berdasarkan dueDate & hari berjalan.
 */
export function evaluateTenantBilling(tenant, room, todayYmd = getTodayYmd()) {
  const dueDate = tenant?.dueDate || addDaysYmd(todayYmd, 20);
  const lateFeePerDay = roundIdr(tenant?.lateFeePerDay ?? DEFAULT_LATE_FEE_PER_DAY);
  const assessedLateFee = roundIdr(tenant?.assessedLateFee || 0);
  const rentReceivablePosted = roundIdr(tenant?.rentReceivablePosted || 0);
  const monthlyRate = roundIdr(room?.monthlyRate || 0);

  const daysUntilDue = diffCalendarDays(todayYmd, dueDate);

  let paymentStatus = 'Lunas';
  let daysOverdue = 0;
  let accruedLateFee = 0;

  if (daysUntilDue < 0) {
    paymentStatus = 'Menunggak';
    daysOverdue = Math.abs(daysUntilDue);
    const calculatedLateFee = roundIdr(daysOverdue * lateFeePerDay);
    accruedLateFee = Math.max(calculatedLateFee, roundIdr(tenant?.accruedLateFee || 0), assessedLateFee);
  } else if (daysUntilDue <= 3) {
    paymentStatus = 'Mendekati Jatuh Tempo';
    daysOverdue = 0;
    accruedLateFee = 0;
  } else {
    paymentStatus = 'Lunas';
    daysOverdue = 0;
    accruedLateFee = 0;
  }

  const principalDue = paymentStatus === 'Lunas' ? 0 : monthlyRate;
  const unassessedLateFee = Math.max(0, accruedLateFee - assessedLateFee);
  const totalAmountDue = principalDue + accruedLateFee;

  let agingBucket = null;
  if (daysOverdue >= 1 && daysOverdue <= 7) {
    agingBucket = '1-7';
  } else if (daysOverdue >= 8 && daysOverdue <= 30) {
    agingBucket = '8-30';
  } else if (daysOverdue > 30) {
    agingBucket = '>30';
  }

  return {
    dueDate,
    daysUntilDue,
    daysOverdue,
    paymentStatus,
    lateFeePerDay,
    accruedLateFee,
    assessedLateFee,
    unassessedLateFee,
    rentReceivablePosted,
    principalDue,
    totalAmountDue,
    agingBucket,
    isLateFeeAssessed: accruedLateFee > 0 && unassessedLateFee === 0,
  };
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
  const todayYmd = getTodayYmd();
  const {
    name,
    phone,
    roomId,
    durationMonths = 1,
    depositAmount = 0,
    checkInDate = new Date().toISOString(),
    isPaidOnTime = true,
    dueDate = null,
    lateFeePerDay = DEFAULT_LATE_FEE_PER_DAY,
    accruedLateFee = 0,
    assessedLateFee = 0,
    rentReceivablePosted = 0,
    recordInitialRentAsReceivable = false,
  } = data;

  const cleanName = String(name || '').trim();
  const cleanPhone = String(phone || '').trim();
  const cleanDuration = Math.floor(Number(durationMonths));
  const cleanDeposit = roundIdr(depositAmount);
  const cleanLateFeePerDay = Math.max(0, roundIdr(lateFeePerDay));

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

  // Tentukan dueDate awal otomatis (1 bulan ke depan untuk bayar bulanan, atau sesuai durasi)
  const resolvedDueDate =
    dueDate || addMonthsYmd(formatDateYmd(checkInDate || todayYmd), cleanDuration);
  const evaluated = evaluateTenantBilling(
    {
      dueDate: resolvedDueDate,
      lateFeePerDay: cleanLateFeePerDay,
      accruedLateFee,
      assessedLateFee,
      rentReceivablePosted,
    },
    room,
    todayYmd
  );

  const tenant = {
    id: nextId(draft.tenants),
    name: cleanName,
    phone: cleanPhone,
    roomId: room.id,
    checkInDate: typeof checkInDate === 'string' ? checkInDate : new Date(checkInDate).toISOString(),
    checkOutDate: null,
    prepaidMonthsRemaining,
    depositHeld: cleanDeposit,
    depositAmount: cleanDeposit,
    status: 'ACTIVE',
    isPaidOnTime: Boolean(isPaidOnTime) && evaluated.paymentStatus === 'Lunas',
    dueDate: resolvedDueDate,
    paymentStatus: evaluated.paymentStatus,
    lateFeePerDay: cleanLateFeePerDay,
    accruedLateFee: evaluated.accruedLateFee,
    assessedLateFee: roundIdr(assessedLateFee),
    rentReceivablePosted: recordInitialRentAsReceivable
      ? monthlyRate
      : roundIdr(rentReceivablePosted),
  };

  draft.tenants.push(tenant);
  room.status = 'OCCUPIED';

  if (recordInitialRentAsReceivable) {
    // Pengakuan akrual piutang sewa berjalan (Dr 102 Piutang Sewa / Cr 401 Pendapatan Sewa)
    appendBalancedJournal(draft, {
      date: tenant.checkInDate,
      description: `Pengakuan Tagihan Piutang Sewa ${tenant.name} (${room.roomNumber}) — Jatuh Tempo ${resolvedDueDate}`,
      referenceType: 'BILLING',
      lines: [
        { accountCode: '102', debit: monthlyRate, credit: 0 },
        { accountCode: '401', debit: 0, credit: monthlyRate },
      ],
    });
  } else if (cleanDuration === 1) {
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

/**
 * TAHAP 1: Pengakuan Denda Keterlambatan secara Akrual (`assessLateFee`)
 * Debit: 102 Piutang Sewa Penghuni
 * Kredit: 402 Pendapatan Denda & Utilitas
 * Aman dari double-posting: hanya menjurnal selisih denda yang belum diakui (`unassessedLateFee`).
 */
export function applyAssessLateFee(currentState, roomId) {
  const draft = cloneState(currentState);
  const todayYmd = getTodayYmd();

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);

  const tenant = draft.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE');
  if (!tenant) throw new Error(`Kamar ${room.roomNumber} tidak memiliki penghuni aktif.`);

  const billing = evaluateTenantBilling(tenant, room, todayYmd);
  if (billing.daysOverdue <= 0 || billing.accruedLateFee <= 0) {
    throw new Error(`Kamar ${room.roomNumber} tidak dalam status menunggak sehingga tidak ada denda untuk diakui.`);
  }

  if (billing.unassessedLateFee <= 0) {
    throw new Error(
      `Denda keterlambatan kamar ${room.roomNumber} sebesar Rp ${billing.accruedLateFee.toLocaleString('id-ID')} sudah diakui sebelumnya di Piutang (102).`
    );
  }

  const amountToAssess = billing.unassessedLateFee;

  appendBalancedJournal(draft, {
    date: new Date().toISOString(),
    description: `Pengakuan Akrual Denda Keterlambatan ${tenant.name} (${room.roomNumber} — Telat ${billing.daysOverdue} hari)`,
    referenceType: 'LATE_FEE',
    lines: [
      { accountCode: '102', debit: amountToAssess, credit: 0 },
      { accountCode: '402', debit: 0, credit: amountToAssess },
    ],
  });

  tenant.assessedLateFee = roundIdr((tenant.assessedLateFee || 0) + amountToAssess);
  tenant.accruedLateFee = billing.accruedLateFee;
  tenant.paymentStatus = 'Menunggak';
  tenant.isPaidOnTime = false;

  return {
    nextState: draft,
    assessedAmount: amountToAssess,
    message: `Denda keterlambatan ${room.roomNumber} sebesar Rp ${amountToAssess.toLocaleString('id-ID')} diakui akrual (Dr 102 / Cr 402).`,
  };
}

/**
 * TAHAP 1: Pencatatan Pembayaran Sewa & Denda (`recordRentPayment`)
 * - Mengubah status kamar menjadi 'Lunas', memajukan dueDate ke bulan berikutnya, dan mereset accruedLateFee.
 * - Jurnal Akrual Otomatis (100% Balance):
 *   * Debit 101 Kas = total diterima (pokok + denda jika includeLateFee)
 *   * Kredit 102 Piutang Sewa Penghuni = pokok yang sudah diakui di piutang + denda yang sudah di-assess
 *   * Kredit 401 Pendapatan Sewa Kamar = pokok sewa bila belum pernah diakui di piutang
 *   * Kredit 402 Pendapatan Denda & Utilitas = denda baru yang dibayar namun belum di-assess
 *   * Jika denda dihapuskan (includeLateFee=false) padahal sempat di-assess di 102 -> jurnal pembalik Dr 402 / Cr 102
 */
export function applyRecordRentPayment(currentState, roomId, includeLateFee = true, customLateFeePerDay = null) {
  const draft = cloneState(currentState);
  const todayYmd = getTodayYmd();

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);

  const tenant = draft.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE');
  if (!tenant) throw new Error(`Kamar ${room.roomNumber} tidak memiliki penghuni aktif.`);

  if (customLateFeePerDay !== null && customLateFeePerDay !== undefined) {
    const cleanCustomRate = Math.max(0, roundIdr(customLateFeePerDay));
    tenant.lateFeePerDay = cleanCustomRate;
  }

  const billing = evaluateTenantBilling(tenant, room, todayYmd);
  const principalAmount = roundIdr(room.monthlyRate);
  const principalFromReceivable = Math.min(principalAmount, roundIdr(tenant.rentReceivablePosted || 0));
  const principalDirectRevenue = principalAmount - principalFromReceivable;

  const assessedLateFee = roundIdr(tenant.assessedLateFee || 0);
  const lateFeeCharged = includeLateFee ? billing.accruedLateFee : 0;

  // Hitung pemisahan kredit denda (yang sudah masuk 102 vs pendapatan denda baru 402)
  const lateFeeClearingReceivable = includeLateFee ? Math.min(lateFeeCharged, assessedLateFee) : 0;
  const lateFeeDirectRevenue = includeLateFee ? Math.max(0, lateFeeCharged - lateFeeClearingReceivable) : 0;

  const totalCashReceived = roundIdr(principalAmount + lateFeeCharged);
  const totalCredit102 = roundIdr(principalFromReceivable + lateFeeClearingReceivable);

  const lines = [{ accountCode: '101', debit: totalCashReceived, credit: 0 }];
  if (totalCredit102 > 0) {
    lines.push({ accountCode: '102', debit: 0, credit: totalCredit102 });
  }
  if (principalDirectRevenue > 0) {
    lines.push({ accountCode: '401', debit: 0, credit: principalDirectRevenue });
  }
  if (lateFeeDirectRevenue > 0) {
    lines.push({ accountCode: '402', debit: 0, credit: lateFeeDirectRevenue });
  }

  const feeTag = lateFeeCharged > 0 ? ` + Denda Rp ${lateFeeCharged.toLocaleString('id-ID')}` : '';
  appendBalancedJournal(draft, {
    date: new Date().toISOString(),
    description: `Pembayaran Sewa ${tenant.name} (${room.roomNumber})${feeTag}`,
    referenceType: 'PAYMENT',
    lines,
  });

  // Bila pemilik membebaskan denda yang sebelumnya sempat diakui akrual di 102, balikkan 102 -> 402
  if (!includeLateFee && assessedLateFee > 0) {
    appendBalancedJournal(draft, {
      date: new Date().toISOString(),
      description: `Pembebasan (Waiver) Denda Akrual ${tenant.name} (${room.roomNumber})`,
      referenceType: 'PAYMENT',
      lines: [
        { accountCode: '402', debit: assessedLateFee, credit: 0 },
        { accountCode: '102', debit: 0, credit: assessedLateFee },
      ],
    });
  }

  // Majukan dueDate ke siklus bulan berikutnya agar status pasti 'Lunas' (> H+3)
  let nextDueDate = addMonthsYmd(billing.dueDate, 1);
  while (diffCalendarDays(todayYmd, nextDueDate) <= 3) {
    nextDueDate = addMonthsYmd(nextDueDate, 1);
  }

  tenant.dueDate = nextDueDate;
  tenant.paymentStatus = 'Lunas';
  tenant.accruedLateFee = 0;
  tenant.assessedLateFee = 0;
  tenant.rentReceivablePosted = 0;
  tenant.isPaidOnTime = true;

  return {
    nextState: draft,
    paymentSummary: {
      roomNumber: room.roomNumber,
      tenantName: tenant.name,
      principalAmount,
      lateFeeCharged,
      totalCashReceived,
      nextDueDate,
    },
    message: `Pembayaran ${room.roomNumber} (${tenant.name}) sebesar Rp ${totalCashReceived.toLocaleString('id-ID')} dicatat Lunas. Jatuh tempo berikutnya: ${nextDueDate}.`,
  };
}

/**
 * Helper murni (read-only) untuk menghitung rincian rekonsiliasi & baris jurnal majemuk Checkout
 * sehingga UI Modal Pratinjau Jurnal dan engine eksekusi menggunakan rumus 100% identik.
 */
export function buildCheckoutReconciliationPreview(room, tenant, checkoutData = {}, todayYmd = getTodayYmd()) {
  const depositAmount = roundIdr(tenant?.depositAmount ?? tenant?.depositHeld ?? 0);
  const billing = evaluateTenantBilling(tenant, room, todayYmd);

  const rawDeductions = Array.isArray(checkoutData.deductions) ? checkoutData.deductions : [];
  const cleanDeductions = rawDeductions
    .map((item) => ({
      description: String(item?.description || '').trim() || 'Potongan kerusakan / kebersihan',
      amount: Math.max(0, roundIdr(item?.amount || 0)),
    }))
    .filter((item) => item.amount > 0);

  const totalDeductions = cleanDeductions.reduce((sum, item) => sum + item.amount, 0);
  const unpaidRentSettlement = Math.max(0, roundIdr(checkoutData.unpaidRentSettlement || 0));

  const totalObligations = roundIdr(totalDeductions + unpaidRentSettlement);
  const netRefund = Math.max(0, roundIdr(depositAmount - totalObligations));
  const extraCashCollected = Math.max(0, roundIdr(totalObligations - depositAmount));

  // Pemisahan kredit untuk unpaidRentSettlement agar Akun 102 tidak pernah minus
  const bookedReceivable102 = roundIdr(tenant?.rentReceivablePosted || 0) + roundIdr(tenant?.assessedLateFee || 0);
  const credit102Receivable = Math.min(unpaidRentSettlement, bookedReceivable102);
  const remainingUnpaid = Math.max(0, unpaidRentSettlement - credit102Receivable);
  const credit402UnassessedLateFee = Math.min(remainingUnpaid, billing.unassessedLateFee || 0);
  const credit401UnbilledRent = Math.max(0, remainingUnpaid - credit402UnassessedLateFee);

  const totalCredit402 = roundIdr(totalDeductions + credit402UnassessedLateFee);

  // Susun baris Jurnal Majemuk (Compound Journal Entry)
  const journalLines = [];
  if (depositAmount > 0) {
    journalLines.push({
      accountCode: '201',
      accountName: COA_MAP['201'].name,
      debit: depositAmount,
      credit: 0,
      note: 'Tutup kewajiban deposit penghuni',
    });
  }
  if (extraCashCollected > 0) {
    journalLines.push({
      accountCode: '101',
      accountName: COA_MAP['101'].name,
      debit: extraCashCollected,
      credit: 0,
      note: 'Tambahan pembayaran tunai dari penghuni',
    });
  }
  if (netRefund > 0) {
    journalLines.push({
      accountCode: '101',
      accountName: COA_MAP['101'].name,
      debit: 0,
      credit: netRefund,
      note: 'Pengembalian sisa deposit ke penghuni',
    });
  }
  if (totalCredit402 > 0) {
    journalLines.push({
      accountCode: '402',
      accountName: COA_MAP['402'].name,
      debit: 0,
      credit: totalCredit402,
      note:
        credit402UnassessedLateFee > 0 && totalDeductions > 0
          ? 'Ganti rugi kerusakan/kebersihan & denda keterlambatan'
          : totalDeductions > 0
          ? 'Ganti rugi kerusakan / kebersihan kamar'
          : 'Pelunasan denda keterlambatan',
    });
  }
  if (credit102Receivable > 0) {
    journalLines.push({
      accountCode: '102',
      accountName: COA_MAP['102'].name,
      debit: 0,
      credit: credit102Receivable,
      note: 'Pelunasan piutang sewa / denda tercatat',
    });
  }
  if (credit401UnbilledRent > 0) {
    journalLines.push({
      accountCode: '401',
      accountName: COA_MAP['401'].name,
      debit: 0,
      credit: credit401UnbilledRent,
      note: 'Pelunasan sewa berjalan saat checkout',
    });
  }

  const totalDebit = journalLines.reduce((sum, l) => sum + l.debit, 0);
  const totalCredit = journalLines.reduce((sum, l) => sum + l.credit, 0);

  // Bila masih ada piutang tercatat di 102 yang TIDAK dilunasi saat checkout (di-waive/unpaid),
  // catat informasi sisa piutang terbuka (tidak diubah sepihak tanpa persetujuan)
  const waivedAssessedLateFee =
    unpaidRentSettlement === 0 && (tenant?.assessedLateFee || 0) > 0 ? 0 : 0;

  return {
    depositAmount,
    deductions: cleanDeductions,
    totalDeductions,
    unpaidRentSettlement,
    totalObligations,
    netRefund,
    extraCashCollected,
    credit102Receivable,
    credit402UnassessedLateFee,
    credit401UnbilledRent,
    totalCredit402,
    waivedAssessedLateFee,
    journalLines,
    totalDebit,
    totalCredit,
    isBalanced: totalDebit === totalCredit,
    suggestedUnpaidTotal: billing.totalAmountDue,
    billing,
  };
}

/**
 * TAHAP 2: Proses Checkout Penghuni & Rekonsiliasi Deposit (Compound Journal Entry)
 * - Menutup kewajiban Akun 201 penuh (Debit 201 = depositAmount)
 * - Menangani sisa refund (Kredit 101) ATAU tambahan bayar penghuni (Debit 101)
 * - Mengakui potongan kerusakan/kebersihan (Kredit 402) & pelunasan tunggakan (Kredit 102/401/402)
 * - Mengubah kamar menjadi AVAILABLE, mengosongkan data penghuni aktif, dan menyimpan audit ke checkoutHistory
 */
export function applyRoomCheckout(currentState, roomId, checkoutData = {}) {
  const draft = cloneState(currentState);
  const todayYmd = getTodayYmd();

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);

  const tenant = draft.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE');
  if (!tenant) {
    throw new Error(`Kamar ${room.roomNumber} tidak memiliki penghuni aktif untuk di-checkout.`);
  }

  const checkoutDate = checkoutData.checkoutDate || todayYmd;
  const notes = String(checkoutData.notes || '').trim();
  const preview = buildCheckoutReconciliationPreview(room, tenant, checkoutData, todayYmd);

  let postedJournal = null;
  if (preview.journalLines.length >= 2 && preview.totalDebit > 0) {
    const descParts = [`Checkout & Rekonsiliasi Deposit ${tenant.name} (${room.roomNumber})`];
    if (preview.totalDeductions > 0) {
      descParts.push(`Potongan Rp ${preview.totalDeductions.toLocaleString('id-ID')}`);
    }
    if (preview.unpaidRentSettlement > 0) {
      descParts.push(`Tunggakan Rp ${preview.unpaidRentSettlement.toLocaleString('id-ID')}`);
    }
    if (notes) {
      descParts.push(notes);
    }

    postedJournal = appendBalancedJournal(draft, {
      date: checkoutDate.includes('T') ? checkoutDate : `${checkoutDate}T12:00:00.000Z`,
      description: descParts.join(' — '),
      referenceType: 'CHECKOUT',
      lines: preview.journalLines.map((l) => ({
        accountCode: l.accountCode,
        debit: l.debit,
        credit: l.credit,
      })),
    });
  }

  // Simpan rekam jejak audit ke checkoutHistory
  if (!Array.isArray(draft.checkoutHistory)) {
    draft.checkoutHistory = [];
  }

  const historyEntry = {
    id: nextId(draft.checkoutHistory),
    checkoutDate,
    recordedAt: new Date().toISOString(),
    roomId: room.id,
    roomNumber: room.roomNumber,
    roomType: room.type,
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantPhone: tenant.phone,
    checkInDate: tenant.checkInDate,
    depositAmount: preview.depositAmount,
    deductions: preview.deductions,
    totalDeductions: preview.totalDeductions,
    unpaidRentSettlement: preview.unpaidRentSettlement,
    netRefund: preview.netRefund,
    extraCashCollected: preview.extraCashCollected,
    notes,
    journalId: postedJournal?.id || null,
  };
  draft.checkoutHistory.unshift(historyEntry);

  // Kosongkan status penghuni aktif & ubah status kamar menjadi Kosong (AVAILABLE)
  tenant.status = 'CHECKED_OUT';
  tenant.checkOutDate = checkoutDate.includes('T') ? checkoutDate : `${checkoutDate}T12:00:00.000Z`;
  tenant.depositHeld = 0;
  tenant.depositAmount = 0;
  tenant.prepaidMonthsRemaining = 0;
  tenant.accruedLateFee = 0;
  tenant.assessedLateFee = 0;
  tenant.rentReceivablePosted = 0;
  tenant.dueDate = null;
  tenant.paymentStatus = 'Lunas';

  room.status = 'AVAILABLE';

  const summaryText =
    preview.extraCashCollected > 0
      ? `Penghuni tambah bayar Rp ${preview.extraCashCollected.toLocaleString('id-ID')} (Deposit Rp ${preview.depositAmount.toLocaleString('id-ID')} habis terpotong).`
      : `Sisa deposit dikembalikan: Rp ${preview.netRefund.toLocaleString('id-ID')}.`;

  return {
    nextState: draft,
    historyEntry,
    reconciliation: preview,
    journal: postedJournal,
    message: `Checkout ${room.roomNumber} (${historyEntry.tenantName}) selesai & jurnal diposting. ${summaryText}`,
  };
}

export function applyCheckOut(currentState, { tenantId, damageDeduction = 0, note = '' }) {
  const tenant = currentState.tenants.find((t) => Number(t.id) === Number(tenantId));
  if (!tenant) throw new Error(`Penghuni dengan ID ${tenantId} tidak ditemukan.`);
  const deductions =
    roundIdr(damageDeduction) > 0
      ? [{ description: note || 'Potongan kerusakan kamar', amount: roundIdr(damageDeduction) }]
      : [];
  return applyRoomCheckout(currentState, tenant.roomId, {
    checkoutDate: getTodayYmd(),
    deductions,
    unpaidRentSettlement: 0,
    notes: note,
  });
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
   SEED DATA GENERATOR (10 Kamar + Variasi Lunas, Mendekati Jatuh Tempo, Menunggak 1-7 & 8-30 Hari)
   ============================================================================ */
export function createSeededState() {
  const todayYmd = getTodayYmd();

  let state = {
    version: 2,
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
    checkoutHistory: [],
    lastFairBillSplit: null,
  };

  // Saldo Awal Neraca (INIT) — 100% Seimbang
  appendBalancedJournal(state, {
    date: `${addDaysYmd(todayYmd, -35)}T08:00:00.000Z`,
    description: 'Saldo Awal Neraca — Modal Pemilik, Kas Awal, & Aset Tetap Kos 10 Kamar',
    referenceType: 'INIT',
    lines: [
      { accountCode: '101', debit: 25000000, credit: 0 },
      { accountCode: '103', debit: 420000000, credit: 0 },
      { accountCode: '104', debit: 0, credit: 22500000 },
      { accountCode: '301', debit: 0, credit: 422500000 },
    ],
  });

  // 8 Penghuni Aktif dengan variasi kondisi jatuh tempo realistis:
  // - 4 Lunas (K-01, K-02, K-03, K-05)
  // - 2 Mendekati Jatuh Tempo (K-07: H-2, K-08: H-1)
  // - 2 Menunggak: K-06 (5 hari -> bucket 1–7 Hari) & K-04 (14 hari -> bucket 8–30 Hari)
  const checkIns = [
    {
      name: 'Dimas Pratama',
      phone: '081234560001',
      roomId: 1,
      durationMonths: 6,
      depositAmount: 1000000,
      dueDate: addDaysYmd(todayYmd, 25),
      checkInDate: `${addDaysYmd(todayYmd, -32)}T09:00:00.000Z`,
    },
    {
      name: 'Raka Mahendra',
      phone: '081234560002',
      roomId: 2,
      durationMonths: 12,
      depositAmount: 500000,
      dueDate: addDaysYmd(todayYmd, 28),
      checkInDate: `${addDaysYmd(todayYmd, -32)}T10:30:00.000Z`,
    },
    {
      name: 'Nadia Putri',
      phone: '081234560003',
      roomId: 3,
      durationMonths: 1,
      depositAmount: 500000,
      dueDate: addDaysYmd(todayYmd, 18),
      checkInDate: `${addDaysYmd(todayYmd, -12)}T11:00:00.000Z`,
    },
    {
      // Menunggak 14 hari (Bucket 8–30 Hari) + Kamar Vampir K-04
      name: 'Budi Santoso',
      phone: '081234560004',
      roomId: 4,
      durationMonths: 1,
      depositAmount: 500000,
      dueDate: addDaysYmd(todayYmd, -14),
      lateFeePerDay: DEFAULT_LATE_FEE_PER_DAY,
      recordInitialRentAsReceivable: true,
      checkInDate: `${addDaysYmd(todayYmd, -44)}T13:00:00.000Z`,
    },
    {
      name: 'Aulia Rahman',
      phone: '081234560005',
      roomId: 5,
      durationMonths: 3,
      depositAmount: 1000000,
      dueDate: addDaysYmd(todayYmd, 22),
      checkInDate: `${addDaysYmd(todayYmd, -30)}T09:15:00.000Z`,
    },
    {
      // Menunggak 5 hari (Bucket 1–7 Hari)
      name: 'Fajar Nugroho',
      phone: '081234560006',
      roomId: 6,
      durationMonths: 1,
      depositAmount: 500000,
      dueDate: addDaysYmd(todayYmd, -5),
      lateFeePerDay: DEFAULT_LATE_FEE_PER_DAY,
      recordInitialRentAsReceivable: true,
      checkInDate: `${addDaysYmd(todayYmd, -35)}T14:20:00.000Z`,
    },
    {
      // Mendekati Jatuh Tempo (H-2)
      name: 'Siti Rahmawati',
      phone: '081234560007',
      roomId: 7,
      durationMonths: 1,
      depositAmount: 500000,
      dueDate: addDaysYmd(todayYmd, 2),
      checkInDate: `${addDaysYmd(todayYmd, -28)}T08:45:00.000Z`,
    },
    {
      // Mendekati Jatuh Tempo (H-1)
      name: 'Kevin Wijaya',
      phone: '081234560008',
      roomId: 8,
      durationMonths: 1,
      depositAmount: 1000000,
      dueDate: addDaysYmd(todayYmd, 1),
      checkInDate: `${addDaysYmd(todayYmd, -29)}T15:00:00.000Z`,
    },
  ];

  for (const item of checkIns) {
    state = applyCheckIn(state, item).nextState;
  }

  // Pengeluaran 1 Bulan (Utilitas, Operasional, & Kamar Vampir K-04)
  state = applyRecordExpense(state, {
    category: 'UTILITY',
    description: 'Tagihan Listrik Area Bersama, PDAM & Internet Fiber 100 Mbps',
    amount: 1280000,
    date: `${addDaysYmd(todayYmd, -18)}T10:00:00.000Z`,
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'OPERATIONAL',
    description: 'Jasa Kebersihan Mingguan, Iuran Sampah & Keamanan Lingkungan',
    amount: 450000,
    date: `${addDaysYmd(todayYmd, -15)}T10:00:00.000Z`,
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 4,
    description: 'Servis Kompresor AC, Isi Freon & Perbaikan Kebocoran Pipa Kamar Mandi',
    amount: 480000,
    date: `${addDaysYmd(todayYmd, -12)}T11:30:00.000Z`,
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 1,
    description: 'Cuci AC Rutin & Pembersihan Filter',
    amount: 75000,
    date: `${addDaysYmd(todayYmd, -10)}T09:00:00.000Z`,
  }).nextState;

  state = applyRecordExpense(state, {
    category: 'MAINTENANCE',
    roomId: 3,
    description: 'Penggantian Kran Wastafel & Seal Karet',
    amount: 50000,
    date: `${addDaysYmd(todayYmd, -8)}T14:00:00.000Z`,
  }).nextState;

  // 1 Kali Tutup Buku Bulanan (Amortisasi 202->401 & Penyusutan 504->104)
  state = applyMonthlyClosing(state, 1000000, `${addDaysYmd(todayYmd, -2)}T23:59:00.000Z`).nextState;

  return state;
}

/* ============================================================================
   DERIVED FINANCIAL STATEMENTS, ROOMS, TENANTS, AGING, KOST-INDEX & SIMULATOR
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
  const todayYmd = getTodayYmd();

  return state.rooms.map((room) => {
    const rawTenant =
      state.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE') || null;
    const billing = rawTenant ? evaluateTenantBilling(rawTenant, room, todayYmd) : null;
    const activeTenant = rawTenant && billing ? { ...rawTenant, ...billing } : null;

    const maintenanceRatioPercent =
      room.monthlyRate > 0 ? round2((room.totalMaintenanceCost / room.monthlyRate) * 100) : 0;

    return {
      ...room,
      tenantName: activeTenant?.name || null,
      dueDate: billing?.dueDate || null,
      paymentStatus: billing?.paymentStatus || null,
      depositAmount: activeTenant ? roundIdr(activeTenant.depositAmount ?? activeTenant.depositHeld ?? 0) : 0,
      lateFeePerDay: billing?.lateFeePerDay ?? DEFAULT_LATE_FEE_PER_DAY,
      accruedLateFee: billing?.accruedLateFee ?? 0,
      billing,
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
  const todayYmd = getTodayYmd();

  return state.tenants.map((t) => {
    const room = state.rooms.find((r) => r.id === t.roomId) || null;
    const billing =
      t.status === 'ACTIVE' && room ? evaluateTenantBilling(t, room, todayYmd) : null;
    return {
      ...t,
      depositAmount: roundIdr(t.depositAmount ?? t.depositHeld ?? 0),
      depositHeld: roundIdr(t.depositHeld ?? t.depositAmount ?? 0),
      ...(billing || {}),
      room,
    };
  });
}

/**
 * Menghitung ringkasan Aging Piutang (1–7 Hari, 8–30 Hari, > 30 Hari) & jadwal jatuh tempo terdekat.
 */
export function computeReceivablesAging(enrichedRooms) {
  const buckets = {
    '1-7': { key: '1-7', label: '1–7 Hari', count: 0, principalTotal: 0, lateFeeTotal: 0, grandTotal: 0, rooms: [] },
    '8-30': { key: '8-30', label: '8–30 Hari', count: 0, principalTotal: 0, lateFeeTotal: 0, grandTotal: 0, rooms: [] },
    '>30': { key: '>30', label: '> 30 Hari', count: 0, principalTotal: 0, lateFeeTotal: 0, grandTotal: 0, rooms: [] },
  };

  const occupiedWithBilling = enrichedRooms.filter(
    (r) => r.status === 'OCCUPIED' && r.activeTenant && r.billing
  );

  let totalOverdueCount = 0;
  let totalApproachingCount = 0;
  let totalPaidCount = 0;
  let totalPrincipalOverdue = 0;
  let totalAccruedLateFees = 0;

  for (const room of occupiedWithBilling) {
    const b = room.billing;
    if (b.paymentStatus === 'Menunggak') {
      totalOverdueCount += 1;
      totalPrincipalOverdue += b.principalDue;
      totalAccruedLateFees += b.accruedLateFee;
      if (b.agingBucket && buckets[b.agingBucket]) {
        const bucket = buckets[b.agingBucket];
        bucket.count += 1;
        bucket.principalTotal += b.principalDue;
        bucket.lateFeeTotal += b.accruedLateFee;
        bucket.grandTotal += b.totalAmountDue;
        bucket.rooms.push(room.roomNumber);
      }
    } else if (b.paymentStatus === 'Mendekati Jatuh Tempo') {
      totalApproachingCount += 1;
    } else {
      totalPaidCount += 1;
    }
  }

  // Urutkan jadwal jatuh tempo terdekat (menunggak paling lama -> mendekati jatuh tempo -> lunas)
  const upcomingSchedule = [...occupiedWithBilling].sort((a, b) =>
    String(a.billing.dueDate).localeCompare(String(b.billing.dueDate))
  );

  return {
    buckets: [buckets['1-7'], buckets['8-30'], buckets['>30']],
    summary: {
      totalOccupied: occupiedWithBilling.length,
      totalPaidCount,
      totalApproachingCount,
      totalOverdueCount,
      totalPrincipalOverdue,
      totalAccruedLateFees,
      totalCollectibleOverdue: totalPrincipalOverdue + totalAccruedLateFees,
    },
    upcomingSchedule,
  };
}

export function computeDashboardAnalytics(state, statements) {
  const enrichedRooms = computeEnrichedRooms(state);
  const aging = computeReceivablesAging(enrichedRooms);

  const totalRooms = enrichedRooms.length;
  const occupiedRooms = enrichedRooms.filter((r) => r.status === 'OCCUPIED').length;
  // Rasio kamar tepat waktu ('Lunas' dibanding total kamar terisi) -> komponen "Ketepatan Bayar" KOST-Index
  const paidOnTimeRoomsCount = aging.summary.totalPaidCount;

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
    occupiedRooms > 0 ? clamp((paidOnTimeRoomsCount / occupiedRooms) * 100, 0, 100) : 0;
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

  const sortedByMaint = [...enrichedRooms].sort(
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
              ? round2((sortedByMaint[0].totalMaintenanceCost / sortedByMaint[0].monthlyRate) * 100)
              : 0,
        }
      : null;

  const decisionAlerts = [];

  for (const room of enrichedRooms) {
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

  // Alert Tunggakan & Aging Piutang
  if (aging.summary.totalOverdueCount > 0) {
    decisionAlerts.push({
      id: 'OVERDUE_RECEIVABLES_ALERT',
      severity: 'HIGH',
      category: 'BILLING',
      title: `${aging.summary.totalOverdueCount} Kamar Menunggak (Total Tagihan Rp ${aging.summary.totalCollectibleOverdue.toLocaleString('id-ID')})`,
      message: `Terdapat tunggakan pokok Rp ${aging.summary.totalPrincipalOverdue.toLocaleString(
        'id-ID'
      )} dengan estimasi denda keterlambatan Rp ${aging.summary.totalAccruedLateFees.toLocaleString(
        'id-ID'
      )}.`,
      recommendedAction:
        'Buka tab Operasional & Kamar untuk mengirim pengingat WhatsApp dan mencatat pembayaran atau pengakuan denda akrual.',
    });
  } else if (aging.summary.totalApproachingCount > 0) {
    decisionAlerts.push({
      id: 'APPROACHING_DUE_ALERT',
      severity: 'MEDIUM',
      category: 'BILLING',
      title: `${aging.summary.totalApproachingCount} Kamar Mendekati Jatuh Tempo (≤ 3 Hari)`,
      message: 'Beberapa kamar akan jatuh tempo dalam 3 hari ke depan.',
      recommendedAction:
        'Kirim pengingat WhatsApp lebih awal agar rasio Ketepatan Bayar tetap optimal.',
    });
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
          detail: `${paidOnTimeRoomsCount}/${occupiedRooms} kamar Lunas tepat waktu (${aging.summary.totalOverdueCount} menunggak, ${aging.summary.totalApproachingCount} H-3)`,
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
      availableRooms: enrichedRooms.filter((r) => r.status === 'AVAILABLE').length,
      occupancyRatePercent: round2(occupancyScore),
      cashBalance,
      receivablesBalance,
      deferredRevenueBalance,
      depositLiabilityBalance,
      totalRevenue,
      operatingExpenses,
      netIncome: incomeStatement.netIncome,
      highestMaintenanceRoom,
      overdueRoomsCount: aging.summary.totalOverdueCount,
      approachingDueCount: aging.summary.totalApproachingCount,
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
 * Generator template pesan pengingat WhatsApp otomatis untuk pemilik kos.
 */
export function buildWhatsAppReminderMessage(room) {
  const tenant = room.activeTenant;
  const b = room.billing;
  if (!tenant || !b) return '';

  const fmt = (val) => `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;
  const principal = roundIdr(room.monthlyRate);
  const lateFee = b.daysOverdue > 0 ? b.accruedLateFee : 0;
  const total = principal + lateFee;

  const statusLine =
    b.daysOverdue > 0
      ? `Status: *Menunggak ${b.daysOverdue} hari* dari tanggal jatuh tempo.`
      : b.daysUntilDue === 0
      ? 'Status: *Jatuh tempo hari ini*.'
      : b.daysUntilDue <= 3
      ? `Status: *Mendekati jatuh tempo (H-${b.daysUntilDue})*.`
      : 'Status: Pengingat jadwal sewa bulan berikutnya.';

  const lines = [
    `Halo Kak *${tenant.name}*,`,
    '',
    `Berikut pengingat tagihan sewa kos untuk kamar *${room.roomNumber}* (${room.type}):`,
    `• Tanggal Jatuh Tempo: *${b.dueDate}*`,
    `• ${statusLine}`,
    `• Sewa Pokok Bulanan: ${fmt(principal)}`,
  ];

  if (lateFee > 0) {
    lines.push(
      `• Denda Keterlambatan (${b.daysOverdue} hari × ${fmt(b.lateFeePerDay)}/hari): ${fmt(lateFee)}`
    );
  }

  lines.push(`• *Total Tagihan: ${fmt(total)}*`);
  lines.push('');
  lines.push(
    'Mohon konfirmasi setelah melakukan pembayaran agar status kamar segera diperbarui menjadi *Lunas*. Terima kasih.'
  );
  lines.push('— Pengelola KOSTNARA');

  return lines.join('\n');
}

/**
 * Migrasi otomatis data localStorage lama (yang belum memiliki field dueDate/lateFeePerDay/dll)
 * agar tidak pernah terjadi error referensi saat membuka aplikasi.
 */
export function migrateLegacyState(parsed) {
  const todayYmd = getTodayYmd();
  const migrated = cloneState(parsed);
  let didMigrate = false;

  if (!Array.isArray(migrated.checkoutHistory)) {
    migrated.checkoutHistory = [];
    didMigrate = true;
  }

  // Hitung saldo Akun 201 yang tercatat di jurnal saat ini agar fallback depositAmount 100% konsisten dengan Neraca
  const booked201 = getNetCreditBalance(migrated.journals || [], '201');
  let allocatedDeposit = 0;

  migrated.tenants = (migrated.tenants || []).map((t, idx) => {
    const hasDue = Boolean(t.dueDate) && t.lateFeePerDay !== undefined && t.assessedLateFee !== undefined;
    const hasDepositAmount = t.depositAmount !== undefined && t.depositAmount !== null;
    if (hasDue && hasDepositAmount) {
      if (t.status === 'ACTIVE') allocatedDeposit += roundIdr(t.depositAmount);
      return t;
    }

    didMigrate = true;
    const room = (migrated.rooms || []).find((r) => r.id === t.roomId);

    // Sinkronkan depositAmount dari depositHeld yang sudah tercatat di Akun 201 agar Neraca tidak pernah pecah
    let resolvedDeposit = roundIdr(t.depositAmount ?? t.depositHeld ?? 0);
    if (t.status !== 'ACTIVE') {
      resolvedDeposit = 0;
    } else if (t.depositAmount === undefined && t.depositHeld === undefined) {
      // Hanya bila benar-benar data legacy tanpa depositHeld & tanpa depositAmount:
      // ambil dari sisa saldo 201 yang belum teralokasi (atau fallback 500rb + jurnal penyeimbang Dr 101 / Cr 201)
      const fallbackVal = room?.type === 'VIP' ? 1000000 : 500000;
      if (booked201 - allocatedDeposit >= fallbackVal) {
        resolvedDeposit = fallbackVal;
      } else {
        resolvedDeposit = fallbackVal;
        appendBalancedJournal(migrated, {
          date: new Date().toISOString(),
          description: `Migrasi Saldo Deposit Penghuni ${t.name} (${room?.roomNumber || '-'})`,
          referenceType: 'INIT',
          lines: [
            { accountCode: '101', debit: fallbackVal, credit: 0 },
            { accountCode: '201', debit: 0, credit: fallbackVal },
          ],
        });
      }
    }

    if (t.status === 'ACTIVE') {
      allocatedDeposit += resolvedDeposit;
    }

    const fallbackDueDate =
      t.status !== 'ACTIVE'
        ? null
        : t.isPaidOnTime === false
        ? addDaysYmd(todayYmd, -5)
        : idx % 5 === 4
        ? addDaysYmd(todayYmd, 2)
        : addDaysYmd(todayYmd, 20);

    const lateFeePerDay = roundIdr(t.lateFeePerDay ?? DEFAULT_LATE_FEE_PER_DAY);
    const evaluated =
      room && fallbackDueDate
        ? evaluateTenantBilling({ dueDate: fallbackDueDate, lateFeePerDay }, room, todayYmd)
        : { paymentStatus: 'Lunas', accruedLateFee: 0 };

    return {
      ...t,
      depositHeld: resolvedDeposit,
      depositAmount: resolvedDeposit,
      dueDate: t.dueDate ?? fallbackDueDate,
      paymentStatus: t.paymentStatus || evaluated.paymentStatus,
      lateFeePerDay,
      accruedLateFee: roundIdr(t.accruedLateFee ?? evaluated.accruedLateFee),
      assessedLateFee: roundIdr(t.assessedLateFee ?? 0),
      rentReceivablePosted: roundIdr(t.rentReceivablePosted ?? 0),
    };
  });

  if (didMigrate) {
    migrated.version = 3;
  }

  return { state: migrated, didMigrate };
}

/**
 * Muat state dari localStorage (dengan migrasi otomatis legacy data) atau otomatis seed bila kosong.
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
        const { state, didMigrate } = migrateLegacyState(parsed);
        if (didMigrate) {
          saveStateToStorage(state);
        }
        return state;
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
