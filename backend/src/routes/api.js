const express = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { seedDatabase } = require('../../prisma/seed');
const {
  processCheckIn,
  processCheckOut,
  recordExpense,
  runMonthlyClosing,
  getFinancialStatements,
} = require('../services/accountingEngine');
const {
  calculateKostIndex,
  runWhatIfSimulation,
} = require('../services/analyticsEngine');

const router = express.Router();

/**
 * Helper wrapper untuk async Express route handlers agar error otomatis diteruskan ke global error handler.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/* ============================================================================
   ZOD INPUT VALIDATION SCHEMAS
   ============================================================================ */
const checkInSchema = z.object({
  name: z.string().trim().min(2, 'Nama penghuni minimal 2 karakter').max(120),
  phone: z.string().trim().min(8, 'Nomor telepon minimal 8 digit').max(25),
  roomId: z.coerce.number().int().positive('roomId harus berupa angka bulat positif'),
  durationMonths: z.coerce
    .number()
    .int()
    .min(1, 'Durasi sewa minimal 1 bulan')
    .max(36, 'Durasi sewa maksimal 36 bulan')
    .default(1),
  depositAmount: z.coerce
    .number()
    .min(0, 'Deposit tidak boleh negatif')
    .max(50000000)
    .default(0),
  checkInDate: z.string().datetime().optional(),
  isPaidOnTime: z.boolean().optional().default(true),
});

const checkOutSchema = z.object({
  tenantId: z.coerce.number().int().positive('tenantId harus berupa angka bulat positif'),
  damageDeduction: z.coerce
    .number()
    .min(0, 'Potongan kerusakan tidak boleh negatif')
    .default(0),
  note: z.string().trim().max(250).optional().default(''),
});

const expenseSchema = z.object({
  category: z.enum(['UTILITY', 'MAINTENANCE', 'OPERATIONAL'], {
    errorMap: () => ({
      message: 'Kategori harus UTILITY, MAINTENANCE, atau OPERATIONAL',
    }),
  }),
  roomId: z.coerce.number().int().positive().nullable().optional(),
  description: z.string().trim().min(3, 'Deskripsi minimal 3 karakter').max(250),
  amount: z.coerce.number().positive('Nominal pengeluaran harus lebih dari 0'),
  date: z.string().datetime().optional(),
});

const closingSchema = z.object({
  depreciationAmount: z.coerce
    .number()
    .min(0, 'Beban penyusutan tidak boleh negatif')
    .default(1000000),
  closingDate: z.string().datetime().optional(),
});

const whatIfSchema = z
  .object({
    tariffElasticity: z
      .object({
        tariffChangePercent: z.coerce.number().min(-20).max(40).optional(),
        simulatedOccupiedRooms: z.coerce.number().int().min(0).max(100).optional(),
        utilityIncreasePercent: z.coerce.number().min(0).max(50).optional(),
      })
      .optional(),
    roomUpgrade: z
      .object({
        upgradeRoomCount: z.coerce.number().int().min(0).max(100).optional(),
        renovationCostPerRoom: z.coerce.number().min(0).optional(),
        rateIncreasePerRoom: z.coerce.number().min(0).optional(),
        extraMonthlyUtilityPerRoom: z.coerce.number().min(0).optional(),
      })
      .optional(),
    cashStressTest: z
      .object({
        crisisOccupancyRate: z.coerce.number().min(0).max(100).optional(),
        unexpectedCapex: z.coerce.number().min(0).optional(),
        capexMonth: z.coerce.number().int().min(1).max(6).optional(),
        months: z.coerce.number().int().min(1).max(12).optional(),
      })
      .optional(),
  })
  .optional()
  .default({});

/* ============================================================================
   REST API ENDPOINTS
   ============================================================================ */

/**
 * POST /api/seed
 * Reset database & isi 14 akun CoA + 10 kamar kos + 1 bulan transaksi akrual seimbang.
 */
router.post(
  '/seed',
  asyncHandler(async (_req, res) => {
    const summary = await seedDatabase();
    res.status(200).json({
      success: true,
      message: 'Database KOSTNARA berhasil di-reset dan diisi dengan data dummy 10 kamar yang seimbang.',
      data: summary,
    });
  })
);

/**
 * GET /api/dashboard
 * Ringkasan KPI, skor KOST-Index (0-100), status Neraca, dan Owner Decision Center Alerts.
 */
router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const dashboardData = await calculateKostIndex();
    res.status(200).json({
      success: true,
      data: dashboardData,
    });
  })
);

/**
 * GET /api/rooms
 * Daftar seluruh kamar beserta penghuni aktif & metrik Room-Level Unit Economics.
 */
router.get(
  '/rooms',
  asyncHandler(async (_req, res) => {
    const rooms = await prisma.room.findMany({
      orderBy: { roomNumber: 'asc' },
      include: {
        tenants: {
          where: { status: 'ACTIVE' },
          select: {
            id: true,
            name: true,
            phone: true,
            checkInDate: true,
            prepaidMonthsRemaining: true,
            depositHeld: true,
            isPaidOnTime: true,
          },
        },
        expenses: {
          orderBy: { date: 'desc' },
          take: 5,
        },
      },
    });

    const enriched = rooms.map((room) => {
      const maintenanceRatioPercent =
        room.monthlyRate > 0
          ? Math.round((room.totalMaintenanceCost / room.monthlyRate) * 10000) / 100
          : 0;
      return {
        ...room,
        activeTenant: room.tenants[0] || null,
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

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  })
);

/**
 * GET /api/tenants
 * Daftar penghuni (opsional query: ?status=ACTIVE atau ?status=CHECKED_OUT).
 */
router.get(
  '/tenants',
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const where = {};
    if (status === 'ACTIVE' || status === 'CHECKED_OUT') {
      where.status = status;
    }

    const tenants = await prisma.tenant.findMany({
      where,
      orderBy: [{ status: 'asc' }, { checkInDate: 'desc' }],
      include: {
        room: {
          select: {
            id: true,
            roomNumber: true,
            type: true,
            monthlyRate: true,
            status: true,
          },
        },
      },
    });

    res.status(200).json({
      success: true,
      count: tenants.length,
      data: tenants,
    });
  })
);

/**
 * POST /api/transactions/checkin
 * Check-in penghuni baru + pencatatan otomatis jurnal sewa (401/202) dan deposit (201).
 */
router.post(
  '/transactions/checkin',
  asyncHandler(async (req, res) => {
    const parsed = checkInSchema.parse(req.body);
    const result = await processCheckIn(parsed);

    res.status(201).json({
      success: true,
      message: `Check-in ${result.tenant.name} di kamar ${result.room.roomNumber} berhasil dicatat dengan jurnal akrual seimbang.`,
      data: result,
    });
  })
);

/**
 * POST /api/transactions/checkout
 * Check-out penghuni + rekonsiliasi deposit (201 -> 101 Kas & 402 Denda).
 */
router.post(
  '/transactions/checkout',
  asyncHandler(async (req, res) => {
    const parsed = checkOutSchema.parse(req.body);
    const result = await processCheckOut(
      parsed.tenantId,
      parsed.damageDeduction,
      parsed.note
    );

    res.status(200).json({
      success: true,
      message: `Check-out ${result.tenant.name} berhasil. Sisa deposit dikembalikan: Rp ${result.reconciliation.netRefund.toLocaleString('id-ID')}.`,
      data: result,
    });
  })
);

/**
 * POST /api/transactions/expense
 * Pencatatan beban (501/502/503 -> 101 Kas), akumulasi maintenance kamar, dan Fair Bill Split.
 */
router.post(
  '/transactions/expense',
  asyncHandler(async (req, res) => {
    const parsed = expenseSchema.parse(req.body);
    const result = await recordExpense(parsed);

    res.status(201).json({
      success: true,
      message: `Pengeluaran ${parsed.category} sebesar Rp ${Math.round(parsed.amount).toLocaleString('id-ID')} berhasil dijurnal.`,
      data: result,
    });
  })
);

/**
 * POST /api/accounting/closing
 * Tutup Buku & Amortisasi Bulanan (202 -> 401 dan 504 -> 104).
 */
router.post(
  '/accounting/closing',
  asyncHandler(async (req, res) => {
    const parsed = closingSchema.parse(req.body || {});
    const result = await runMonthlyClosing(
      parsed.depreciationAmount,
      parsed.closingDate || new Date()
    );
    const statements = await getFinancialStatements();

    res.status(200).json({
      success: true,
      message: `Tutup buku bulanan selesai. ${result.amortizedTenantsCount} penghuni diamortisasi (Rp ${result.totalAmortizedAmount.toLocaleString('id-ID')}) dan penyusutan Rp ${result.depreciationAmount.toLocaleString('id-ID')} tercatat.`,
      data: {
        ...result,
        balanceSheetCheck: {
          isBalanced: statements.balanceSheet.isBalanced,
          difference: statements.balanceSheet.difference,
          totalAssets: statements.balanceSheet.totalAssets,
          totalLiabilities: statements.balanceSheet.totalLiabilities,
          endingEquity: statements.balanceSheet.equity.endingEquity,
        },
      },
    });
  })
);

/**
 * GET /api/accounting/reports
 * Seluruh laporan keuangan terintegrasi: Jurnal Umum, Neraca Saldo, Laba Rugi, Perubahan Ekuitas, Neraca.
 */
router.get(
  '/accounting/reports',
  asyncHandler(async (_req, res) => {
    const reports = await getFinancialStatements();
    res.status(200).json({
      success: true,
      data: reports,
    });
  })
);

/**
 * POST /api/simulator/what-if
 * Lab Simulator KOSTNARA (Read-Only): Elastisitas Tarif, Capital Budgeting Upgrade, & Stress-Test Arus Kas 6 Bulan.
 */
router.post(
  '/simulator/what-if',
  asyncHandler(async (req, res) => {
    const parsed = whatIfSchema.parse(req.body || {});
    const simulation = await runWhatIfSimulation(parsed);

    res.status(200).json({
      success: true,
      data: simulation,
    });
  })
);

module.exports = router;
