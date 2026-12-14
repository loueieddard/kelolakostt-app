require('dotenv').config();
const prisma = require('../src/lib/prisma');
const {
  STANDARD_COA,
  postBalancedJournal,
  processCheckIn,
  recordExpense,
  runMonthlyClosing,
  getFinancialStatements,
} = require('../src/services/accountingEngine');

/**
 * Reset seluruh tabel & mengisi 14 akun CoA standar + 10 kamar kos + 1 bulan transaksi akrual seimbang.
 * Dapat dipanggil via CLI (`node prisma/seed.js`) maupun endpoint `POST /api/seed`.
 */
async function seedDatabase() {
  // 1. Bersihkan tabel dalam urutan relasi yang aman (child -> parent)
  await prisma.$transaction(async (tx) => {
    await tx.journalLine.deleteMany();
    await tx.journalHeader.deleteMany();
    await tx.expense.deleteMany();
    await tx.tenant.deleteMany();
    await tx.room.deleteMany();
    await tx.account.deleteMany();

    // 2. Insert 14 Akun Standar CoA
    for (const acc of STANDARD_COA) {
      await tx.account.create({ data: acc });
    }

    // 3. Jurnal Saldo Awal Neraca (INIT) — 100% Seimbang
    // Debit 101 Kas (25.000.000) + Debit 103 Bangunan & Furnitur (420.000.000) = 445.000.000
    // Kredit 104 Akumulasi Penyusutan (22.500.000) + Kredit 301 Modal Pemilik (422.500.000) = 445.000.000
    await postBalancedJournal(tx, {
      date: new Date('2026-11-01T08:00:00.000Z'),
      description: 'Saldo Awal Neraca — Modal Pemilik, Kas Awal, & Aset Tetap Kos 10 Kamar',
      referenceType: 'INIT',
      lines: [
        { accountCode: '101', debit: 25000000, credit: 0 },
        { accountCode: '103', debit: 420000000, credit: 0 },
        { accountCode: '104', debit: 0, credit: 22500000 },
        { accountCode: '301', debit: 0, credit: 422500000 },
      ],
    });
  });

  // 4. Master 10 Kamar Kos Realistis (3 VIP + 7 Standar)
  const roomsSeed = [
    { roomNumber: 'K-01', type: 'VIP', monthlyRate: 1100000 },
    { roomNumber: 'K-02', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-03', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-04', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-05', type: 'VIP', monthlyRate: 1100000 },
    { roomNumber: 'K-06', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-07', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-08', type: 'VIP', monthlyRate: 1100000 },
    { roomNumber: 'K-09', type: 'STANDAR', monthlyRate: 800000 },
    { roomNumber: 'K-10', type: 'STANDAR', monthlyRate: 800000 },
  ];

  const createdRooms = {};
  for (const r of roomsSeed) {
    const room = await prisma.room.create({ data: r });
    createdRooms[r.roomNumber] = room;
  }

  // 5. Simulasi 8 Penghuni Aktif (Kombinasi Termin 1, 3, 6, dan 12 Bulan + Deposit)
  const checkIns = [
    { name: 'Dimas Pratama', phone: '081234560001', room: 'K-01', durationMonths: 6, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-02T09:00:00.000Z' },
    { name: 'Raka Mahendra', phone: '081234560002', room: 'K-02', durationMonths: 12, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-02T10:30:00.000Z' },
    { name: 'Nadia Putri', phone: '081234560003', room: 'K-03', durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-03T11:00:00.000Z' },
    { name: 'Budi Santoso', phone: '081234560004', room: 'K-04', durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-03T13:00:00.000Z' },
    { name: 'Aulia Rahman', phone: '081234560005', room: 'K-05', durationMonths: 3, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-04T09:15:00.000Z' },
    { name: 'Fajar Nugroho', phone: '081234560006', room: 'K-06', durationMonths: 1, depositAmount: 700000, isPaidOnTime: false, date: '2026-11-08T14:20:00.000Z' },
    { name: 'Siti Rahmawati', phone: '081234560007', room: 'K-07', durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-05T08:45:00.000Z' },
    { name: 'Kevin Wijaya', phone: '081234560008', room: 'K-08', durationMonths: 1, depositAmount: 700000, isPaidOnTime: true, date: '2026-11-05T15:00:00.000Z' },
  ];

  for (const item of checkIns) {
    await processCheckIn({
      name: item.name,
      phone: item.phone,
      roomId: createdRooms[item.room].id,
      durationMonths: item.durationMonths,
      depositAmount: item.depositAmount,
      checkInDate: new Date(item.date),
      isPaidOnTime: item.isPaidOnTime,
    });
  }

  // 6. Simulasi Pengeluaran Bulanan (Utilitas, Operasional, & Kamar "Vampir" K-04)
  await recordExpense({
    category: 'UTILITY',
    description: 'Tagihan Listrik Area Bersama, PDAM & Internet Fiber 100 Mbps',
    amount: 1280000,
    date: new Date('2026-11-12T10:00:00.000Z'),
  });

  await recordExpense({
    category: 'OPERATIONAL',
    description: 'Jasa Kebersihan Mingguan, Iuran Sampah & Keamanan Lingkungan',
    amount: 450000,
    date: new Date('2026-11-15T10:00:00.000Z'),
  });

  // Kamar K-04 menyedot 60% tarif sewanya (Rp 480.000 / Rp 800.000) -> memicu alert Decision Center!
  await recordExpense({
    category: 'MAINTENANCE',
    roomId: createdRooms['K-04'].id,
    description: 'Servis Kompresor AC, Isi Freon & Perbaikan Kebocoran Pipa Kamar Mandi',
    amount: 480000,
    date: new Date('2026-11-18T11:30:00.000Z'),
  });

  await recordExpense({
    category: 'MAINTENANCE',
    roomId: createdRooms['K-01'].id,
    description: 'Cuci AC Rutin & Pembersihan Filter',
    amount: 75000,
    date: new Date('2026-11-20T09:00:00.000Z'),
  });

  await recordExpense({
    category: 'MAINTENANCE',
    roomId: createdRooms['K-03'].id,
    description: 'Penggantian Kran Wastafel & Seal Karet',
    amount: 50000,
    date: new Date('2026-11-22T14:00:00.000Z'),
  });

  // 7. Eksekusi Tutup Buku Bulan ke-1 (Amortisasi Sewa di Muka + Penyusutan Aset)
  const closingResult = await runMonthlyClosing(1000000, new Date('2026-11-30T23:59:00.000Z'));
  const statements = await getFinancialStatements();

  return {
    accountsSeeded: STANDARD_COA.length,
    roomsSeeded: roomsSeed.length,
    activeTenantsSeeded: checkIns.length,
    vacantRooms: ['K-09', 'K-10'],
    closingExecuted: {
      amortizedTenantsCount: closingResult.amortizedTenantsCount,
      totalAmortizedAmount: closingResult.totalAmortizedAmount,
      depreciationAmount: closingResult.depreciationAmount,
    },
    balanceSheetCheck: {
      totalAssets: statements.balanceSheet.totalAssets,
      totalLiabilities: statements.balanceSheet.totalLiabilities,
      endingEquity: statements.balanceSheet.equity.endingEquity,
      isBalanced: statements.balanceSheet.isBalanced,
      difference: statements.balanceSheet.difference,
    },
  };
}

// Jalankan langsung bila dieksekusi lewat CLI: `node prisma/seed.js`
if (require.main === module) {
  seedDatabase()
    .then((summary) => {
      console.log('✅ KOSTNARA Seed berhasil dieksekusi:');
      console.log(JSON.stringify(summary, null, 2));
    })
    .catch((err) => {
      console.error('❌ Gagal menjalankan seed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedDatabase };
