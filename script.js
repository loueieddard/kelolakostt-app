/* ==========================================================================
   KOSTNARA — Interactive Prototype Logic (Lightweight Vanilla JS)
   Handles:
   1. Hero Live Balance Sheet & KOST-Index Scenario Switcher
   2. Kartu 1 Interactive Accrual Journal Engine Tabs
   3. Kartu 3 Interactive 10-Room Unit Economics Grid & Fair Bill Calculator
   4. Kartu Lebar 4 Mini-Simulator "Anti-Boncos" (Real-time Sliders & BEP)
   5. Interactive CoA 14-Account & Closing Audit Modal + Sticky Nav UX
   ========================================================================== */

(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Utility Formatters (Indonesian Rupiah & Tabular Numbers)
     ------------------------------------------------------------------------ */
  const idrFormatter = new Intl.NumberFormat('id-ID');

  function formatRp(amount, withSign = false) {
    const absVal = Math.abs(Math.round(amount));
    const formatted = 'Rp ' + idrFormatter.format(absVal);
    if (amount < 0) return '-' + formatted;
    if (withSign && amount > 0) return '+' + formatted;
    return formatted;
  }

  function formatNum(amount) {
    return idrFormatter.format(Math.round(amount));
  }

  /* ------------------------------------------------------------------------
     1. HERO LIVE TERMINAL: Balance Sheet & KOST-Index Scenarios
     ------------------------------------------------------------------------ */
  const heroScenarios = {
    baseline: {
      caption: 'Periode Berjalan • 8/10 Unit Terisi',
      assets: 'Rp 428.500.000',
      assetsSub: '101 Kas: Rp 31.200.000',
      liabilities: 'Rp 24.400.000',
      liabSub: '201+202: Deposit & Tangguhan',
      equity: 'Rp 404.100.000',
      equitySub: '301 Modal + Laba Diakui',
      note: '∑ Aset − (∑ Liabilitas + Ekuitas) = <strong>Rp 0</strong> • Akrual Terkunci',
      score: 82,
      statusText: 'SEHAT TERKENDALI',
      alertText: 'Pantau Unit K-04 (Servis AC 60%)',
      bars: {
        occ: { raw: 80, contrib: '24.0' },
        pay: { raw: 100, contrib: '25.0' },
        eff: { raw: 76, contrib: '19.0' },
        maint: { raw: 70, contrib: '14.0', warn: true }
      }
    },
    prepaid: {
      caption: 'Check-In K-09 • Sewa 12 Bln + Deposit',
      assets: 'Rp 438.800.000',
      assetsSub: '101 Kas: +Rp 10.300.000',
      liabilities: 'Rp 34.700.000',
      liabSub: '202 (+9,6 Jt) & 201 (+700 Rb)',
      equity: 'Rp 404.100.000',
      equitySub: 'Laba Tetap (Belum Diamortisasi)',
      note: 'Sewa 12 bln dikunci di <strong>202 Liabilitas</strong> • Selisih Neraca <strong>Rp 0</strong>',
      score: 85,
      statusText: 'SEHAT OPTIMAL',
      alertText: 'Kas +Rp 10,3 Jt aman di Liabilitas',
      bars: {
        occ: { raw: 90, contrib: '27.0' },
        pay: { raw: 100, contrib: '25.0' },
        eff: { raw: 76, contrib: '19.0' },
        maint: { raw: 70, contrib: '14.0', warn: true }
      }
    },
    closing: {
      caption: 'Pasca Tutup Buku Bulanan (Amortisasi)',
      assets: 'Rp 437.550.000',
      assetsSub: '104 Akum. Susut +Rp 1.250.000',
      liabilities: 'Rp 32.300.000',
      liabSub: '202 Diamortisasi −Rp 2.400.000',
      equity: 'Rp 405.250.000',
      equitySub: 'Laba Diakui +Rp 1.150.000',
      note: 'Amortisasi <strong>202→401</strong> & Susut <strong>504→104</strong> selesai • Selisih <strong>Rp 0</strong>',
      score: 87,
      statusText: 'PRIMA & TERUKUR',
      alertText: 'Efisiensi meningkat pasca amortisasi',
      bars: {
        occ: { raw: 90, contrib: '27.0' },
        pay: { raw: 100, contrib: '25.0' },
        eff: { raw: 80, contrib: '20.0' },
        maint: { raw: 75, contrib: '15.0', warn: false }
      }
    }
  };

  function initHeroTerminal() {
    const buttons = document.querySelectorAll('[data-hero-scenario]');
    if (!buttons.length) return;

    const els = {
      caption: document.getElementById('heroScenarioCaption'),
      assets: document.getElementById('heroAssets'),
      assetsSub: document.getElementById('heroAssetsSub'),
      liabilities: document.getElementById('heroLiabilities'),
      liabSub: document.getElementById('heroLiabSub'),
      equity: document.getElementById('heroEquity'),
      equitySub: document.getElementById('heroEquitySub'),
      note: document.getElementById('heroJournalNote'),
      score: document.getElementById('heroKostScore'),
      status: document.getElementById('heroStatusLabel'),
      alert: document.getElementById('heroAlertSnippet'),
      valOcc: document.getElementById('heroValOcc'),
      barOcc: document.getElementById('heroBarOcc'),
      valPay: document.getElementById('heroValPay'),
      barPay: document.getElementById('heroBarPay'),
      valEff: document.getElementById('heroValEff'),
      barEff: document.getElementById('heroBarEff'),
      valMaint: document.getElementById('heroValMaint'),
      barMaint: document.getElementById('heroBarMaint')
    };

    function applyScenario(key) {
      const data = heroScenarios[key];
      if (!data) return;

      buttons.forEach((btn) => {
        const active = btn.dataset.heroScenario === key;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });

      els.caption.textContent = data.caption;
      els.assets.textContent = data.assets;
      els.assetsSub.textContent = data.assetsSub;
      els.liabilities.textContent = data.liabilities;
      els.liabSub.textContent = data.liabSub;
      els.equity.textContent = data.equity;
      els.equitySub.textContent = data.equitySub;
      els.note.innerHTML = `<span class="delta-tag">AUDIT</span><span>${data.note}</span>`;
      els.score.textContent = String(data.score);
      els.status.textContent = data.statusText;
      els.alert.textContent = data.alertText;

      els.valOcc.textContent = `${data.bars.occ.raw} / 100 • +${data.bars.occ.contrib}`;
      els.barOcc.style.width = `${data.bars.occ.raw}%`;

      els.valPay.textContent = `${data.bars.pay.raw} / 100 • +${data.bars.pay.contrib}`;
      els.barPay.style.width = `${data.bars.pay.raw}%`;

      els.valEff.textContent = `${data.bars.eff.raw} / 100 • +${data.bars.eff.contrib}`;
      els.barEff.style.width = `${data.bars.eff.raw}%`;

      els.valMaint.textContent = `${data.bars.maint.raw} / 100 • +${data.bars.maint.contrib}`;
      els.barMaint.style.width = `${data.bars.maint.raw}%`;
      els.barMaint.classList.toggle('ki-fill-amber', data.bars.maint.warn);
      els.barMaint.classList.toggle('ki-fill-emerald', !data.bars.maint.warn);
      els.valMaint.classList.toggle('ki-val-warn', data.bars.maint.warn);
    }

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => applyScenario(btn.dataset.heroScenario));
    });
  }

  /* ------------------------------------------------------------------------
     2. KARTU 1: Interactive Journal Entry Switcher
     ------------------------------------------------------------------------ */
  const journalEntries = {
    prepaid: {
      ref: 'REF #JRN-2026-081 • Kamar K-02 (Termin 12 Bulan + Deposit)',
      rows: [
        { code: '101', name: 'Kas', debit: '10.300.000', credit: '—', isCredit: false },
        { code: '202', name: 'Pendapatan Sewa Diterima di Muka', debit: '—', credit: '9.600.000', isCredit: true },
        { code: '201', name: 'Utang Deposit Penghuni', debit: '—', credit: '700.000', isCredit: true }
      ],
      total: '10.300.000',
      note: '<strong>Catatan Akrual:</strong> Sewa Rp 9.600.000 ditangguhkan di Liabilitas (<span class="mono">202</span>) dan baru diakui Rp 800.000/bulan ke <span class="mono">401 Pendapatan Sewa</span> saat Tutup Buku.'
    },
    closing: {
      ref: 'REF #JRN-2026-099 • Eksekusi Tutup Buku & Penyusutan Bulanan',
      rows: [
        { code: '202', name: 'Pendapatan Sewa Diterima di Muka', debit: '2.400.000', credit: '—', isCredit: false },
        { code: '401', name: 'Pendapatan Sewa Kamar', debit: '—', credit: '2.400.000', isCredit: true },
        { code: '504', name: 'Beban Penyusutan Aset Kos', debit: '1.250.000', credit: '—', isCredit: false },
        { code: '104', name: 'Akumulasi Penyusutan Aset Kos', debit: '—', credit: '1.250.000', isCredit: true }
      ],
      total: '3.650.000',
      note: '<strong>Tutup Buku 1-Klik:</strong> Mengakui hak sewa 1 bulan dari 3 penghuni tahunan (<span class="mono">202 → 401</span>) sekaligus mencatat beban non-kas penyusutan bangunan &amp; furnitur (<span class="mono">504 → 104</span>).'
    },
    checkout: {
      ref: 'REF #JRN-2026-104 • Rekonsiliasi Deposit Check-Out (Kamar K-06)',
      rows: [
        { code: '201', name: 'Utang Deposit Penghuni', debit: '700.000', credit: '—', isCredit: false },
        { code: '101', name: 'Kas (Pengembalian Bersih ke Penghuni)', debit: '—', credit: '550.000', isCredit: true },
        { code: '402', name: 'Pendapatan Denda & Utilitas (Cat & Kunci)', debit: '—', credit: '150.000', isCredit: true }
      ],
      total: '700.000',
      note: '<strong>Deposit Reconciliation:</strong> Kewajiban <span class="mono">201</span> lunas Rp 700.000; penghuni menerima sisa bersih Rp 550.000 dan potongan kerusakan Rp 150.000 otomatis tercatat ke <span class="mono">402</span>.'
    }
  };

  function initJournalTabs() {
    const tabs = document.querySelectorAll('[data-journal]');
    if (!tabs.length) return;

    const refEl = document.getElementById('journalRef');
    const tbody = document.getElementById('journalTableBody');
    const totDebit = document.getElementById('journalTotalDebit');
    const totCredit = document.getElementById('journalTotalCredit');
    const noteEl = document.getElementById('journalExplanation');

    function renderJournal(key) {
      const entry = journalEntries[key];
      if (!entry) return;

      tabs.forEach((tab) => {
        const active = tab.dataset.journal === key;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });

      refEl.textContent = entry.ref;
      tbody.innerHTML = entry.rows
        .map(
          (row) => `
          <tr class="${row.isCredit ? 'credit-row' : ''}">
            <td><span class="coa-code mono">${row.code}</span> ${row.name}</td>
            <td class="num-col mono ${row.debit === '—' ? 'muted' : ''}">${row.debit}</td>
            <td class="num-col mono ${row.credit === '—' ? 'muted' : ''}">${row.credit}</td>
          </tr>
        `
        )
        .join('');

      totDebit.textContent = entry.total;
      totCredit.textContent = entry.total;
      noteEl.innerHTML = entry.note;
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => renderJournal(tab.dataset.journal));
    });
  }

  /* ------------------------------------------------------------------------
     3. KARTU 3: 10-Room Unit Economics Grid & Fair Bill Calculator
     ------------------------------------------------------------------------ */
  const roomsData = [
    { id: 'K-01', type: 'VIP / AC', status: 'occupied', tenant: 'Dimas Pratama', rate: 1100000, maint: 75000, note: 'Pembayaran termin 6 bulan lancar. Margin unit sangat sehat (93%).' },
    { id: 'K-02', type: 'Standar', status: 'occupied', tenant: 'Raka Mahendra', rate: 800000, maint: 0, note: 'Sewa 12 bulan dikunci di 202 Pendapatan Diterima di Muka.' },
    { id: 'K-03', type: 'Standar', status: 'occupied', tenant: 'Nadia Putri', rate: 800000, maint: 50000, note: 'Penggantian kran air Rp 50.000 (6,2% tarif). Masih dalam batas aman.' },
    { id: 'K-04', type: 'Standar', status: 'occupied', tenant: 'Budi Santoso', rate: 800000, maint: 480000, alert: '60%', note: 'Peringatan Vampir Biaya: Servis AC + kebocoran pipa menyedot 60% tarif bulan ini.' },
    { id: 'K-05', type: 'VIP / AC', status: 'occupied', tenant: 'Aulia Rahman', rate: 1100000, maint: 45000, note: 'Unit VIP stabil, kontribusi laba tertinggi kedua bulan berjalan.' },
    { id: 'K-06', type: 'Standar', status: 'due', tenant: 'Fajar Nugroho', rate: 800000, maint: 0, alert: 'H+3', note: 'Jatuh Tempo H+3: Tercatat di 102 Piutang Sewa Penghuni Rp 800.000.' },
    { id: 'K-07', type: 'Standar', status: 'occupied', tenant: 'Siti Rahmawati', rate: 800000, maint: 0, note: 'Lunas tepat waktu tiap tanggal 1. Beban perbaikan Rp 0.' },
    { id: 'K-08', type: 'VIP / AC', status: 'occupied', tenant: 'Kevin Wijaya', rate: 1100000, maint: 0, note: 'Termin bulanan lunas tepat waktu. Tidak ada keluhan fasilitas.' },
    { id: 'K-09', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kamar siap huni. Tidak dibebankan iuran utilitas pada Fair Bill Calculator.' },
    { id: 'K-10', type: 'Standar', status: 'vacant', tenant: 'Belum Terisi', rate: 800000, maint: 0, note: 'Kandidat prioritas simulasi upgrade VIP/AC di Lab Simulator.' }
  ];

  function initRoomsAndFairBill() {
    const grid = document.getElementById('roomGrid');
    if (!grid) return;

    const activeRoomsCount = roomsData.filter((r) => r.status !== 'vacant').length;
    const occupiedCount = roomsData.filter((r) => r.status === 'occupied').length;
    const dueCount = roomsData.filter((r) => r.status === 'due').length;
    const vacantCount = roomsData.filter((r) => r.status === 'vacant').length;

    document.getElementById('countOccupied').textContent = String(occupiedCount);
    document.getElementById('countDue').textContent = String(dueCount);
    document.getElementById('countVacant').textContent = String(vacantCount);
    document.getElementById('activeRoomSummary').textContent = `${activeRoomsCount} Penghuni Aktif / 10 Unit`;
    document.getElementById('billDivisor').textContent = `${activeRoomsCount} Kamar Aktif`;

    const inspId = document.getElementById('inspRoomId');
    const inspTitle = document.getElementById('inspRoomTitle');
    const inspNote = document.getElementById('inspRoomNote');
    const inspRate = document.getElementById('inspRoomRate');
    const inspMaint = document.getElementById('inspRoomMaint');
    const inspNet = document.getElementById('inspRoomNet');

    let selectedId = 'K-04';

    function statusLabel(status) {
      if (status === 'occupied') return 'Terisi';
      if (status === 'due') return 'Jatuh Tempo';
      return 'Kosong';
    }

    function selectRoom(id) {
      selectedId = id;
      const room = roomsData.find((r) => r.id === id);
      if (!room) return;

      grid.querySelectorAll('.room-tile').forEach((tile) => {
        const isSel = tile.dataset.roomId === id;
        tile.classList.toggle('is-selected', isSel);
        tile.setAttribute('aria-selected', String(isSel));
      });

      const effectiveRevenue = room.status === 'vacant' ? 0 : room.rate;
      const netUnit = effectiveRevenue - room.maint;

      inspId.textContent = room.id;
      inspTitle.textContent = `${room.type} • ${statusLabel(room.status)} (${room.tenant})`;
      inspNote.textContent = room.note;
      inspRate.textContent = formatRp(room.rate);
      inspMaint.textContent = formatRp(room.maint);
      inspMaint.classList.toggle('text-amber', room.maint >= room.rate * 0.3);
      inspNet.textContent = room.status === 'vacant' ? 'Rp 0 (Kosong)' : formatRp(netUnit);
      inspNet.classList.toggle('text-emerald', room.status !== 'vacant' && netUnit > 0);
    }

    grid.innerHTML = roomsData
      .map(
        (room) => `
        <button
          type="button"
          class="room-tile status-${room.status} ${room.id === selectedId ? 'is-selected' : ''}"
          role="option"
          aria-selected="${room.id === selectedId}"
          data-room-id="${room.id}"
        >
          <div class="room-tile-top">
            <span class="room-code mono">${room.id}</span>
            ${room.alert ? `<span class="room-flag mono">${room.alert}</span>` : ''}
          </div>
          <span class="room-type">${room.type}</span>
          <span class="room-price mono">${room.status === 'vacant' ? 'Kosong' : 'Rp ' + (room.rate / 1000) + 'k'}</span>
        </button>
      `
      )
      .join('');

    grid.querySelectorAll('.room-tile').forEach((tile) => {
      tile.addEventListener('click', () => selectRoom(tile.dataset.roomId));
    });

    selectRoom(selectedId);

    // Fair Bill Calculator live updates
    const billElectric = document.getElementById('billElectric');
    const billWater = document.getElementById('billWater');
    const billInternet = document.getElementById('billInternet');
    const billTotalEl = document.getElementById('billTotal');
    const billPerTenantEl = document.getElementById('billPerTenant');

    function updateFairBill() {
      const e = Math.max(0, Number(billElectric.value) || 0);
      const w = Math.max(0, Number(billWater.value) || 0);
      const i = Math.max(0, Number(billInternet.value) || 0);
      const total = e + w + i;
      const perTenant = activeRoomsCount > 0 ? total / activeRoomsCount : 0;

      billTotalEl.textContent = formatRp(total);
      billPerTenantEl.textContent = `${formatRp(perTenant)} / bln`;
    }

    [billElectric, billWater, billInternet].forEach((input) => {
      input.addEventListener('input', updateFairBill);
    });
    updateFairBill();
  }

  /* ------------------------------------------------------------------------
     4. KARTU LEBAR 4: Mini-Simulator "Anti-Boncos" (Real-Time Vanilla JS)
     ------------------------------------------------------------------------ */
  function initMiniSimulator() {
    const FIXED_COST = 1800000;
    const TOTAL_ROOMS = 10;

    const rateSlider = document.getElementById('rateSlider');
    const occSlider = document.getElementById('occSlider');
    if (!rateSlider || !occSlider) return;

    const rateOutput = document.getElementById('rateOutput');
    const occOutput = document.getElementById('occOutput');
    const formulaReadout = document.getElementById('simFormulaReadout');
    const statusBadge = document.getElementById('simStatusBadge');
    const revenueEl = document.getElementById('simRevenue');
    const netProfitEl = document.getElementById('simNetProfit');
    const marginSubEl = document.getElementById('simMarginSub');
    const bepRoomsEl = document.getElementById('simBepRooms');
    const bepDetailEl = document.getElementById('simBepDetail');
    const safetyTextEl = document.getElementById('simSafetyText');
    const bepCellsContainer = document.getElementById('bepCells');
    const presetButtons = document.querySelectorAll('[data-preset-rate]');

    function updateRangeFill(slider) {
      const min = Number(slider.min);
      const max = Number(slider.max);
      const val = Number(slider.value);
      const pct = ((val - min) / (max - min)) * 100;
      slider.style.background = `linear-gradient(to right, #0F5132 0%, #0F5132 ${pct}%, #E2E0D8 ${pct}%, #E2E0D8 100%)`;
    }

    function syncPresetActive(rate, occ) {
      presetButtons.forEach((btn) => {
        const match =
          Number(btn.dataset.presetRate) === rate &&
          Number(btn.dataset.presetOcc) === occ;
        btn.classList.toggle('is-active', match);
      });
    }

    function calculateAndRender() {
      const rate = Number(rateSlider.value);
      const occ = Number(occSlider.value);

      updateRangeFill(rateSlider);
      updateRangeFill(occSlider);
      syncPresetActive(rate, occ);

      const revenue = rate * occ;
      const netProfit = revenue - FIXED_COST;
      const bepExact = FIXED_COST / rate;
      const bepMinRooms = Math.ceil(bepExact);
      const bepOccPct = Math.round((bepMinRooms / TOTAL_ROOMS) * 100);
      const operatingMargin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

      // Update slider readouts
      rateOutput.textContent = formatRp(rate);
      occOutput.textContent = `${occ} / ${TOTAL_ROOMS} Kamar (${occ * 10}%)`;
      formulaReadout.textContent = `${occ} kamar × ${formatRp(rate)} − ${formatRp(FIXED_COST)}`;

      // Update metrics
      revenueEl.textContent = formatRp(revenue);
      netProfitEl.textContent = netProfit === 0 ? 'Rp 0' : formatRp(netProfit, true);
      marginSubEl.textContent = `Margin Operasi: ${operatingMargin.toFixed(1)}%`;

      bepRoomsEl.textContent = `${bepMinRooms} Kamar`;
      bepDetailEl.textContent = `Exact ${bepExact.toFixed(2)} kmr • ${bepOccPct}% okupansi`;

      // Status badge & semantic color state
      statusBadge.classList.remove('status-profit', 'status-loss', 'status-even');
      netProfitEl.classList.remove('text-emerald', 'text-amber');
      safetyTextEl.classList.remove('text-emerald', 'text-amber');

      if (netProfit > 0) {
        statusBadge.textContent = 'UNTUNG';
        statusBadge.classList.add('status-profit');
        netProfitEl.classList.add('text-emerald');
        const marginRooms = occ - bepMinRooms;
        safetyTextEl.textContent =
          marginRooms > 0
            ? `Margin Aman: +${marginRooms} kamar di atas BEP`
            : `Tepat melampaui BEP (surplus ${formatRp(netProfit)})`;
        safetyTextEl.classList.add('text-emerald');
      } else if (netProfit < 0) {
        statusBadge.textContent = 'RUGI';
        statusBadge.classList.add('status-loss');
        netProfitEl.classList.add('text-amber');
        const needed = bepMinRooms - occ;
        safetyTextEl.textContent = `Defisit: butuh +${needed} kamar lagi untuk mencapai BEP`;
        safetyTextEl.classList.add('text-amber');
      } else {
        statusBadge.textContent = 'IMPAS (BEP)';
        statusBadge.classList.add('status-even');
        safetyTextEl.textContent = 'Titik Impas: pendapatan tepat menutup biaya tetap';
      }

      // Render 10-room Break-Even Occupancy visual cells
      let cellsHtml = '';
      for (let i = 1; i <= TOTAL_ROOMS; i++) {
        let cls = 'bep-cell';
        if (i <= occ && i <= bepMinRooms) {
          cls += ' is-bep-covered';
        } else if (i <= occ && i > bepMinRooms) {
          cls += ' is-profit-unit';
        } else if (i > occ && i <= bepMinRooms) {
          cls += ' is-bep-deficit';
        }
        cellsHtml += `<div class="${cls}">K${String(i).padStart(2, '0')}</div>`;
      }
      bepCellsContainer.innerHTML = cellsHtml;
    }

    rateSlider.addEventListener('input', calculateAndRender);
    occSlider.addEventListener('input', calculateAndRender);

    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        rateSlider.value = btn.dataset.presetRate;
        occSlider.value = btn.dataset.presetOcc;
        calculateAndRender();
      });
    });

    calculateAndRender();
  }

  /* ------------------------------------------------------------------------
     5. INTERACTIVE DEMO & 14-ACCOUNT COA MODAL (Audit Verification)
     ------------------------------------------------------------------------ */
  const initialCoAState = [
    { code: '101', name: 'Kas', category: 'Aset Lancar', normal: 'Debit', balance: 31200000 },
    { code: '102', name: 'Piutang Sewa Penghuni', category: 'Aset Lancar', normal: 'Debit', balance: 800000 },
    { code: '103', name: 'Bangunan & Furnitur Kos', category: 'Aset Tetap', normal: 'Debit', balance: 420000000 },
    { code: '104', name: 'Akumulasi Penyusutan Aset Kos', category: 'Kontra Aset Tetap', normal: 'Kredit', balance: 23500000 },
    { code: '201', name: 'Utang Deposit Penghuni', category: 'Liabilitas Jangka Pendek', normal: 'Kredit', balance: 5600000 },
    { code: '202', name: 'Pendapatan Sewa Diterima di Muka', category: 'Liabilitas Jangka Pendek', normal: 'Kredit', balance: 18800000 },
    { code: '301', name: 'Modal Pemilik', category: 'Ekuitas', normal: 'Kredit', balance: 401300000 },
    { code: '302', name: 'Prive', category: 'Kontra Ekuitas', normal: 'Debit', balance: 1000000 },
    { code: '401', name: 'Pendapatan Sewa Kamar', category: 'Pendapatan', normal: 'Kredit', balance: 6800000 },
    { code: '402', name: 'Pendapatan Denda & Utilitas', category: 'Pendapatan', normal: 'Kredit', balance: 200000 },
    { code: '501', name: 'Beban Listrik, Air & Internet', category: 'Beban Operasional', normal: 'Debit', balance: 1100000 },
    { code: '502', name: 'Beban Perbaikan & Maintenance Kamar', category: 'Beban Operasional', normal: 'Debit', balance: 650000 },
    { code: '503', name: 'Beban Kebersihan & Operasional', category: 'Beban Operasional', normal: 'Debit', balance: 450000 },
    { code: '504', name: 'Beban Penyusutan Aset Kos', category: 'Beban Non-Kas', normal: 'Debit', balance: 1000000 }
  ];

  function initDemoModal() {
    const modal = document.getElementById('demoModal');
    const openBtns = document.querySelectorAll('[data-open-demo]');
    const closeBtn = document.getElementById('closeDemoModal');
    const runClosingBtn = document.getElementById('modalRunClosingBtn');
    const resetBtn = document.getElementById('modalResetBtn');
    const goSimBtn = document.getElementById('modalGoSimBtn');
    const tbody = document.getElementById('coaTableBody');
    const statusEl = document.getElementById('modalBalanceStatus');
    const logEl = document.getElementById('modalClosingLog');

    if (!modal || !tbody) return;

    let closingCount = 0;
    let accounts = initialCoAState.map((acc) => ({ ...acc }));

    function getBalance(code) {
      return accounts.find((a) => a.code === code).balance;
    }

    function renderCoA() {
      tbody.innerHTML = accounts
        .map(
          (acc) => `
          <tr>
            <td class="mono"><span class="coa-code">${acc.code}</span></td>
            <td><strong>${acc.name}</strong></td>
            <td>${acc.category}</td>
            <td class="mono">${acc.normal}</td>
            <td class="num-col mono">${formatNum(acc.balance)}</td>
          </tr>
        `
        )
        .join('');

      const totalAssets =
        getBalance('101') + getBalance('102') + getBalance('103') - getBalance('104');
      const totalLiabilities = getBalance('201') + getBalance('202');
      const revenue = getBalance('401') + getBalance('402');
      const expense =
        getBalance('501') + getBalance('502') + getBalance('503') + getBalance('504');
      const totalEquity = getBalance('301') - getBalance('302') + (revenue - expense);
      const diff = totalAssets - (totalLiabilities + totalEquity);

      statusEl.textContent = `NERACA SEIMBANG (SELISIH ${formatRp(diff)}) • Aset ${formatRp(totalAssets)} = Liabilitas ${formatRp(totalLiabilities)} + Ekuitas ${formatRp(totalEquity)}`;
    }

    function openModal() {
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      renderCoA();
      closeBtn.focus();
    }

    function closeModal() {
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    openBtns.forEach((btn) => btn.addEventListener('click', openModal));
    closeBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    runClosingBtn.addEventListener('click', () => {
      const acc202 = accounts.find((a) => a.code === '202');
      const acc401 = accounts.find((a) => a.code === '401');
      const acc504 = accounts.find((a) => a.code === '504');
      const acc104 = accounts.find((a) => a.code === '104');

      const amortAmount = Math.min(2400000, acc202.balance);
      const deprAmount = 1250000;

      acc202.balance -= amortAmount;
      acc401.balance += amortAmount;
      acc504.balance += deprAmount;
      acc104.balance += deprAmount;
      closingCount += 1;

      renderCoA();
      logEl.textContent = `Tutup Buku #${closingCount} berhasil: Amortisasi 202 → 401 (${formatRp(amortAmount)}) & Penyusutan 504 → 104 (${formatRp(deprAmount)}). Persamaan Neraca tetap terkunci Rp 0.`;
    });

    resetBtn.addEventListener('click', () => {
      closingCount = 0;
      accounts = initialCoAState.map((acc) => ({ ...acc }));
      renderCoA();
      logEl.textContent = 'Data di-reset ke Bulan 0 (Data Dummy 10 Kamar). Siap untuk pengujian siklus akrual berikutnya.';
    });

    goSimBtn.addEventListener('click', () => {
      closeModal();
    });
  }

  /* ------------------------------------------------------------------------
     6. NAVIGATION UX (Mobile Drawer + Active Section Highlight + Smooth Pulse)
     ------------------------------------------------------------------------ */
  function initNavigationUX() {
    const menuBtn = document.getElementById('mobileMenuBtn');
    const mobileNav = document.getElementById('mobileNav');
    const simCard = document.getElementById('simulator');
    const heroRunBtn = document.getElementById('heroRunProtoBtn');

    if (menuBtn && mobileNav) {
      menuBtn.addEventListener('click', () => {
        const expanded = menuBtn.getAttribute('aria-expanded') === 'true';
        menuBtn.setAttribute('aria-expanded', String(!expanded));
        mobileNav.hidden = expanded;
      });

      mobileNav.querySelectorAll('a, button').forEach((item) => {
        item.addEventListener('click', () => {
          menuBtn.setAttribute('aria-expanded', 'false');
          mobileNav.hidden = true;
        });
      });
    }

    if (heroRunBtn && simCard) {
      heroRunBtn.addEventListener('click', () => {
        simCard.classList.add('is-highlighted');
        setTimeout(() => simCard.classList.remove('is-highlighted'), 1400);
      });
    }

    // Active section indicator on scroll
    const navLinks = document.querySelectorAll('.main-nav .nav-link');
    const sections = ['masalah', 'mesin-akrual', 'kost-index', 'simulator']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    if ('IntersectionObserver' in window && sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const targetHref = `#${entry.target.id}`;
              navLinks.forEach((link) => {
                link.classList.toggle('is-active', link.getAttribute('href') === targetHref);
              });
            }
          });
        },
        { rootMargin: '-35% 0px -55% 0px' }
      );
      sections.forEach((sec) => observer.observe(sec));
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap All Modules on DOM Ready
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initHeroTerminal();
    initJournalTabs();
    initRoomsAndFairBill();
    initMiniSimulator();
    initDemoModal();
    initNavigationUX();
  });
})();
