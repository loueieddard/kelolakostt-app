/**
 * KOSTNARA — Automated Backend API & Accounting Integrity Test Suite
 * Menguji 5 Test Case Audit Akuntansi Akrual & Edge-Case Simulator
 * terhadap REST API aktif di http://localhost:5000/api (atau API_URL env).
 */

const assert = require('assert');

const API_BASE = process.env.API_URL || 'http://localhost:5000/api';

async function request(method, path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch (err) {
    throw new Error(`Non-JSON response from ${method} ${path} (HTTP ${res.status}): ${text}`);
  }
  return { status: res.status, json, rawText: text };
}

function getAccBalance(reports, code) {
  return reports.accountBalances[code]?.balance ?? 0;
}

const results = [];

async function runCase(id, name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    const durationMs = Date.now() - started;
    results.push({ id, name, status: 'PASS', durationMs, detail });
    console.log(`✅ [PASS] ${id} — ${name} (${durationMs}ms)`);
    if (detail) console.log(`   ↳ ${detail}`);
  } catch (err) {
    const durationMs = Date.now() - started;
    results.push({ id, name, status: 'FAIL', durationMs, detail: err.message });
    console.error(`❌ [FAIL] ${id} — ${name} (${durationMs}ms)`);
    console.error(`   ↳ ${err.message}`);
  }
}

async function main() {
  console.log(`\n=============================================================`);
  console.log(`KOSTNARA AUTOMATED ACCOUNTING AUDIT — Target: ${API_BASE}`);
  console.log(`=============================================================\n`);

  let checkedInTenantId = null;
  let checkedInRoomId = null;
  let checkedInRoomNumber = null;
  let checkedInMonthlyRate = 0;

  // -------------------------------------------------------------------------
  // TEST CASE 1: Reset & Seed Data Awal
  // -------------------------------------------------------------------------
  await runCase('TC-01', 'Reset & Seed Data Awal (Neraca Seimbang)', async () => {
    const seedRes = await request('POST', '/seed');
    assert.strictEqual(seedRes.status, 200, `Expected HTTP 200, got ${seedRes.status}`);
    assert.strictEqual(seedRes.json.success, true);

    const repRes = await request('GET', '/accounting/reports');
    assert.strictEqual(repRes.status, 200);
    const bs = repRes.json.data.balanceSheet;
    assert.strictEqual(bs.isBalanced, true, 'Neraca harus seimbang (isBalanced === true)');
    assert.strictEqual(bs.difference, 0, `Selisih Neraca harus 0, didapat ${bs.difference}`);

    return `Aset=${bs.totalAssets.toLocaleString('id-ID')}, Liab=${bs.totalLiabilities.toLocaleString('id-ID')}, Ekuitas=${bs.equity.endingEquity.toLocaleString('id-ID')}, Selisih=${bs.difference}`;
  });

  // -------------------------------------------------------------------------
  // TEST CASE 2: Akuntansi Akrual (Check-In Multi-Bulan 6 Bln + Deposit Rp 700.000)
  // -------------------------------------------------------------------------
  await runCase('TC-02', 'Akuntansi Akrual (Check-In 6 Bln di Muka + Deposit 700rb)', async () => {
    const roomsBefore = await request('GET', '/rooms');
    const vacantRoom = roomsBefore.json.data.find((r) => r.status === 'AVAILABLE');
    assert.ok(vacantRoom, 'Harus tersedia minimal 1 kamar kosong untuk uji Check-In');

    checkedInRoomId = vacantRoom.id;
    checkedInRoomNumber = vacantRoom.roomNumber;
    checkedInMonthlyRate = vacantRoom.monthlyRate;

    const beforeRep = (await request('GET', '/accounting/reports')).json.data;
    const netIncomeBefore = beforeRep.incomeStatement.netIncome;
    const bal201Before = getAccBalance(beforeRep, '201');
    const bal202Before = getAccBalance(beforeRep, '202');

    const durationMonths = 6;
    const depositAmount = 700000;
    const expectedPrepaidAdd = checkedInMonthlyRate * durationMonths;

    const checkinRes = await request('POST', '/transactions/checkin', {
      name: 'Auditor Uji Akrual',
      phone: '081234567890',
      roomId: checkedInRoomId,
      durationMonths,
      depositAmount,
    });
    assert.strictEqual(checkinRes.status, 201, `Expected HTTP 201, got ${checkinRes.status}`);
    checkedInTenantId = checkinRes.json.data.tenant.id;

    const afterRep = (await request('GET', '/accounting/reports')).json.data;
    const netIncomeAfter = afterRep.incomeStatement.netIncome;
    const bal201After = getAccBalance(afterRep, '201');
    const bal202After = getAccBalance(afterRep, '202');

    // Verifikasi: Laba Bersih TIDAK BOLEH langsung naik sebesar sewa 6 bulan
    assert.strictEqual(
      netIncomeAfter,
      netIncomeBefore,
      `Laba bersih tidak boleh melonjak saat sewa 6 bln dibayar di muka! Before=${netIncomeBefore}, After=${netIncomeAfter}`
    );
    // Verifikasi: 201 Utang Deposit bertambah Rp 700.000
    assert.strictEqual(
      bal201After - bal201Before,
      depositAmount,
      `Akun 201 harus bertambah ${depositAmount}, aktual ${bal201After - bal201Before}`
    );
    // Verifikasi: 202 Pendapatan Diterima di Muka bertambah (monthlyRate * 6)
    assert.strictEqual(
      bal202After - bal202Before,
      expectedPrepaidAdd,
      `Akun 202 harus bertambah ${expectedPrepaidAdd}, aktual ${bal202After - bal202Before}`
    );
    // Verifikasi: Neraca tetap seimbang
    assert.strictEqual(afterRep.balanceSheet.isBalanced, true);
    assert.strictEqual(afterRep.balanceSheet.difference, 0);

    return `Kamar ${checkedInRoomNumber} (6×${checkedInMonthlyRate.toLocaleString('id-ID')}=${expectedPrepaidAdd.toLocaleString('id-ID')}): ΔLaba=0, Δ201=+${depositAmount.toLocaleString('id-ID')}, Δ202=+${expectedPrepaidAdd.toLocaleString('id-ID')}, Balance=OK`;
  });

  // -------------------------------------------------------------------------
  // TEST CASE 3: Tutup Buku & Amortisasi Bulanan (Penyusutan Rp 500.000)
  // -------------------------------------------------------------------------
  await runCase('TC-03', 'Tutup Buku & Amortisasi Bulanan (202→401 & 504→104)', async () => {
    const beforeRep = (await request('GET', '/accounting/reports')).json.data;
    const bal202Before = getAccBalance(beforeRep, '202');
    const bal401Before = getAccBalance(beforeRep, '401');
    const bal504Before = getAccBalance(beforeRep, '504');
    const bal104Before = getAccBalance(beforeRep, '104');

    const depreciationAmount = 500000;
    const closingRes = await request('POST', '/accounting/closing', {
      depreciationAmount,
    });
    assert.strictEqual(closingRes.status, 200, `Expected HTTP 200, got ${closingRes.status}`);
    const amortizedTotal = closingRes.json.data.totalAmortizedAmount;
    const amortizedDetails = closingRes.json.data.amortizedDetails;

    // Pastikan penghuni baru (TC-02) ikut diamortisasi tepat 1 bulan sewa
    const ourTenantAmort = amortizedDetails.find((d) => d.tenantId === checkedInTenantId);
    assert.ok(ourTenantAmort, 'Penghuni baru (6 bln di muka) wajib teramortisasi pada tutup buku');
    assert.strictEqual(
      ourTenantAmort.amortizedAmount,
      checkedInMonthlyRate,
      `Amortisasi 1 bln harus ${checkedInMonthlyRate}`
    );
    assert.strictEqual(ourTenantAmort.prepaidMonthsRemainingAfter, 5);

    const afterRep = (await request('GET', '/accounting/reports')).json.data;
    const bal202After = getAccBalance(afterRep, '202');
    const bal401After = getAccBalance(afterRep, '401');
    const bal504After = getAccBalance(afterRep, '504');
    const bal104After = getAccBalance(afterRep, '104');

    assert.strictEqual(bal202Before - bal202After, amortizedTotal, 'Akun 202 harus berkurang sebesar total amortisasi');
    assert.strictEqual(bal401After - bal401Before, amortizedTotal, 'Akun 401 harus bertambah sebesar total amortisasi');
    assert.strictEqual(bal504After - bal504Before, depreciationAmount, 'Akun 504 harus bertambah 500.000');
    assert.strictEqual(bal104After - bal104Before, depreciationAmount, 'Akun 104 harus bertambah 500.000');
    assert.strictEqual(afterRep.balanceSheet.isBalanced, true);
    assert.strictEqual(afterRep.balanceSheet.difference, 0);

    return `Amortisasi ${amortizedDetails.length} kamar (termasuk ${checkedInRoomNumber} Rp ${checkedInMonthlyRate.toLocaleString('id-ID')}): 202→401=${amortizedTotal.toLocaleString('id-ID')}, Susut 504→104=${depreciationAmount.toLocaleString('id-ID')}, Balance=OK`;
  });

  // -------------------------------------------------------------------------
  // TEST CASE 4: Check-Out & Rekonsiliasi Deposit dengan Potongan Kerusakan Rp 150.000
  // -------------------------------------------------------------------------
  await runCase('TC-04', 'Check-Out & Rekonsiliasi Deposit (Potongan Kerusakan 150rb)', async () => {
    const beforeRep = (await request('GET', '/accounting/reports')).json.data;
    const bal201Before = getAccBalance(beforeRep, '201');
    const bal101Before = getAccBalance(beforeRep, '101');
    const bal402Before = getAccBalance(beforeRep, '402');

    const checkoutRes = await request('POST', '/transactions/checkout', {
      tenantId: checkedInTenantId,
      damageDeduction: 150000,
      note: 'Audit QA: perbaikan cat dinding & kunci',
    });
    assert.strictEqual(checkoutRes.status, 200, `Expected HTTP 200, got ${checkoutRes.status}`);
    assert.strictEqual(checkoutRes.json.data.room.status, 'AVAILABLE', 'Status kamar wajib kembali AVAILABLE');

    const afterRep = (await request('GET', '/accounting/reports')).json.data;
    const bal201After = getAccBalance(afterRep, '201');
    const bal101After = getAccBalance(afterRep, '101');
    const bal402After = getAccBalance(afterRep, '402');

    assert.strictEqual(bal201Before - bal201After, 700000, 'Akun 201 harus berkurang penuh Rp 700.000');
    assert.strictEqual(bal101Before - bal101After, 550000, 'Akun 101 Kas harus berkurang Rp 550.000');
    assert.strictEqual(bal402After - bal402Before, 150000, 'Akun 402 harus bertambah Rp 150.000');
    assert.strictEqual(afterRep.balanceSheet.isBalanced, true);
    assert.strictEqual(afterRep.balanceSheet.difference, 0);

    return `Δ201=-700.000, Δ101=-550.000, Δ402=+150.000, Room ${checkedInRoomNumber}=AVAILABLE, Balance=OK`;
  });

  // -------------------------------------------------------------------------
  // TEST CASE 5: Edge-Case Lab Simulator (Ekstrem & Proteksi Division-by-Zero)
  // -------------------------------------------------------------------------
  await runCase('TC-05', 'Edge-Case Lab Simulator (Tarif Ekstrem & Upgrade Defisit)', async () => {
    const simRes = await request('POST', '/simulator/what-if', {
      tariffElasticity: {
        tariffChangePercent: -20, // penurunan tarif maksimal
        simulatedOccupiedRooms: 1, // okupansi ekstrem di bawah BEP
        utilityIncreasePercent: 50, // lonjakan beban utilitas maksimal
      },
      roomUpgrade: {
        upgradeRoomCount: 3,
        renovationCostPerRoom: 6000000,
        rateIncreasePerRoom: 100000, // lebih rendah dari kenaikan listrik!
        extraMonthlyUtilityPerRoom: 150000,
      },
      cashStressTest: {
        crisisOccupancyRate: 0, // 0% okupansi (division-by-zero / cash burn ekstrem)
        unexpectedCapex: 20000000,
        capexMonth: 1,
        months: 6,
      },
    });

    assert.strictEqual(simRes.status, 200, `Expected HTTP 200, got ${simRes.status}`);
    assert.strictEqual(simRes.json.success, true);

    // Pastikan JSON tidak mengandung NaN / Infinity
    assert.ok(!simRes.rawText.includes('NaN'), 'Response JSON tidak boleh mengandung NaN');
    assert.ok(!simRes.rawText.includes('Infinity'), 'Response JSON tidak boleh mengandung Infinity');

    const { tariffElasticity, roomUpgrade, cashStressTest } = simRes.json.data.scenarios;

    // Pastikan semua titik grafik Recharts valid (finite numbers, tidak ada null)
    for (const pt of tariffElasticity.breakEvenCurve) {
      for (const field of ['occupiedRooms', 'occupancyPercent', 'revenue', 'operatingCost', 'operatingProfit']) {
        assert.ok(Number.isFinite(pt[field]), `breakEvenCurve.${field} harus finite number, didapat ${pt[field]}`);
      }
    }
    for (const pt of cashStressTest.projections) {
      for (const field of ['month', 'openingCash', 'cashInflow', 'operatingOutflow', 'netCashflow', 'endingCash']) {
        assert.ok(Number.isFinite(pt[field]), `projections.${field} harus finite number, didapat ${pt[field]}`);
      }
    }

    // Pastikan simulator upgrade mengembalikan status tidak layak + pesan peringatan kelayakan investasi
    assert.strictEqual(roomUpgrade.outputs.feasibility, 'NOT_FEASIBLE');
    assert.ok(
      typeof roomUpgrade.outputs.advisoryNote === 'string' &&
        roomUpgrade.outputs.advisoryNote.toUpperCase().includes('TIDAK LAYAK'),
      'Harus mengembalikan pesan peringatan ketidaklayakan investasi'
    );
    assert.strictEqual(tariffElasticity.outputs.status, 'RUGI');

    return `HTTP 200, Zero NaN/Infinity, Chart points 100% finite, Upgrade=${roomUpgrade.outputs.feasibility} ("${roomUpgrade.outputs.advisoryNote.slice(0, 58)}...")`;
  });

  // Reset database kembali ke kondisi seed awal agar siap untuk uji browser UI
  await request('POST', '/seed');

  const failed = results.filter((r) => r.status === 'FAIL');
  console.log(`\n=============================================================`);
  console.log(`RINGKASAN TAHAP 1: ${results.length - failed.length}/${results.length} PASS`);
  console.log(`=============================================================\n`);

  if (failed.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('❌ Fatal Error saat menjalankan audit backend:', err);
  process.exit(1);
});
