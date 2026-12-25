/**
 * KELOLAKOSTT — Standalone Client-Side Accrual Accounting & Financial Intelligence Engine
 * 100% pure in-memory + localStorage engine (no external backend required).
 * Enforces ACID-like atomic state transitions and SUM(Debit) === SUM(Credit).
 *
 * Includes Full Modules:
 * - Due Date, Payment Status, Flexible Late Fee Policy, 3-Level WA, Digital Receipts
 * - Itemized Checkout, Berita Acara PDF, Deposit Deadline, checkoutHistory
 * - Full Financial Statements & Accrual-to-Cash Bridge + CSV/PDF Export
 * - 5-Pocket Smart Cash Allocation, Monthly Prive Target & Owner Draw (302)
 * - Owner Kost Profile (`kostProfile`) & Dynamic Room CRUD (Single/Batch/Edit/Delete)
 * - Auto-migration for legacy localStorage snapshots
 */

import {
  buildPaymentMethodWhatsAppLines,
  getDefaultPaymentMethod,
  hasBankPaymentInfo,
  isValidQrisDataUrl,
  resolveReceiptPaymentInfo,
} from '../utils/paymentUtils.js';

export const STORAGE_KEY = 'kelolakostt_standalone_v1';
const LEGACY_STORAGE_KEY = 'kostnara_standalone_v1';
export const DEFAULT_LATE_FEE_PER_DAY = 15000;
export const DEFAULT_LATE_FEE_POLICY = {
  gracePeriodDays: 3,
  dailyFeeAmount: 15000,
  maxFeePercentage: 20,
};

export const DEFAULT_KOST_PROFILE = {
  kostName: 'Rumah Kos Sejahtera',
  ownerName: 'Pemilik Kos',
  kostAddress: 'Jl. Merdeka No. 10',
  kostPhone: '0812-3456-7890',
  bankName: '',
  bankAccountNumber: '',
  bankAccountHolder: '',
  qrisImage: '',
  defaultPaymentNote: '',
};

export function normalizeKostProfile(profile) {
  const src = profile && typeof profile === 'object' ? profile : {};
  const rawQris = typeof src.qrisImage === 'string' ? src.qrisImage.trim() : '';

  return {
    kostName: String(src.kostName || '').trim() || DEFAULT_KOST_PROFILE.kostName,
    ownerName: String(src.ownerName || '').trim() || DEFAULT_KOST_PROFILE.ownerName,
    kostAddress: String(src.kostAddress || '').trim() || DEFAULT_KOST_PROFILE.kostAddress,
    kostPhone: String(src.kostPhone || '').trim() || DEFAULT_KOST_PROFILE.kostPhone,
    bankName: String(src.bankName || '').trim().slice(0, 60),
    bankAccountNumber: String(src.bankAccountNumber || '').replace(/\D/g, '').slice(0, 50),
    bankAccountHolder: String(src.bankAccountHolder || '').trim().slice(0, 100),
    qrisImage: isValidQrisDataUrl(rawQris) ? rawQris : '',
    defaultPaymentNote: String(src.defaultPaymentNote || '').trim().slice(0, 240),
  };
}

export const DEFAULT_CASH_ALLOCATION_RULES = {
  maintenanceReservePct: 5,
  taxReservePct: 0.5,
  monthlyOwnerDrawTarget: 2000000,
};

export const STANDARD_ROOM_FACILITIES = [
  'AC',
  'WiFi',
  'Kasur Springbed',
  'Lemari',
  'Kamar Mandi Dalam',
  'Water Heater',
];

export const ROOM_TYPE_PRESETS = [
  'Standard',
  'Deluxe AC',
  'VIP Kamar Mandi Dalam',
  'Eksklusif',
];

export function defaultFacilitiesForRoomType(type) {
  const upper = String(type || '').toUpperCase();
  if (upper.includes('VIP') || upper.includes('EKSKLUSIF')) {
    return ['AC', 'WiFi', 'Kasur Springbed', 'Lemari', 'Kamar Mandi Dalam', 'Water Heater'];
  }
  if (upper.includes('DELUXE')) {
    return ['AC', 'WiFi', 'Kasur Springbed', 'Lemari'];
  }
  return ['WiFi', 'Kasur Springbed', 'Lemari'];
}

export function defaultStandardDepositForRoom(room) {
  if (room?.standardDeposit !== undefined && room?.standardDeposit !== null) {
    return Math.max(0, roundIdr(room.standardDeposit));
  }
  const upper = String(room?.type || '').toUpperCase();
  return upper.includes('VIP') || upper.includes('EKSKLUSIF') ? 1000000 : 500000;
}

export function normalizeCashAllocationRules(rules) {
  const src = rules && typeof rules === 'object' ? rules : {};
  const maintRaw = Number(src.maintenanceReservePct);
  const taxRaw = Number(src.taxReservePct);
  const targetRaw = Number(src.monthlyOwnerDrawTarget);

  return {
    maintenanceReservePct: Number.isFinite(maintRaw)
      ? clamp(round2(maintRaw), 0, 50)
      : DEFAULT_CASH_ALLOCATION_RULES.maintenanceReservePct,
    taxReservePct: Number.isFinite(taxRaw)
      ? clamp(round2(taxRaw), 0, 30)
      : DEFAULT_CASH_ALLOCATION_RULES.taxReservePct,
    monthlyOwnerDrawTarget: Number.isFinite(targetRaw)
      ? Math.max(0, roundIdr(targetRaw))
      : DEFAULT_CASH_ALLOCATION_RULES.monthlyOwnerDrawTarget,
  };
}

export function normalizeLateFeePolicy(policy) {
  const src = policy && typeof policy === 'object' ? policy : {};
  const graceRaw = Number(src.gracePeriodDays);
  const dailyRaw = Number(src.dailyFeeAmount);
  const maxPctRaw = Number(src.maxFeePercentage);

  return {
    gracePeriodDays: Number.isFinite(graceRaw) ? clamp(Math.round(graceRaw), 0, 60) : DEFAULT_LATE_FEE_POLICY.gracePeriodDays,
    dailyFeeAmount: Number.isFinite(dailyRaw) ? Math.max(0, Math.round(dailyRaw)) : DEFAULT_LATE_FEE_POLICY.dailyFeeAmount,
    maxFeePercentage: Number.isFinite(maxPctRaw) ? clamp(round2(maxPctRaw), 0, 100) : DEFAULT_LATE_FEE_POLICY.maxFeePercentage,
  };
}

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
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function round2(num) {
  const n = Number(num);
  if (!Number.isFinite(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function clamp(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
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
 * Konversi angka Rupiah ke teks Terbilang Bahasa Indonesia untuk Kuitansi Digital Resmi.
 */
export function numberToTerbilangId(value) {
  const n = Math.abs(Math.round(Number(value || 0)));
  if (n === 0) return 'Nol Rupiah';

  const words = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas',
  ];

  function spell(num) {
    if (num < 12) return words[num];
    if (num < 20) return `${spell(num - 10)} Belas`;
    if (num < 100) {
      return `${spell(Math.floor(num / 10))} Puluh ${spell(num % 10)}`.trim();
    }
    if (num < 200) return `Seratus ${spell(num - 100)}`.trim();
    if (num < 1000) {
      return `${spell(Math.floor(num / 100))} Ratus ${spell(num % 100)}`.trim();
    }
    if (num < 2000) return `Seribu ${spell(num - 1000)}`.trim();
    if (num < 1000000) {
      return `${spell(Math.floor(num / 1000))} Ribu ${spell(num % 1000)}`.trim();
    }
    if (num < 1000000000) {
      return `${spell(Math.floor(num / 1000000))} Juta ${spell(num % 1000000)}`.trim();
    }
    return `${spell(Math.floor(num / 1000000000))} Miliar ${spell(num % 1000000000)}`.trim();
  }

  return `${spell(n).replace(/\s+/g, ' ').trim()} Rupiah`;
}

function formatBillingPeriodLabel(ymd) {
  const [y, m] = String(ymd || getTodayYmd()).split('-').map(Number);
  if (!y || !m) return String(ymd || '');
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1)
  );
}

function generateReceiptNumber(paymentDateYmd, existingReceipts = []) {
  const cleanYmd = String(paymentDateYmd || getTodayYmd());
  const ym = cleanYmd.slice(0, 7).replace('-', '');
  const seq = (Array.isArray(existingReceipts) ? existingReceipts.length : 0) + 1;
  return `KWT-${ym}-${String(seq).padStart(4, '0')}`;
}

/**
 * Hitung denda keterlambatan dengan kebijakan fleksibel (Grace Period & Max Cap %).
 */
export function calculateFlexibleLateFee(daysOverdue, monthlyRate, lateFeePolicy = DEFAULT_LATE_FEE_POLICY, customDailyFee = null) {
  const policy = normalizeLateFeePolicy(lateFeePolicy);
  const dailyFeeAmount =
    customDailyFee !== null && customDailyFee !== undefined
      ? Math.max(0, roundIdr(customDailyFee))
      : policy.dailyFeeAmount;
  const cleanOverdue = Math.max(0, Math.floor(Number(daysOverdue || 0)));
  const cleanMonthlyRent = Math.max(0, roundIdr(monthlyRate));
  const maxCap = Math.round((cleanMonthlyRent * policy.maxFeePercentage) / 100);

  if (cleanOverdue <= 0) {
    return {
      gracePeriodDays: policy.gracePeriodDays,
      dailyFeeAmount,
      maxFeePercentage: policy.maxFeePercentage,
      chargeableDays: 0,
      rawFee: 0,
      maxCap,
      calculatedLateFee: 0,
      isInGracePeriod: false,
      isMaxCapped: false,
    };
  }

  if (cleanOverdue <= policy.gracePeriodDays) {
    return {
      gracePeriodDays: policy.gracePeriodDays,
      dailyFeeAmount,
      maxFeePercentage: policy.maxFeePercentage,
      chargeableDays: 0,
      rawFee: 0,
      maxCap,
      calculatedLateFee: 0,
      isInGracePeriod: true,
      isMaxCapped: false,
    };
  }

  const chargeableDays = cleanOverdue - policy.gracePeriodDays;
  const rawFee = roundIdr(chargeableDays * dailyFeeAmount);
  const calculatedLateFee = Math.min(rawFee, maxCap);

  return {
    gracePeriodDays: policy.gracePeriodDays,
    dailyFeeAmount,
    maxFeePercentage: policy.maxFeePercentage,
    chargeableDays,
    rawFee,
    maxCap,
    calculatedLateFee,
    isInGracePeriod: false,
    isMaxCapped: maxCap > 0 && rawFee > maxCap,
  };
}

/**
 * Evaluasi status pembayaran kamar berdasarkan dueDate, hari berjalan, & lateFeePolicy.
 */
export function evaluateTenantBilling(tenant, room, todayYmd = getTodayYmd(), lateFeePolicy = DEFAULT_LATE_FEE_POLICY) {
  const policy = normalizeLateFeePolicy(lateFeePolicy);
  const dueDate = tenant?.dueDate || addDaysYmd(todayYmd, 20);
  const lateFeePerDay = roundIdr(policy.dailyFeeAmount);
  const assessedLateFee = roundIdr(tenant?.assessedLateFee || 0);
  const rentReceivablePosted = roundIdr(tenant?.rentReceivablePosted || 0);
  const monthlyRate = roundIdr(tenant?.contractMonthlyRate || room?.monthlyRate || 0);

  const daysUntilDue = diffCalendarDays(todayYmd, dueDate);

  let paymentStatus = 'Lunas';
  let daysOverdue = 0;
  let accruedLateFee = 0;
  let feeBreakdown = calculateFlexibleLateFee(0, monthlyRate, policy);

  if (daysUntilDue < 0) {
    daysOverdue = Math.abs(daysUntilDue);
    feeBreakdown = calculateFlexibleLateFee(daysOverdue, monthlyRate, policy);
    if (feeBreakdown.isInGracePeriod) {
      paymentStatus = 'Menunggak (Masa Tenggang)';
      accruedLateFee = Math.max(0, assessedLateFee);
    } else {
      paymentStatus = 'Menunggak';
      accruedLateFee = Math.max(feeBreakdown.calculatedLateFee, assessedLateFee);
    }
  } else if (daysUntilDue <= 3) {
    paymentStatus = 'Mendekati Jatuh Tempo';
    daysOverdue = 0;
    accruedLateFee = 0;
  } else {
    paymentStatus = 'Lunas';
    daysOverdue = 0;
    accruedLateFee = 0;
  }

  const isOverdue = daysOverdue > 0;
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
    isOverdue,
    isInGracePeriod: feeBreakdown.isInGracePeriod,
    isMaxCapped: feeBreakdown.isMaxCapped,
    gracePeriodDays: feeBreakdown.gracePeriodDays,
    chargeableDays: feeBreakdown.chargeableDays,
    rawFee: feeBreakdown.rawFee,
    maxCap: feeBreakdown.maxCap,
    maxFeePercentage: feeBreakdown.maxFeePercentage,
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
  const policy = normalizeLateFeePolicy(draft.lateFeePolicy);
  const evaluated = evaluateTenantBilling(
    {
      dueDate: resolvedDueDate,
      lateFeePerDay: cleanLateFeePerDay,
      accruedLateFee,
      assessedLateFee,
      rentReceivablePosted,
    },
    room,
    todayYmd,
    policy
  );

  const tenant = {
    id: nextId(draft.tenants),
    name: cleanName,
    phone: cleanPhone,
    roomId: room.id,
    checkInDate: typeof checkInDate === 'string' ? checkInDate : new Date(checkInDate).toISOString(),
    checkOutDate: null,
    contractMonthlyRate: monthlyRate,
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

export function applyUpdateLateFeePolicy(currentState, newPolicy) {
  const draft = cloneState(currentState);
  const normalized = normalizeLateFeePolicy(newPolicy);
  draft.lateFeePolicy = normalized;

  // Sinkronkan tarif harian pada penghuni aktif agar seragam dengan kebijakan kos
  for (const tenant of draft.tenants || []) {
    if (tenant.status === 'ACTIVE') {
      tenant.lateFeePerDay = normalized.dailyFeeAmount;
    }
  }

  return {
    nextState: draft,
    lateFeePolicy: normalized,
    message: `Kebijakan denda diperbarui: Masa tenggang ${normalized.gracePeriodDays} hari, Rp ${normalized.dailyFeeAmount.toLocaleString('id-ID')}/hari, batas maks ${normalized.maxFeePercentage}% sewa.`,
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

  const billing = evaluateTenantBilling(tenant, room, todayYmd, draft.lateFeePolicy);
  if (billing.daysOverdue <= 0 || billing.accruedLateFee <= 0) {
    throw new Error(
      billing.isInGracePeriod
        ? `Kamar ${room.roomNumber} masih dalam masa tenggang (${billing.daysOverdue}/${billing.gracePeriodDays} hari) sehingga belum dikenakan denda.`
        : `Kamar ${room.roomNumber} tidak dalam status menunggak berbayar sehingga tidak ada denda untuk diakui.`
    );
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
export function applyRecordRentPayment(
  currentState,
  roomId,
  includeLateFee = true,
  customLateFeePerDay = null,
  paymentMethod = null
) {
  const draft = cloneState(currentState);
  const todayYmd = getTodayYmd();
  const policy = normalizeLateFeePolicy(draft.lateFeePolicy);

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);

  const tenant = draft.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE');
  if (!tenant) throw new Error(`Kamar ${room.roomNumber} tidak memiliki penghuni aktif.`);

  const billing = evaluateTenantBilling(tenant, room, todayYmd, policy);
  const principalAmount = roundIdr(tenant.contractMonthlyRate || room.monthlyRate);
  const principalFromReceivable = Math.min(principalAmount, roundIdr(tenant.rentReceivablePosted || 0));
  const principalDirectRevenue = principalAmount - principalFromReceivable;

  const assessedLateFee = roundIdr(tenant.assessedLateFee || 0);
  let effectiveAccruedLateFee = billing.accruedLateFee;
  if (customLateFeePerDay !== null && customLateFeePerDay !== undefined) {
    const customFeeCalc = calculateFlexibleLateFee(
      billing.daysOverdue,
      principalAmount,
      policy,
      customLateFeePerDay
    );
    effectiveAccruedLateFee = customFeeCalc.isInGracePeriod
      ? Math.max(0, assessedLateFee)
      : Math.max(customFeeCalc.calculatedLateFee, assessedLateFee);
  }
  const lateFeeCharged = includeLateFee ? effectiveAccruedLateFee : 0;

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
  const postedJournal = appendBalancedJournal(draft, {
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
  const settledDueDate = billing.dueDate;
  let nextDueDate = addMonthsYmd(billing.dueDate, 1);
  while (diffCalendarDays(todayYmd, nextDueDate) <= 3) {
    nextDueDate = addMonthsYmd(nextDueDate, 1);
  }

  // Simpan Kuitansi Digital Otomatis ke paymentReceipts
  if (!Array.isArray(draft.paymentReceipts)) {
    draft.paymentReceipts = [];
  }
  const normalizedProfile = normalizeKostProfile(draft.kostProfile);
  const fallbackMethod = getDefaultPaymentMethod(normalizedProfile);
  const cleanMethod = String(paymentMethod || '').trim() || fallbackMethod;
  const paymentBankDetails =
    cleanMethod.toLowerCase().includes('transfer bank') && hasBankPaymentInfo(normalizedProfile)
      ? {
          bankName: normalizedProfile.bankName,
          bankAccountNumber: normalizedProfile.bankAccountNumber,
          bankAccountHolder: normalizedProfile.bankAccountHolder,
        }
      : null;

  const receipt = {
    id: nextId(draft.paymentReceipts),
    receiptNumber: generateReceiptNumber(todayYmd, draft.paymentReceipts),
    paymentDate: todayYmd,
    recordedAt: new Date().toISOString(),
    tenantId: tenant.id,
    tenantName: tenant.name,
    tenantPhone: tenant.phone,
    roomId: room.id,
    roomNumber: room.roomNumber,
    roomType: room.type,
    billingPeriod: `${formatBillingPeriodLabel(settledDueDate)} (${settledDueDate} s/d ${nextDueDate})`,
    baseRentAmount: principalAmount,
    lateFeePaid: lateFeeCharged,
    totalPaid: totalCashReceived,
    paymentMethod: cleanMethod,
    paymentBankDetails,
    journalId: postedJournal.id,
  };
  draft.paymentReceipts.unshift(receipt);

  tenant.dueDate = nextDueDate;
  tenant.paymentStatus = 'Lunas';
  tenant.accruedLateFee = 0;
  tenant.assessedLateFee = 0;
  tenant.rentReceivablePosted = 0;
  tenant.isPaidOnTime = true;

  return {
    nextState: draft,
    receipt,
    paymentSummary: {
      roomNumber: room.roomNumber,
      tenantName: tenant.name,
      principalAmount,
      lateFeeCharged,
      totalCashReceived,
      nextDueDate,
      receiptNumber: receipt.receiptNumber,
    },
    message: `Pembayaran ${room.roomNumber} (${tenant.name}) Rp ${totalCashReceived.toLocaleString('id-ID')} Lunas • Kuitansi ${receipt.receiptNumber} diterbitkan.`,
  };
}

/**
 * Helper murni (read-only) untuk menghitung rincian rekonsiliasi & baris jurnal majemuk Checkout
 * sehingga UI Modal Pratinjau Jurnal dan engine eksekusi menggunakan rumus 100% identik.
 */
export function buildCheckoutReconciliationPreview(
  room,
  tenant,
  checkoutData = {},
  todayYmd = getTodayYmd(),
  lateFeePolicy = DEFAULT_LATE_FEE_POLICY
) {
  const depositAmount = roundIdr(tenant?.depositAmount ?? tenant?.depositHeld ?? 0);
  const billing = evaluateTenantBilling(tenant, room, todayYmd, lateFeePolicy);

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
  const refundDeadlineDate =
    checkoutData.refundDeadlineDate || addDaysYmd(checkoutDate, 3);
  const evidencePhotoUrl = String(checkoutData.evidencePhotoUrl || '').trim();
  const notes = String(checkoutData.notes || '').trim();
  const preview = buildCheckoutReconciliationPreview(
    room,
    tenant,
    checkoutData,
    todayYmd,
    draft.lateFeePolicy
  );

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

  const nextCheckoutId = nextId(draft.checkoutHistory);
  const ymCheckout = String(checkoutDate).slice(0, 7).replace('-', '');
  const handoverNumber = `BA-${ymCheckout}-${String(nextCheckoutId).padStart(4, '0')}`;
  const refundStatus = preview.netRefund > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil';

  const historyEntry = {
    id: nextCheckoutId,
    handoverNumber,
    checkoutDate,
    refundDeadlineDate,
    refundStatus,
    refundTransferredAt: preview.netRefund > 0 ? null : new Date().toISOString(),
    evidencePhotoUrl,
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

export function applyMarkCheckoutRefundTransferred(currentState, checkoutId) {
  const draft = cloneState(currentState);
  if (!Array.isArray(draft.checkoutHistory)) {
    throw new Error('Riwayat checkout tidak ditemukan.');
  }

  const target = draft.checkoutHistory.find((entry) => Number(entry.id) === Number(checkoutId));
  if (!target) {
    throw new Error(`Data checkout #${checkoutId} tidak ditemukan.`);
  }

  if (target.refundStatus === 'Sudah Ditransfer' || target.refundStatus === 'Selesai / Nihil') {
    throw new Error(`Pengembalian deposit ${target.roomNumber} (${target.tenantName}) sudah berstatus selesai.`);
  }

  target.refundStatus = 'Sudah Ditransfer';
  target.refundTransferredAt = new Date().toISOString();

  return {
    nextState: draft,
    historyEntry: target,
    message: `Pengembalian sisa deposit ${target.roomNumber} (${target.tenantName}) Rp ${roundIdr(target.netRefund).toLocaleString('id-ID')} ditandai Sudah Ditransfer.`,
  };
}

/**
 * Update Profil Identitas Properti Kos Pemilik (`kostProfile`)
 */
export function applyUpdateKostProfile(currentState, newProfile) {
  const draft = cloneState(currentState);
  const merged = {
    ...(draft.kostProfile || {}),
    ...(newProfile && typeof newProfile === 'object' ? newProfile : {}),
  };
  const normalized = normalizeKostProfile(merged);
  draft.kostProfile = normalized;

  return {
    nextState: draft,
    kostProfile: normalized,
    message: `Profil kos "${normalized.kostName}" berhasil diperbarui.`,
  };
}

/**
 * Tambah 1 Unit Kamar Baru (`addRoom`) berstatus Kosong ('AVAILABLE')
 */
export function applyAddRoom(
  currentState,
  { roomNumber, roomType, type, baseRent, standardDeposit, facilities } = {}
) {
  const draft = cloneState(currentState);
  const cleanNumber = String(roomNumber || '').trim().toUpperCase();
  if (!cleanNumber) {
    throw new Error('Nomor kamar wajib diisi (misal: K-11 atau B-01).');
  }

  const duplicate = (draft.rooms || []).some(
    (r) => String(r.roomNumber || '').trim().toUpperCase() === cleanNumber
  );
  if (duplicate) {
    throw new Error(`Nomor kamar "${cleanNumber}" sudah terdaftar. Gunakan nomor kamar lain.`);
  }

  const cleanType = String(roomType || type || 'Standard').trim() || 'Standard';
  const cleanRent = roundIdr(baseRent);
  if (cleanRent <= 0) {
    throw new Error('Tarif sewa bulanan standar harus lebih besar dari Rp 0.');
  }

  const cleanDeposit =
    standardDeposit !== undefined && standardDeposit !== null && standardDeposit !== ''
      ? Math.max(0, roundIdr(standardDeposit))
      : defaultStandardDepositForRoom({ type: cleanType });

  const cleanFacilities =
    Array.isArray(facilities) && facilities.length > 0
      ? Array.from(new Set(facilities.map((f) => String(f || '').trim()).filter(Boolean)))
      : defaultFacilitiesForRoomType(cleanType);

  const newRoom = {
    id: nextId(draft.rooms),
    roomNumber: cleanNumber,
    type: cleanType,
    baseRent: cleanRent,
    monthlyRate: cleanRent,
    standardDeposit: cleanDeposit,
    facilities: cleanFacilities,
    status: 'AVAILABLE',
    totalMaintenanceCost: 0,
  };

  draft.rooms.push(newRoom);

  return {
    nextState: draft,
    room: newRoom,
    message: `Kamar ${newRoom.roomNumber} (${newRoom.type} — Rp ${cleanRent.toLocaleString('id-ID')}/bln) berhasil ditambahkan.`,
  };
}

/**
 * Tambah Banyak Kamar Sekaligus (`addBulkRooms` / Batch Setup)
 */
export function applyAddBulkRooms(
  currentState,
  { prefix = 'B-', startNumber = 1, count = 5, roomType, type, baseRent, standardDeposit, facilities } = {}
) {
  const draft = cloneState(currentState);
  const cleanPrefix = String(prefix ?? '').trim().toUpperCase();
  const startNum = Math.max(1, Math.floor(Number(startNumber || 1)));
  const totalCount = Math.floor(Number(count || 0));

  if (totalCount < 1 || totalCount > 100) {
    throw new Error('Jumlah kamar batch harus antara 1 s.d. 100 unit.');
  }

  const cleanType = String(roomType || type || 'Standard').trim() || 'Standard';
  const cleanRent = roundIdr(baseRent);
  if (cleanRent <= 0) {
    throw new Error('Tarif sewa bulanan standar harus lebih besar dari Rp 0.');
  }

  const cleanDeposit =
    standardDeposit !== undefined && standardDeposit !== null && standardDeposit !== ''
      ? Math.max(0, roundIdr(standardDeposit))
      : defaultStandardDepositForRoom({ type: cleanType });

  const cleanFacilities =
    Array.isArray(facilities) && facilities.length > 0
      ? Array.from(new Set(facilities.map((f) => String(f || '').trim()).filter(Boolean)))
      : defaultFacilitiesForRoomType(cleanType);

  const existingNumbers = new Set(
    (draft.rooms || []).map((r) => String(r.roomNumber || '').trim().toUpperCase())
  );

  const plannedNumbers = [];
  const conflicts = [];
  for (let i = 0; i < totalCount; i += 1) {
    const num = startNum + i;
    const code = `${cleanPrefix}${String(num).padStart(2, '0')}`;
    if (existingNumbers.has(code)) {
      conflicts.push(code);
    } else {
      plannedNumbers.push(code);
      existingNumbers.add(code);
    }
  }

  if (conflicts.length > 0) {
    throw new Error(
      `Nomor kamar berikut sudah terdaftar: ${conflicts.slice(0, 5).join(', ')}. Ubah prefix atau nomor mulai agar tidak duplikat.`
    );
  }

  let nextRoomId = nextId(draft.rooms);
  const createdRooms = [];
  for (const code of plannedNumbers) {
    const rm = {
      id: nextRoomId,
      roomNumber: code,
      type: cleanType,
      baseRent: cleanRent,
      monthlyRate: cleanRent,
      standardDeposit: cleanDeposit,
      facilities: [...cleanFacilities],
      status: 'AVAILABLE',
      totalMaintenanceCost: 0,
    };
    nextRoomId += 1;
    draft.rooms.push(rm);
    createdRooms.push(rm);
  }

  const firstCode = createdRooms[0]?.roomNumber;
  const lastCode = createdRooms[createdRooms.length - 1]?.roomNumber;

  return {
    nextState: draft,
    rooms: createdRooms,
    message: `${createdRooms.length} unit kamar baru (${firstCode} s/d ${lastCode}) tipe ${cleanType} berhasil ditambahkan.`,
  };
}

/**
 * Hapus Unit Kamar (`deleteRoom`) — HANYA diizinkan jika kamar berstatus Kosong ('AVAILABLE')
 * dan tidak memiliki penghuni aktif maupun saldo deposit aktif.
 */
export function applyDeleteRoom(currentState, roomId) {
  const draft = cloneState(currentState);
  const roomIndex = (draft.rooms || []).findIndex((r) => Number(r.id) === Number(roomId));
  if (roomIndex === -1) {
    throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);
  }

  const room = draft.rooms[roomIndex];
  const activeTenant = (draft.tenants || []).find(
    (t) => Number(t.roomId) === Number(room.id) && t.status === 'ACTIVE'
  );
  const activeDeposit = roundIdr(activeTenant?.depositAmount ?? activeTenant?.depositHeld ?? 0);

  if (room.status !== 'AVAILABLE' || activeTenant || activeDeposit > 0) {
    throw new Error(
      `Kamar ${room.roomNumber} tidak dapat dihapus karena masih berstatus Terisi${
        activeTenant ? ` oleh ${activeTenant.name}` : ''
      } atau memiliki saldo deposit aktif (Akun 201). Lakukan proses Checkout terlebih dahulu.`
    );
  }

  draft.rooms.splice(roomIndex, 1);

  return {
    nextState: draft,
    deletedRoom: room,
    message: `Unit kamar ${room.roomNumber} (${room.type}) berhasil dihapus dari daftar kamar.`,
  };
}

/**
 * PAKET B + MANAJEMEN DINAMIS: Editor Nomor, Spesifikasi Fasilitas, & Harga Kamar
 * (Aman Terhadap Kontrak Akrual)
 */
export function applyUpdateRoomSpecsAndPricing(currentState, roomId, specData = {}) {
  const draft = cloneState(currentState);
  const todayYmd = getTodayYmd();

  const room = draft.rooms.find((r) => Number(r.id) === Number(roomId));
  if (!room) throw new Error(`Kamar dengan ID ${roomId} tidak ditemukan.`);

  const requestedNumber =
    specData.roomNumber !== undefined
      ? String(specData.roomNumber || '').trim().toUpperCase()
      : room.roomNumber;
  if (!requestedNumber) {
    throw new Error('Nomor kamar tidak boleh kosong.');
  }
  const duplicateNumber = draft.rooms.some(
    (r) =>
      Number(r.id) !== Number(room.id) &&
      String(r.roomNumber || '').trim().toUpperCase() === requestedNumber
  );
  if (duplicateNumber) {
    throw new Error(`Nomor kamar "${requestedNumber}" sudah digunakan kamar lain.`);
  }

  const cleanType =
    String(specData.roomType || specData.type || room.type || 'Standard').trim() || 'Standard';
  const cleanFacilities = Array.isArray(specData.facilities)
    ? Array.from(new Set(specData.facilities.map((f) => String(f || '').trim()).filter(Boolean)))
    : Array.isArray(room.facilities)
    ? room.facilities
    : defaultFacilitiesForRoomType(cleanType);
  const newBaseRent = roundIdr(specData.baseRent ?? specData.monthlyRate ?? room.monthlyRate);
  const newStandardDeposit = Math.max(0, roundIdr(specData.standardDeposit ?? defaultStandardDepositForRoom(room)));
  const cleanReason = String(specData.reason || '').trim();
  const applyToCurrentTenantNextCycle = Boolean(
    specData.applyToCurrentTenant ?? specData.applyToCurrentTenantNextCycle
  );

  if (newBaseRent <= 0) {
    throw new Error('Tarif sewa bulanan standar baru harus lebih besar dari Rp 0.');
  }

  const oldPrice = roundIdr(room.baseRent ?? room.monthlyRate);
  const activeTenant = draft.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE');

  if (activeTenant && applyToCurrentTenantNextCycle && Number(activeTenant.prepaidMonthsRemaining || 0) > 0) {
    throw new Error(
      `Penghuni ${activeTenant.name} (${room.roomNumber}) memiliki sewa dibayar di muka (${activeTenant.prepaidMonthsRemaining} bulan pada Akun 202). Tarif kontrak berjalan tidak boleh diubah di tengah periode agar amortisasi akrual tetap seimbang.`
    );
  }

  // Simpan kunci kontrak lama sebelum memperbarui tarif standar kamar
  let didApplyToTenant = false;
  if (activeTenant) {
    if (!activeTenant.contractMonthlyRate) {
      activeTenant.contractMonthlyRate = oldPrice;
    }
    if (applyToCurrentTenantNextCycle && Number(activeTenant.prepaidMonthsRemaining || 0) === 0) {
      activeTenant.contractMonthlyRate = newBaseRent;
      didApplyToTenant = true;
    }
  }

  room.roomNumber = requestedNumber;
  room.type = cleanType;
  room.facilities = cleanFacilities;
  room.baseRent = newBaseRent;
  room.monthlyRate = newBaseRent;
  room.standardDeposit = newStandardDeposit;

  let priceHistoryEntry = null;
  if (newBaseRent !== oldPrice) {
    if (!Array.isArray(draft.roomPriceHistory)) {
      draft.roomPriceHistory = [];
    }
    priceHistoryEntry = {
      id: nextId(draft.roomPriceHistory),
      date: todayYmd,
      recordedAt: new Date().toISOString(),
      roomId: room.id,
      roomNumber: room.roomNumber,
      oldPrice,
      newPrice: newBaseRent,
      reason: cleanReason || 'Penyesuaian spesifikasi & tarif kamar',
      appliedToCurrentTenant: didApplyToTenant,
    };
    draft.roomPriceHistory.unshift(priceHistoryEntry);
  }

  const priceNote =
    newBaseRent !== oldPrice
      ? didApplyToTenant
        ? ` Tarif standar diperbarui ${oldPrice.toLocaleString('id-ID')} → ${newBaseRent.toLocaleString('id-ID')} (berlaku untuk tagihan bulan depan penghuni aktif).`
        : activeTenant
        ? ` Tarif standar baru Rp ${newBaseRent.toLocaleString('id-ID')} berlaku untuk kontrak berikutnya; kontrak aktif ${activeTenant.name} tetap terkunci Rp ${roundIdr(activeTenant.contractMonthlyRate).toLocaleString('id-ID')}.`
        : ` Tarif standar baru Rp ${newBaseRent.toLocaleString('id-ID')}.`
      : '';

  return {
    nextState: draft,
    room,
    priceHistoryEntry,
    message: `Spesifikasi & harga kamar ${room.roomNumber} berhasil diperbarui.${priceNote}`,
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
    const rate = roundIdr(tenant.contractMonthlyRate || room?.monthlyRate || 0);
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

/**
 * TAHAP 4: Pencatatan Penarikan Pribadi Pemilik / Prive (`recordOwnerDraw`)
 * - Validasi: amount > 0 dan amount <= saldo Kas aktual (Akun 101)
 * - Jurnal otomatis: Debit 302 Prive / Kredit 101 Kas
 */
export function applyOwnerDraw(currentState, amount, notes = '') {
  const draft = cloneState(currentState);
  const cleanAmount = roundIdr(amount);
  const cleanNotes = String(notes || '').trim();

  if (cleanAmount <= 0) {
    throw new Error('Nominal penarikan Prive harus lebih besar dari Rp 0.');
  }

  // Hitung saldo Kas (Akun 101) aktual dari buku besar jurnal
  let cashDebit = 0;
  let cashCredit = 0;
  for (const j of draft.journals) {
    for (const l of j.lines) {
      if (l.accountCode === '101') {
        cashDebit += roundIdr(l.debit);
        cashCredit += roundIdr(l.credit);
      }
    }
  }
  const currentCashBalance = roundIdr(cashDebit - cashCredit);

  if (cleanAmount > currentCashBalance) {
    throw new Error(
      `Nominal penarikan Prive (Rp ${cleanAmount.toLocaleString('id-ID')}) melebihi saldo Kas aktual di Akun 101 (Rp ${currentCashBalance.toLocaleString('id-ID')}).`
    );
  }

  const descSuffix = cleanNotes ? ` — ${cleanNotes}` : '';
  const journal = appendBalancedJournal(draft, {
    date: new Date().toISOString(),
    description: `Penarikan Pribadi Pemilik (Prive)${descSuffix}`,
    referenceType: 'PRIVE',
    lines: [
      { accountCode: '302', debit: cleanAmount, credit: 0 },
      { accountCode: '101', debit: 0, credit: cleanAmount },
    ],
  });

  return {
    nextState: draft,
    journal,
    amountDrawn: cleanAmount,
    remainingCash: currentCashBalance - cleanAmount,
    message: `Penarikan Prive sebesar Rp ${cleanAmount.toLocaleString('id-ID')} berhasil dijurnal (Dr 302 Prive / Cr 101 Kas).`,
  };
}

export function applyUpdateCashAllocationRules(currentState, newRules) {
  const draft = cloneState(currentState);
  const normalized = normalizeCashAllocationRules(newRules);
  draft.cashAllocationRules = normalized;

  return {
    nextState: draft,
    cashAllocationRules: normalized,
    message: `Aturan alokasi kas diperbarui: Cadangan Perawatan ${normalized.maintenanceReservePct}%, Cadangan Pajak ${normalized.taxReservePct}%, Target Prive Rp ${normalized.monthlyOwnerDrawTarget.toLocaleString('id-ID')}/bln.`,
  };
}

/**
 * TAHAP 4 + PAKET B: Kalkulasi Rekomendasi Alokasi Kas Cerdas (5 Kantong Kas Akrual) & Target Prive Bulanan
 * Membagi Total Kas Tunai/Bank (Akun 101) menjadi 5 pos rekomendasi:
 *   1. Kantong 1 — Dana Titipan Deposit (Akun 201 — Wajib Kunci 100%)
 *   2. Kantong 2 — Cadangan Sewa Dibayar di Muka (Akun 202)
 *   3. Kantong 3 — Cadangan Perawatan Fasilitas (Akun 104 + maintenanceReservePct% dari Pendapatan Sewa 401)
 *   4. Kantong 4 — Cadangan Pajak Usaha (taxReservePct% dari Pendapatan Sewa 401)
 *   5. Kantong 5 — Kas Bebas Aman Ditarik Pemilik (Safe-to-Spend) = Total Kas - (Pos 1..4)
 */
export function computeCashAllocation(
  statements,
  rules = DEFAULT_CASH_ALLOCATION_RULES,
  journals = null
) {
  const { accountBalances } = statements;
  const normalizedRules = normalizeCashAllocationRules(rules);

  const totalCash = Math.max(0, roundIdr(accountBalances['101']?.balance || 0));
  const depositLocked = Math.max(0, roundIdr(accountBalances['201']?.balance || 0));
  const unearnedReserve = Math.max(0, roundIdr(accountBalances['202']?.balance || 0));
  const recognizedRentRevenue = Math.max(0, roundIdr(accountBalances['401']?.balance || 0));

  const accumulatedDepreciation = Math.max(0, roundIdr(accountBalances['104']?.balance || 0));
  const revenueMaintenanceReserve = roundIdr(
    (recognizedRentRevenue * normalizedRules.maintenanceReservePct) / 100
  );
  const facilityMaintenanceReserve = roundIdr(accumulatedDepreciation + revenueMaintenanceReserve);

  const taxReserve = roundIdr((recognizedRentRevenue * normalizedRules.taxReservePct) / 100);

  const totalReserved = roundIdr(
    depositLocked + unearnedReserve + facilityMaintenanceReserve + taxReserve
  );
  const rawFreeCash = roundIdr(totalCash - totalReserved);
  const isCashDeficit = rawFreeCash < 0;
  const safeToSpend = isCashDeficit ? 0 : rawFreeCash;
  const deficitAmount = isCashDeficit ? Math.abs(rawFreeCash) : 0;

  // Hitung penarikan Prive (Akun 302) khusus bulan berjalan untuk membandingkan dengan target bulanan
  const currentYm = getTodayYmd().slice(0, 7);
  const sourceJournals = Array.isArray(journals) ? journals : statements.generalJournal || [];
  let currentMonthOwnerDraw = 0;
  for (const j of sourceJournals) {
    const jYm = formatDateYmd(j.date || getTodayYmd()).slice(0, 7);
    if (jYm !== currentYm) continue;
    for (const l of j.lines || []) {
      if (l.accountCode === '302') {
        currentMonthOwnerDraw += roundIdr(l.debit) - roundIdr(l.credit);
      }
    }
  }
  currentMonthOwnerDraw = Math.max(0, roundIdr(currentMonthOwnerDraw));
  const monthlyOwnerDrawTarget = normalizedRules.monthlyOwnerDrawTarget;
  const monthlyDrawTargetPercent =
    monthlyOwnerDrawTarget > 0
      ? round2((currentMonthOwnerDraw / monthlyOwnerDrawTarget) * 100)
      : 0;

  const pctOfCash = (amt) =>
    totalCash > 0 ? Math.round((amt / totalCash) * 1000) / 10 : 0;

  // Proporsi visual Stacked Progress Bar (total bar selalu 100% dari basis perbandingan)
  const barDenominator = Math.max(totalCash, totalReserved, 1);
  const barPct = (amt) => Math.round((amt / barDenominator) * 1000) / 10;

  const pockets = [
    {
      id: 'deposit',
      number: 1,
      accountCode: 'Akun 201',
      name: 'Dana Titipan Deposit',
      badge: 'Wajib Dikunci 100%',
      amount: depositLocked,
      percentOfCash: pctOfCash(depositLocked),
      barPercent: barPct(depositLocked),
      colorHex: '#141514',
      storageAdvice: 'Sub-Rekening / Kantong Khusus Deposit (Tidak Boleh Disentuh)',
      description:
        'Milik penghuni yang wajib dikembalikan saat checkout. Dilarang dipakai operasional atau pribadi.',
    },
    {
      id: 'unearned',
      number: 2,
      accountCode: 'Akun 202',
      name: 'Cadangan Sewa Dibayar di Muka',
      badge: 'Operasional Masa Depan',
      amount: unearnedReserve,
      percentOfCash: pctOfCash(unearnedReserve),
      barPercent: barPct(unearnedReserve),
      colorHex: '#2F5D62',
      storageAdvice: 'Rekening Operasional Kos (Pencairan Bertahap)',
      description:
        'Sewa 3/6/12 bulan yang diterima di depan. Baru diakui bertahap saat Tutup Buku bulanan.',
    },
    {
      id: 'maintenance_asset',
      number: 3,
      accountCode: `Akun 104 + ${normalizedRules.maintenanceReservePct}% (401)`,
      name: 'Cadangan Perawatan Fasilitas',
      badge: 'Sinking Fund Aset',
      amount: facilityMaintenanceReserve,
      percentOfCash: pctOfCash(facilityMaintenanceReserve),
      barPercent: barPct(facilityMaintenanceReserve),
      colorHex: '#B45309',
      storageAdvice: 'Sinking Fund Perawatan & Penggantian Fasilitas Kamar',
      description: `Akumulasi penyusutan (${accumulatedDepreciation.toLocaleString('id-ID')}) + ${normalizedRules.maintenanceReservePct}% pendapatan sewa (${revenueMaintenanceReserve.toLocaleString('id-ID')}).`,
    },
    {
      id: 'tax_reserve',
      number: 4,
      accountCode: `${normalizedRules.taxReservePct}% Pendapatan (401)`,
      name: 'Cadangan Pajak Usaha',
      badge: 'Pajak UMKM / Sewa',
      amount: taxReserve,
      percentOfCash: pctOfCash(taxReserve),
      barPercent: barPct(taxReserve),
      colorHex: '#6D28D9',
      storageAdvice: 'Kantong Setoran Pajak Bulanan / Tahunan',
      description: `Sisihan ${normalizedRules.taxReservePct}% dari pendapatan sewa diakui (Akun 401: Rp ${recognizedRentRevenue.toLocaleString('id-ID')}).`,
    },
    {
      id: 'safe_to_spend',
      number: 5,
      accountCode: 'Safe-to-Spend (302)',
      name: 'Kas Bebas Aman Ditarik Pemilik',
      badge: isCashDeficit ? 'Defisit Likuiditas' : 'Aman untuk Prive',
      amount: safeToSpend,
      percentOfCash: pctOfCash(safeToSpend),
      barPercent: barPct(safeToSpend),
      colorHex: '#0F5132',
      storageAdvice: 'Rekening Pribadi Pemilik (Prive Terukur)',
      description: isCashDeficit
        ? 'Belum ada kas bebas yang aman ditarik karena total kas lebih kecil dari kewajiban & cadangan.'
        : 'Sisa kas bersih setelah seluruh deposit, sewa di muka, perawatan, dan pajak diamankan.',
    },
  ];

  return {
    totalCash,
    totalReserved,
    safeToSpend,
    rawFreeCash,
    isCashDeficit,
    deficitAmount,
    recognizedRentRevenue,
    accumulatedDepreciation,
    revenueMaintenanceReserve,
    taxReserve,
    ownerDrawsTotal: roundIdr(accountBalances['302']?.balance || 0),
    currentMonthOwnerDraw,
    monthlyOwnerDrawTarget,
    monthlyDrawTargetPercent,
    rules: normalizedRules,
    pockets,
  };
}

/**
 * Membuat state bersih (Rp 0, 0 kamar, 0 penghuni, 0 jurnal) untuk setup profil kos baru.
 */
export function createEmptyState(newProfile = {}) {
  const normalizedProfile = normalizeKostProfile(newProfile);
  return {
    version: 6,
    isCleanStart: true,
    kostProfile: normalizedProfile,
    rooms: [],
    tenants: [],
    expenses: [],
    journals: [],
    checkoutHistory: [],
    paymentReceipts: [],
    roomPriceHistory: [],
    lateFeePolicy: { ...DEFAULT_LATE_FEE_POLICY },
    cashAllocationRules: { ...DEFAULT_CASH_ALLOCATION_RULES },
    lastFairBillSplit: null,
  };
}

/* ============================================================================
   SEED DATA GENERATOR (10 Kamar + Variasi Lunas, Mendekati Jatuh Tempo, Menunggak 1-7 & 8-30 Hari)
   ============================================================================ */
export function createSeededState() {
  const todayYmd = getTodayYmd();

  let state = {
    version: 6,
    kostProfile: { ...DEFAULT_KOST_PROFILE },
    rooms: [
      { id: 1, roomNumber: 'K-01', type: 'VIP Kamar Mandi Dalam', baseRent: 1100000, monthlyRate: 1100000, standardDeposit: 1000000, facilities: defaultFacilitiesForRoomType('VIP'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 2, roomNumber: 'K-02', type: 'Standard', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Standard'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 3, roomNumber: 'K-03', type: 'Deluxe AC', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Deluxe AC'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 4, roomNumber: 'K-04', type: 'Deluxe AC', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Deluxe AC'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 5, roomNumber: 'K-05', type: 'VIP Kamar Mandi Dalam', baseRent: 1100000, monthlyRate: 1100000, standardDeposit: 1000000, facilities: defaultFacilitiesForRoomType('VIP'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 6, roomNumber: 'K-06', type: 'Standard', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Standard'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 7, roomNumber: 'K-07', type: 'Standard', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Standard'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 8, roomNumber: 'K-08', type: 'VIP Kamar Mandi Dalam', baseRent: 1100000, monthlyRate: 1100000, standardDeposit: 1000000, facilities: defaultFacilitiesForRoomType('VIP'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 9, roomNumber: 'K-09', type: 'Standard', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Standard'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
      { id: 10, roomNumber: 'K-10', type: 'Deluxe AC', baseRent: 800000, monthlyRate: 800000, standardDeposit: 500000, facilities: defaultFacilitiesForRoomType('Deluxe AC'), status: 'AVAILABLE', totalMaintenanceCost: 0 },
    ],
    tenants: [],
    expenses: [],
    journals: [],
    checkoutHistory: [],
    paymentReceipts: [],
    roomPriceHistory: [],
    lateFeePolicy: { ...DEFAULT_LATE_FEE_POLICY },
    cashAllocationRules: { ...DEFAULT_CASH_ALLOCATION_RULES },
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

  // 3 Kuitansi Digital Dummy Awal (merepresentasikan pembayaran sewa kamar Lunas yang sudah terjurnal di atas)
  const ymSeed = todayYmd.slice(0, 7).replace('-', '');
  state.paymentReceipts = [
    {
      id: 3,
      receiptNumber: `KWT-${ymSeed}-0003`,
      paymentDate: addDaysYmd(todayYmd, -12),
      recordedAt: `${addDaysYmd(todayYmd, -12)}T11:05:00.000Z`,
      tenantId: 3,
      tenantName: 'Nadia Putri',
      tenantPhone: '081234560003',
      roomId: 3,
      roomNumber: 'K-03',
      roomType: 'STANDAR',
      billingPeriod: `${formatBillingPeriodLabel(todayYmd)} (Sewa Bulanan)`,
      baseRentAmount: 800000,
      lateFeePaid: 0,
      totalPaid: 800000,
      paymentMethod: 'QRIS / E-Wallet',
      journalId: 6,
    },
    {
      id: 2,
      receiptNumber: `KWT-${ymSeed}-0002`,
      paymentDate: addDaysYmd(todayYmd, -30),
      recordedAt: `${addDaysYmd(todayYmd, -30)}T09:20:00.000Z`,
      tenantId: 5,
      tenantName: 'Aulia Rahman',
      tenantPhone: '081234560005',
      roomId: 5,
      roomNumber: 'K-05',
      roomType: 'VIP',
      billingPeriod: `${formatBillingPeriodLabel(addDaysYmd(todayYmd, -30))} (Termin 3 Bulan)`,
      baseRentAmount: 3300000,
      lateFeePaid: 0,
      totalPaid: 3300000,
      paymentMethod: 'Transfer Bank',
      journalId: 9,
    },
    {
      id: 1,
      receiptNumber: `KWT-${ymSeed}-0001`,
      paymentDate: addDaysYmd(todayYmd, -32),
      recordedAt: `${addDaysYmd(todayYmd, -32)}T09:10:00.000Z`,
      tenantId: 1,
      tenantName: 'Dimas Pratama',
      tenantPhone: '081234560001',
      roomId: 1,
      roomNumber: 'K-01',
      roomType: 'VIP',
      billingPeriod: `${formatBillingPeriodLabel(addDaysYmd(todayYmd, -32))} (Termin 6 Bulan)`,
      baseRentAmount: 6600000,
      lateFeePaid: 0,
      totalPaid: 6600000,
      paymentMethod: 'Transfer Bank',
      journalId: 2,
    },
  ];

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
  const policy = normalizeLateFeePolicy(state.lateFeePolicy);

  return state.rooms.map((room) => {
    const rawTenant =
      state.tenants.find((t) => t.roomId === room.id && t.status === 'ACTIVE') || null;
    const billing = rawTenant ? evaluateTenantBilling(rawTenant, room, todayYmd, policy) : null;
    const activeTenant = rawTenant && billing ? { ...rawTenant, ...billing } : null;

    const effectiveMonthlyRate = roundIdr(
      activeTenant?.contractMonthlyRate || room.baseRent || room.monthlyRate
    );
    const maintenanceRatioPercent =
      effectiveMonthlyRate > 0 ? round2((room.totalMaintenanceCost / effectiveMonthlyRate) * 100) : 0;

    return {
      ...room,
      baseRent: roundIdr(room.baseRent ?? room.monthlyRate),
      monthlyRate: roundIdr(room.monthlyRate ?? room.baseRent),
      standardDeposit: defaultStandardDepositForRoom(room),
      facilities: Array.isArray(room.facilities)
        ? room.facilities
        : defaultFacilitiesForRoomType(room.type),
      contractMonthlyRate: activeTenant ? effectiveMonthlyRate : null,
      tenantName: activeTenant?.name || null,
      dueDate: billing?.dueDate || null,
      paymentStatus: billing?.paymentStatus || null,
      depositAmount: activeTenant ? roundIdr(activeTenant.depositAmount ?? activeTenant.depositHeld ?? 0) : 0,
      lateFeePerDay: billing?.lateFeePerDay ?? DEFAULT_LATE_FEE_PER_DAY,
      accruedLateFee: billing?.accruedLateFee ?? 0,
      billing,
      activeTenant,
      unitEconomics: {
        monthlyRate: effectiveMonthlyRate,
        totalMaintenanceCost: room.totalMaintenanceCost,
        maintenanceRatioPercent,
        isVampireRoomWarning: maintenanceRatioPercent > 30,
        estimatedNetUnitContribution:
          room.status === 'OCCUPIED'
            ? effectiveMonthlyRate - room.totalMaintenanceCost
            : -room.totalMaintenanceCost,
      },
    };
  });
}

export function computeEnrichedTenants(state) {
  const todayYmd = getTodayYmd();
  const policy = normalizeLateFeePolicy(state.lateFeePolicy);

  return state.tenants.map((t) => {
    const room = state.rooms.find((r) => r.id === t.roomId) || null;
    const billing =
      t.status === 'ACTIVE' && room ? evaluateTenantBilling(t, room, todayYmd, policy) : null;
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
    if (b.isOverdue || b.paymentStatus === 'Menunggak' || b.paymentStatus === 'Menunggak (Masa Tenggang)') {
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

  const compositeScore =
    totalRooms === 0
      ? 0
      : round2(weightedOccupancy + weightedPayment + weightedEfficiency + weightedMaintenance);

  let grade = 'PERLU TINDAKAN SEGERA';
  let status = 'CRITICAL';
  if (totalRooms === 0) {
    grade = 'BELUM ADA DATA';
    status = 'EMPTY';
  } else if (compositeScore >= 85) {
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

  if (totalRooms > 0 && occupancyScore < 70) {
    decisionAlerts.push({
      id: 'LOW_OCCUPANCY_RISK',
      severity: 'MEDIUM',
      category: 'OCCUPANCY',
      title: `Okupansi Rendah (${round2(occupancyScore)}%), Risiko Mendekati BEP`,
      message: `Saat ini hanya ${occupiedRooms} dari ${totalRooms} kamar yang terisi. Pendapatan berisiko turun di bawah biaya tetap operasional.`,
      recommendedAction:
        'Jalankan Simulator Elastisitas Tarif untuk menguji skenario promo diskon -10% atau paket termin 6 bulan.',
    });
  } else if (totalRooms > 0 && occupancyScore >= 80) {
    decisionAlerts.push({
      id: 'PRICING_POWER_OPPORTUNITY',
      severity: 'OPPORTUNITY',
      category: 'PRICING',
      title: `Okupansi Kuat (${round2(occupancyScore)}%), Peluang Optimasi Tarif`,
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
  const rooms = Array.isArray(state?.rooms) ? state.rooms : [];
  const journals = Array.isArray(state?.journals) ? state.journals : [];
  const totalRooms = rooms.length;
  const hasJournals = journals.length > 0;
  const effectiveTotalRooms = Math.max(1, totalRooms);
  const currentOccupiedRooms = rooms.filter((r) => r.status === 'OCCUPIED').length;
  const averageMonthlyRate =
    totalRooms > 0
      ? Math.round(rooms.reduce((sum, r) => sum + roundIdr(r.baseRent ?? r.monthlyRate), 0) / totalRooms)
      : 0;

  const { accountBalances, incomeStatement } = statements;
  const baselineCash = roundIdr(accountBalances?.['101']?.balance || 0);
  const baselineUtilityCost = hasJournals
    ? roundIdr(accountBalances?.['501']?.balance || 0)
    : 0;
  const baselineMaintenanceCost = roundIdr(accountBalances?.['502']?.balance || 0);
  const baselineOperationalCost = hasJournals
    ? roundIdr(accountBalances?.['503']?.balance || 0)
    : 0;
  const baselineOperatingExpenses =
    incomeStatement?.operatingExpenses > 0
      ? roundIdr(incomeStatement.operatingExpenses)
      : roundIdr(baselineUtilityCost + baselineMaintenanceCost + baselineOperationalCost);

  const baselineRevenue = roundIdr(currentOccupiedRooms * averageMonthlyRate);
  const baselineOperatingProfit = roundIdr(baselineRevenue - baselineOperatingExpenses);

  // 1. Elastisitas Tarif & Break-Even Occupancy (mendukung nominal Rupiah maupun persentase)
  const tariffInput = params.tariffElasticity || {};
  const hasNominalChange =
    tariffInput.tariffChangeAmount !== undefined && tariffInput.tariffChangeAmount !== null;
  const tariffChangeAmount = hasNominalChange
    ? clamp(roundIdr(tariffInput.tariffChangeAmount), -500000, 1000000)
    : Math.round(
        (averageMonthlyRate * clamp(Number(tariffInput.tariffChangePercent ?? 0), -20, 40)) / 100
      );
  const tariffChangePercent =
    averageMonthlyRate > 0
      ? round2((tariffChangeAmount / averageMonthlyRate) * 100)
      : clamp(Number(tariffInput.tariffChangePercent ?? 0), -20, 40);
  const simulatedOccupiedRooms = clamp(
    Math.round(Number(tariffInput.simulatedOccupiedRooms ?? currentOccupiedRooms)),
    0,
    totalRooms
  );
  const utilityIncreasePercent = clamp(Number(tariffInput.utilityIncreasePercent ?? 0), 0, 50);

  const simulatedAverageRate = Math.max(0, roundIdr(averageMonthlyRate + tariffChangeAmount));
  const simulatedUtilityCost = Math.round(baselineUtilityCost * (1 + utilityIncreasePercent / 100));
  const simulatedTotalOperatingCost = roundIdr(
    simulatedUtilityCost + baselineMaintenanceCost + baselineOperationalCost
  );

  const simulatedMonthlyRevenue = roundIdr(simulatedAverageRate * simulatedOccupiedRooms);
  const simulatedOperatingProfit = roundIdr(simulatedMonthlyRevenue - simulatedTotalOperatingCost);
  const profitDeltaVsBaseline = roundIdr(simulatedOperatingProfit - baselineOperatingProfit);
  const revenueDeltaVsBaseline = roundIdr(simulatedMonthlyRevenue - baselineRevenue);

  const breakEvenRoomsExact =
    totalRooms > 0 && simulatedAverageRate > 0
      ? round2(simulatedTotalOperatingCost / simulatedAverageRate)
      : null;
  const breakEvenRoomsMin = breakEvenRoomsExact !== null ? Math.ceil(breakEvenRoomsExact) : null;
  const breakEvenOccupancyPercent =
    breakEvenRoomsMin !== null && totalRooms > 0
      ? round2((breakEvenRoomsMin / totalRooms) * 100)
      : 0;

  const safetyMarginRoomsVsBep =
    breakEvenRoomsMin !== null ? simulatedOccupiedRooms - breakEvenRoomsMin : 0;
  const minRoomsToMatchBaselineProfit =
    totalRooms > 0 && simulatedAverageRate > 0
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
      occupancyPercent: totalRooms > 0 ? round2((occ / effectiveTotalRooms) * 100) : 0,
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
  let firstNegativeMonth = null;
  const projections = [];

  for (let m = 1; m <= projectionMonths; m++) {
    const capexThisMonth = m === capexMonth ? unexpectedCapex : 0;
    const totalOutflow = monthlyRecurringOutflow + capexThisMonth;
    const netCashflow = monthlyCrisisInflow - totalOutflow;
    const openingCash = runningCash;
    runningCash = openingCash + netCashflow;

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

  // Hitung titik terendah kas murni dari deret proyeksi 6 bulan agar konsisten dengan grafik
  let lowestCashBalance = baselineCash;
  let lowestCashMonth = null;
  if (projections.length > 0) {
    lowestCashBalance = projections[0].endingCash;
    lowestCashMonth = projections[0].month;
    for (const p of projections) {
      if (p.endingCash < lowestCashBalance) {
        lowestCashBalance = p.endingCash;
        lowestCashMonth = p.month;
      }
    }
  }

  const emergencyStatus =
    lowestCashBalance < 0
      ? 'KURANG'
      : lowestCashBalance === 0 ||
        (monthlyRecurringOutflow > 0 && lowestCashBalance < monthlyRecurringOutflow * 2)
      ? 'PAS_PASAN'
      : 'CUKUP';

  const tariffStatus =
    totalRooms === 0 || simulatedOccupiedRooms === 0
      ? 'PERLU_PENGHUNI'
      : simulatedOperatingProfit > 0
      ? 'UNTUNG'
      : simulatedOperatingProfit < 0
      ? 'RUGI'
      : 'IMPAS';

  let tariffAdvisoryNote = '';
  if (totalRooms === 0) {
    tariffAdvisoryNote =
      'Belum ada kamar terdaftar. Tambahkan kamar pertama di menu Operasional & Kamar untuk mulai menghitung rencana harga.';
  } else if (simulatedOccupiedRooms === 0) {
    tariffAdvisoryNote =
      simulatedTotalOperatingCost > 0
        ? `Dengan 0 kamar terisi, pemasukan Rp 0 sementara biaya tetap kos tetap berjalan (Rp ${simulatedTotalOperatingCost.toLocaleString(
            'id-ID'
          )}/bulan).`
        : 'Dengan 0 kamar terisi, pemasukan Rp 0 sementara biaya tetap kos tetap berjalan.';
  } else if (simulatedOperatingProfit < 0) {
    tariffAdvisoryNote = `Dengan ${simulatedOccupiedRooms} kamar terisi, pemasukan belum menutup biaya bulanan (kurang Rp ${Math.abs(
      simulatedOperatingProfit
    ).toLocaleString('id-ID')}/bulan). Minimal butuh ${
      breakEvenRoomsMin ?? 1
    } kamar terisi agar biaya tertutupi.`;
  } else if (profitDeltaVsBaseline > 0 && maxVacancyToleranceVsBaseline > 0) {
    const emptyRange =
      maxVacancyToleranceVsBaseline === 1 ? '1' : `1-${maxVacancyToleranceVsBaseline}`;
    tariffAdvisoryNote = `Walaupun ${emptyRange} kamar kosong dari kondisi sekarang, pemasukan Anda tetap lebih besar Rp ${profitDeltaVsBaseline.toLocaleString(
      'id-ID'
    )}/bulan dibanding kondisi saat ini.`;
  } else if (profitDeltaVsBaseline > 0) {
    tariffAdvisoryNote = `Dengan ${simulatedOccupiedRooms} kamar terisi di tarif Rp ${simulatedAverageRate.toLocaleString(
      'id-ID'
    )}/bulan, sisa bersih Anda naik Rp ${profitDeltaVsBaseline.toLocaleString(
      'id-ID'
    )}/bulan dibanding kondisi saat ini.`;
  } else if (profitDeltaVsBaseline < 0) {
    tariffAdvisoryNote = `Sisa bersih Anda turun Rp ${Math.abs(profitDeltaVsBaseline).toLocaleString(
      'id-ID'
    )}/bulan dibanding kondisi saat ini, tetapi masih untung Rp ${simulatedOperatingProfit.toLocaleString(
      'id-ID'
    )}/bulan.`;
  } else {
    tariffAdvisoryNote = `Pemasukan dan sisa bersih sama seperti kondisi saat ini (Rp ${simulatedOperatingProfit.toLocaleString(
      'id-ID'
    )}/bulan).`;
  }

  let emergencyAdvisoryNote = '';
  if (emergencyStatus === 'KURANG') {
    emergencyAdvisoryNote = `Kas diperkirakan kurang mulai Bulan ke-${firstNegativeMonth}. Titik terendah dalam ${projectionMonths} bulan ada di Bulan ke-${lowestCashMonth} sebesar -Rp ${Math.abs(
      lowestCashBalance
    ).toLocaleString('id-ID')}. Siapkan tambahan dana darurat minimal Rp ${Math.abs(
      lowestCashBalance
    ).toLocaleString('id-ID')}.`;
  } else if (emergencyStatus === 'PAS_PASAN') {
    emergencyAdvisoryNote = `Uang kas masih bertahan positif, tetapi ruang aman tipis. Titik terendah dalam ${projectionMonths} bulan ada di Bulan ke-${lowestCashMonth} sebesar Rp ${lowestCashBalance.toLocaleString(
      'id-ID'
    )}.`;
  } else {
    emergencyAdvisoryNote = `Uang kas cukup untuk melewati ${projectionMonths} bulan masa sepi dan pengeluaran mendadak. Titik terendah saldo ada di Bulan ke-${lowestCashMonth} sebesar Rp ${lowestCashBalance.toLocaleString(
      'id-ID'
    )}.`;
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
        inputs: {
          tariffChangeAmount,
          tariffChangePercent,
          simulatedOccupiedRooms,
          utilityIncreasePercent,
        },
        outputs: {
          simulatedAverageRate,
          simulatedMonthlyRevenue,
          simulatedTotalOperatingCost,
          simulatedOperatingProfit,
          profitDeltaVsBaseline,
          revenueDeltaVsBaseline,
          status: tariffStatus,
          breakEvenRoomsExact,
          breakEvenRoomsMin,
          breakEvenOccupancyPercent,
          safetyMarginRoomsVsBep,
          maxVacancyToleranceVsBaseline,
          advisoryNote: tariffAdvisoryNote,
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
          lowestCashMonth,
          emergencyStatus,
          hasCashShortfall: firstNegativeMonth !== null,
          firstNegativeMonth,
          cashRunwayMonths,
          cashRunwayLabel:
            monthlyBurnRate === 0
              ? 'AMAN (ARUS KAS OPERASIONAL POSITIF)'
              : `${cashRunwayMonths} Bulan`,
          advisoryNote: emergencyAdvisoryNote,
        },
        projections,
      },
    },
  };
}

/**
 * Rekomendasi otomatis level pesan WhatsApp berdasarkan hari keterlambatan & masa tenggang.
 */
export function getRecommendedWaLevel(billing) {
  if (!billing) return 1;
  if (billing.daysOverdue >= 14 || billing.isMaxCapped) return 3;
  if (billing.daysOverdue > (billing.gracePeriodDays ?? DEFAULT_LATE_FEE_POLICY.gracePeriodDays)) {
    return 2;
  }
  return 1;
}

/**
 * Generator template pesan pengingat WhatsApp Bertingkat (3 Level) otomatis untuk pemilik kos:
 * - Level 1: Pengingat Ramah (H-3 s/d Masa Tenggang)
 * - Level 2: Teguran Jatuh Tempo (Telat > Masa Tenggang)
 * - Level 3: Peringatan Terakhir (Tunggakan Berat / >= 14 Hari / Denda Maksimal)
 */
export function buildWhatsAppReminderMessage(
  room,
  level = 'AUTO',
  lateFeePolicy = DEFAULT_LATE_FEE_POLICY,
  kostProfile = DEFAULT_KOST_PROFILE
) {
  const tenant = room?.activeTenant;
  const b = room?.billing;
  if (!tenant || !b) return '';

  const policy = normalizeLateFeePolicy(lateFeePolicy);
  const profile = normalizeKostProfile(kostProfile);
  const resolvedLevel =
    level === 1 || level === 2 || level === 3 ? level : getRecommendedWaLevel(b);

  const fmt = (val) => `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;
  const principal = roundIdr(room.contractMonthlyRate || room.monthlyRate);
  const lateFee = b.daysOverdue > 0 ? b.accruedLateFee : 0;
  const total = principal + lateFee;
  const paymentLines = buildPaymentMethodWhatsAppLines(profile);
  const signature = `${profile.ownerName} (${profile.kostName} | WA ${profile.kostPhone})`;

  if (resolvedLevel === 1) {
    const timingNote =
      b.daysOverdue > 0 && b.isInGracePeriod
        ? `Saat ini pembayaran melewati jatuh tempo *${b.daysOverdue} hari* namun masih dalam *Masa Tenggang (${policy.gracePeriodDays} hari)* sehingga *belum dikenakan denda*.`
        : b.daysUntilDue === 0
        ? 'Mengingatkan dengan hormat bahwa masa sewa kamar jatuh tempo *hari ini*.'
        : b.daysUntilDue > 0 && b.daysUntilDue <= 3
        ? `Mengingatkan dengan hormat bahwa jadwal pembayaran sewa akan jatuh tempo dalam *${b.daysUntilDue} hari* ke depan.`
        : 'Berikut informasi jadwal pembayaran sewa kamar periode berjalan.';

    return [
      `Halo Kak *${tenant.name}*, semoga sehat selalu.`,
      '',
      `${timingNote}`,
      '',
      `*Rincian Tagihan ${profile.kostName} (Kamar ${room.roomNumber} - ${room.type}):*`,
      `• Alamat: ${profile.kostAddress}`,
      `• Tanggal Jatuh Tempo: *${b.dueDate}*`,
      `• Sewa Pokok Bulanan: *${fmt(principal)}*`,
      `• Denda Keterlambatan: *Rp 0* (Masa Tenggang ${policy.gracePeriodDays} hari)`,
      `• *Total Pembayaran: ${fmt(principal)}*`,
      ...paymentLines,
      '',
      'Mohon konfirmasi bukti transfer apabila sudah melakukan pembayaran agar kuitansi digital resmi segera kami terbitkan. Terima kasih atas kerja samanya.',
      signature,
      '_Dikelola dengan KELOLAKOSTT_',
    ].join('\n');
  }

  if (resolvedLevel === 2) {
    const feeDetail =
      lateFee > 0
        ? `${b.chargeableDays} hari efektif x ${fmt(policy.dailyFeeAmount)}/hari${
            b.isMaxCapped ? ` (Batas Maks ${policy.maxFeePercentage}%)` : ''
          }`
        : `Tarif denda ${fmt(policy.dailyFeeAmount)}/hari setelah masa tenggang ${policy.gracePeriodDays} hari`;

    return [
      `Yth. Kak *${tenant.name}* (Kamar *${room.roomNumber}*, ${profile.kostName}),`,
      '',
      `Kami menginformasikan bahwa pembayaran sewa kamar Anda telah melewati jatuh tempo (*${b.dueDate}*) selama *${Math.max(
        1,
        b.daysOverdue
      )} hari* dan masa tenggang *${policy.gracePeriodDays} hari* telah berakhir, sehingga denda keterlambatan harian telah berjalan.`,
      '',
      `*Rincian Tagihan Terkini:*`,
      `• Sewa Pokok Bulanan: ${fmt(principal)}`,
      `• Denda Keterlambatan (${feeDetail}): ${fmt(lateFee)}`,
      `• *Total Tagihan Harus Dilunasi: ${fmt(total)}*`,
      ...paymentLines,
      '',
      'Mohon segera menyelesaikan pembayaran hari ini untuk menghentikan penambahan denda harian berikutnya. Terima kasih.',
      signature,
      '_Dikelola dengan KELOLAKOSTT_',
    ].join('\n');
  }

  // Level 3: Peringatan Terakhir (Tunggakan Berat / > 14 Hari)
  const maxCapNominal = Math.round((principal * policy.maxFeePercentage) / 100);
  return [
    `*[PERINGATAN TERAKHIR: TUNGGAKAN SEWA ${profile.kostName.toUpperCase()} KAMAR ${room.roomNumber}]*`,
    `Kepada Yth. *${tenant.name}*,`,
    '',
    `Menindaklanjuti tagihan sewa kamar *${room.roomNumber} (${room.type})* di *${profile.kostName}* (${profile.kostAddress}) dengan jatuh tempo *${b.dueDate}* yang telah menunggak *${Math.max(
      1,
      b.daysOverdue
    )} hari*, bersama ini kami sampaikan pemberitahuan resmi terakhir:`,
    '',
    `• Tunggakan Sewa Pokok: ${fmt(principal)}`,
    `• Akumulasi Denda Keterlambatan: ${fmt(lateFee)} ${
      b.isMaxCapped
        ? `(Telah mencapai batas maksimal ${policy.maxFeePercentage}% sewa)`
        : `(Batas maks ${policy.maxFeePercentage}% = ${fmt(maxCapNominal)})`
    }`,
    `• *TOTAL KEWAJIBAN TERTUNGGAK: ${fmt(total)}*`,
    ...paymentLines,
    '',
    'Apabila pelunasan belum diterima dalam *1x24 jam*, manajemen akan melakukan *evaluasi penghentian kelanjutan sewa kamar* serta memperhitungkan kewajiban tertunggak terhadap uang deposit kamar sesuai ketentuan kos.',
    '',
    'Harap segera menghubungi pengelola dan mengirimkan bukti pelunasan.',
    signature,
    '_Dikelola dengan KELOLAKOSTT_',
  ].join('\n');
}

/**
 * Ringkasan Kuitansi Digital siap kirim ke WhatsApp penghuni.
 */
export function buildReceiptWhatsAppSummary(receipt, kostProfile = DEFAULT_KOST_PROFILE) {
  if (!receipt) return '';
  const profile = normalizeKostProfile(kostProfile);
  const paymentInfo = resolveReceiptPaymentInfo(receipt, profile);
  const fmt = (val) => `Rp ${Math.round(Number(val || 0)).toLocaleString('id-ID')}`;
  const lines = [
    `*KUITANSI PEMBAYARAN RESMI: ${profile.kostName.toUpperCase()}*`,
    `${profile.kostAddress} | WA ${profile.kostPhone}`,
    `No. Kuitansi: *${receipt.receiptNumber}*`,
    `Tanggal Bayar: ${receipt.paymentDate}`,
    '',
    `Telah diterima pembayaran dari:`,
    `• Nama Penghuni: *${receipt.tenantName}*`,
    `• Kamar: *${receipt.roomNumber}* (${receipt.roomType || 'KOS'})`,
    `• Periode: ${receipt.billingPeriod}`,
    `• Sewa Pokok: ${fmt(receipt.baseRentAmount)}`,
  ];
  if (Number(receipt.lateFeePaid) > 0) {
    lines.push(`• Denda Keterlambatan: ${fmt(receipt.lateFeePaid)}`);
  }
  lines.push(`• Metode Pembayaran: ${paymentInfo.displayText}`);
  lines.push(`• *TOTAL DIBAYAR: ${fmt(receipt.totalPaid)}*`);
  lines.push(`• Status: *LUNAS*`);
  lines.push('');
  lines.push(
    `Terima kasih atas pembayaran tepat waktu dan kepercayaan Anda tinggal di ${profile.kostName}.`
  );
  lines.push(`${profile.ownerName} (Dikelola dengan KELOLAKOSTT)`);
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

  if (!migrated.kostProfile || typeof migrated.kostProfile !== 'object') {
    migrated.kostProfile = { ...DEFAULT_KOST_PROFILE };
    didMigrate = true;
  } else {
    if (
      migrated.kostProfile.bankName === undefined ||
      migrated.kostProfile.bankAccountNumber === undefined ||
      migrated.kostProfile.bankAccountHolder === undefined ||
      migrated.kostProfile.qrisImage === undefined ||
      migrated.kostProfile.defaultPaymentNote === undefined
    ) {
      didMigrate = true;
    }
    migrated.kostProfile = normalizeKostProfile(migrated.kostProfile);
  }

  if (!Array.isArray(migrated.checkoutHistory)) {
    migrated.checkoutHistory = [];
    didMigrate = true;
  } else {
    migrated.checkoutHistory = migrated.checkoutHistory.map((item, idx) => {
      const hasDeadline = Boolean(item.refundDeadlineDate);
      const hasStatus = Boolean(item.refundStatus);
      const hasHandoverNo = Boolean(item.handoverNumber);
      const hasEvidenceField = item.evidencePhotoUrl !== undefined;
      if (hasDeadline && hasStatus && hasHandoverNo && hasEvidenceField) {
        return item;
      }
      didMigrate = true;
      const coDate = item.checkoutDate || todayYmd;
      const ym = String(coDate).slice(0, 7).replace('-', '');
      const netRef = roundIdr(item.netRefund || 0);
      return {
        ...item,
        handoverNumber: item.handoverNumber || `BA-${ym}-${String(item.id || idx + 1).padStart(4, '0')}`,
        refundDeadlineDate: item.refundDeadlineDate || addDaysYmd(coDate, 3),
        refundStatus: item.refundStatus || (netRef > 0 ? 'Menunggu Transfer' : 'Selesai / Nihil'),
        refundTransferredAt: item.refundTransferredAt ?? (netRef > 0 ? null : item.recordedAt || new Date().toISOString()),
        evidencePhotoUrl: item.evidencePhotoUrl ?? '',
      };
    });
  }

  if (!migrated.lateFeePolicy || typeof migrated.lateFeePolicy !== 'object') {
    migrated.lateFeePolicy = { ...DEFAULT_LATE_FEE_POLICY };
    didMigrate = true;
  } else {
    migrated.lateFeePolicy = normalizeLateFeePolicy(migrated.lateFeePolicy);
  }

  if (!migrated.cashAllocationRules || typeof migrated.cashAllocationRules !== 'object') {
    migrated.cashAllocationRules = { ...DEFAULT_CASH_ALLOCATION_RULES };
    didMigrate = true;
  } else {
    migrated.cashAllocationRules = normalizeCashAllocationRules(migrated.cashAllocationRules);
  }

  if (!Array.isArray(migrated.roomPriceHistory)) {
    migrated.roomPriceHistory = [];
    didMigrate = true;
  }

  migrated.rooms = (migrated.rooms || []).map((rm) => {
    const hasFacilities = Array.isArray(rm.facilities);
    const hasBaseRent = rm.baseRent !== undefined && rm.baseRent !== null;
    const hasStdDeposit = rm.standardDeposit !== undefined && rm.standardDeposit !== null;
    if (hasFacilities && hasBaseRent && hasStdDeposit) {
      return rm;
    }
    didMigrate = true;
    return {
      ...rm,
      baseRent: roundIdr(rm.baseRent ?? rm.monthlyRate ?? 800000),
      monthlyRate: roundIdr(rm.monthlyRate ?? rm.baseRent ?? 800000),
      standardDeposit: defaultStandardDepositForRoom(rm),
      facilities: Array.isArray(rm.facilities)
        ? rm.facilities
        : defaultFacilitiesForRoomType(rm.type),
    };
  });

  if (!Array.isArray(migrated.paymentReceipts)) {
    // Sediakan kuitansi awal dari transaksi pembayaran/check-in lunas yang sudah ada tanpa menyentuh jurnal
    const ymSeed = todayYmd.slice(0, 7).replace('-', '');
    const paidTenants = (migrated.tenants || [])
      .filter((t) => t.status === 'ACTIVE' && t.isPaidOnTime !== false)
      .slice(0, 3);
    migrated.paymentReceipts = paidTenants.map((t, idx) => {
      const rm = (migrated.rooms || []).find((r) => r.id === t.roomId);
      const amt = roundIdr(rm?.monthlyRate || 800000);
      const payYmd = formatDateYmd(t.checkInDate || todayYmd);
      return {
        id: idx + 1,
        receiptNumber: `KWT-${ymSeed}-${String(idx + 1).padStart(4, '0')}`,
        paymentDate: payYmd,
        recordedAt: new Date().toISOString(),
        tenantId: t.id,
        tenantName: t.name,
        tenantPhone: t.phone || '',
        roomId: rm?.id || t.roomId,
        roomNumber: rm?.roomNumber || `K-0${idx + 1}`,
        roomType: rm?.type || 'STANDAR',
        billingPeriod: `${formatBillingPeriodLabel(payYmd)} (Sewa Kamar)`,
        baseRentAmount: amt,
        lateFeePaid: 0,
        totalPaid: amt,
        paymentMethod: 'Transfer / Tunai',
        journalId: null,
      };
    });
    didMigrate = true;
  }

  // Hitung saldo Akun 201 yang tercatat di jurnal saat ini agar fallback depositAmount 100% konsisten dengan Neraca
  const booked201 = getNetCreditBalance(migrated.journals || [], '201');
  let allocatedDeposit = 0;

  migrated.tenants = (migrated.tenants || []).map((t, idx) => {
    const room = (migrated.rooms || []).find((r) => r.id === t.roomId);
    const hasDue = Boolean(t.dueDate) && t.lateFeePerDay !== undefined && t.assessedLateFee !== undefined;
    const hasDepositAmount = t.depositAmount !== undefined && t.depositAmount !== null;
    const hasContractRate = t.contractMonthlyRate !== undefined && t.contractMonthlyRate !== null;
    if (hasDue && hasDepositAmount && hasContractRate) {
      if (t.status === 'ACTIVE') allocatedDeposit += roundIdr(t.depositAmount);
      return t;
    }

    didMigrate = true;

    // Sinkronkan depositAmount dari depositHeld yang sudah tercatat di Akun 201 agar Neraca tidak pernah pecah
    let resolvedDeposit = roundIdr(t.depositAmount ?? t.depositHeld ?? 0);
    if (t.status !== 'ACTIVE') {
      resolvedDeposit = 0;
    } else if (t.depositAmount === undefined && t.depositHeld === undefined) {
      // Hanya bila benar-benar data legacy tanpa depositHeld & tanpa depositAmount:
      // ambil dari sisa saldo 201 yang belum teralokasi (atau fallback 500rb + jurnal penyeimbang Dr 101 / Cr 201)
      const fallbackVal = String(room?.type || '').toUpperCase().includes('VIP') ? 1000000 : 500000;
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

    const lateFeePerDay = roundIdr(
      t.lateFeePerDay ?? migrated.lateFeePolicy?.dailyFeeAmount ?? DEFAULT_LATE_FEE_PER_DAY
    );
    const contractMonthlyRate = roundIdr(
      t.contractMonthlyRate ?? room?.baseRent ?? room?.monthlyRate ?? 800000
    );
    const evaluated =
      room && fallbackDueDate
        ? evaluateTenantBilling(
            { dueDate: fallbackDueDate, lateFeePerDay, contractMonthlyRate },
            room,
            todayYmd,
            migrated.lateFeePolicy
          )
        : { paymentStatus: 'Lunas', accruedLateFee: 0 };

    return {
      ...t,
      contractMonthlyRate,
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
    migrated.version = 6;
  }

  return { state: migrated, didMigrate };
}

/**
 * Muat state dari localStorage (dengan migrasi otomatis legacy data) atau otomatis seed bila kosong.
 */
export function loadInitialState() {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        Array.isArray(parsed.rooms) &&
        Array.isArray(parsed.tenants) &&
        Array.isArray(parsed.journals)
      ) {
        const { state, didMigrate } = migrateLegacyState(parsed);
        if (didMigrate || !window.localStorage.getItem(STORAGE_KEY)) {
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

export function saveStateToStorage(state, { throwOnError = false } = {}) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    if (throwOnError) {
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err?.code === 22;
      throw new Error(
        isQuota
          ? 'Penyimpanan lokal browser penuh. Hapus gambar QRIS atau unggah gambar berukuran lebih kecil.'
          : 'Gagal menyimpan data ke penyimpanan lokal browser.'
      );
    }
  }
}
