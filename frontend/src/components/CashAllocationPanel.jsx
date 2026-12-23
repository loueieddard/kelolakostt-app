import React, { useEffect, useState } from 'react';
import {
  Landmark,
  Wallet,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  X,
  ArrowDownRight,
  Settings2,
  Target,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from './IconBadge';
import { formatRp } from '../utils/formatters';

const HARMONIOUS_POCKET_THEME = {
  deposit: { barClass: 'bg-slate-600', hex: '#475569' },
  unearned: { barClass: 'bg-sky-500', hex: '#0EA5E9' },
  maintenance_asset: { barClass: 'bg-amber-400', hex: '#FBBF24' },
  tax_reserve: { barClass: 'bg-teal-400', hex: '#2DD4BF' },
  safe_to_spend: { barClass: 'bg-[#00AB6B]', hex: '#00AB6B' },
};

export default function CashAllocationPanel() {
  const {
    cashAllocation,
    cashAllocationRules,
    updateCashAllocationRules,
    recordOwnerDraw,
  } = useKost();

  const [isPriveModalOpen, setIsPriveModalOpen] = useState(false);
  const [drawAmount, setDrawAmount] = useState('');
  const [drawNotes, setDrawNotes] = useState('');
  const [acknowledgedRiskOverride, setAcknowledgedRiskOverride] = useState(false);

  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [rulesForm, setRulesForm] = useState({
    maintenanceReservePct: cashAllocationRules?.maintenanceReservePct ?? 5,
    taxReservePct: cashAllocationRules?.taxReservePct ?? 0.5,
    monthlyOwnerDrawTarget: cashAllocationRules?.monthlyOwnerDrawTarget ?? 2000000,
  });

  useEffect(() => {
    if (!cashAllocationRules) return;
    setRulesForm({
      maintenanceReservePct: cashAllocationRules.maintenanceReservePct,
      taxReservePct: cashAllocationRules.taxReservePct,
      monthlyOwnerDrawTarget: cashAllocationRules.monthlyOwnerDrawTarget,
    });
  }, [cashAllocationRules]);

  if (!cashAllocation) return null;

  const {
    totalCash,
    totalReserved,
    safeToSpend,
    isCashDeficit,
    deficitAmount,
    ownerDrawsTotal,
    currentMonthOwnerDraw,
    monthlyOwnerDrawTarget,
    monthlyDrawTargetPercent,
    rules,
    pockets,
  } = cashAllocation;

  const safePocket = pockets.find((p) => p.id === 'safe_to_spend') || pockets[pockets.length - 1];

  const numericDrawAmount = Math.max(0, Math.round(Number(drawAmount || 0)));
  const exceedsTotalCash = numericDrawAmount > totalCash;
  const exceedsSafeLimit = numericDrawAmount > safeToSpend && !exceedsTotalCash;
  const excessOverSafe = Math.max(0, numericDrawAmount - safeToSpend);

  // Proyeksi progres target prive bulan berjalan jika penarikan baru disetujui
  const projectedMonthDraw = currentMonthOwnerDraw + numericDrawAmount;
  const projectedTargetPct =
    monthlyOwnerDrawTarget > 0
      ? Math.round((projectedMonthDraw / monthlyOwnerDrawTarget) * 1000) / 10
      : 0;
  const exceedsMonthlyTarget =
    monthlyOwnerDrawTarget > 0 && projectedMonthDraw > monthlyOwnerDrawTarget;

  const openPriveModal = () => {
    const defaultSuggested =
      safeToSpend > 0
        ? Math.min(safeToSpend, Math.max(500000, monthlyOwnerDrawTarget - currentMonthOwnerDraw))
        : '';
    setDrawAmount(defaultSuggested > 0 ? String(defaultSuggested) : '');
    setDrawNotes('');
    setAcknowledgedRiskOverride(false);
    setIsPriveModalOpen(true);
  };

  const handleDrawAmountChange = (value) => {
    setDrawAmount(value);
    setAcknowledgedRiskOverride(false);
  };

  const handleConfirmDraw = (e) => {
    e.preventDefault();
    if (numericDrawAmount <= 0 || exceedsTotalCash) return;
    if (exceedsSafeLimit && !acknowledgedRiskOverride) return;

    const res = recordOwnerDraw(numericDrawAmount, drawNotes);
    if (res.ok) {
      setIsPriveModalOpen(false);
      setDrawAmount('');
      setDrawNotes('');
      setAcknowledgedRiskOverride(false);
    }
  };

  const handleSaveRules = (e) => {
    e.preventDefault();
    const res = updateCashAllocationRules({
      maintenanceReservePct: Number(rulesForm.maintenanceReservePct),
      taxReservePct: Number(rulesForm.taxReservePct),
      monthlyOwnerDrawTarget: Number(rulesForm.monthlyOwnerDrawTarget),
    });
    if (res.ok) {
      setIsRulesOpen(false);
    }
  };

  const currentProgressBarWidth = Math.min(100, Math.max(0, monthlyDrawTargetPercent));
  const projectedProgressBarWidth = Math.min(100, Math.max(0, projectedTargetPct));

  return (
    <section className="rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/75 pb-4">
        <div className="group flex items-start gap-3.5">
          <IconBadge
            icon={Landmark}
            tone={isCashDeficit ? 'danger' : 'finance'}
            size="lg"
            ping={isCashDeficit}
          />
          <div>
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#008754]">
              PORTOFOLIO ALOKASI KAS AMAN (5 KANTONG KAS AKRUAL) &amp; TARGET PRIVE
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-slate-800">
              Pemisahan Rekening &amp; Batas Aman Tarik Prive
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Membagi saldo <span className="font-mono font-semibold text-slate-800">Akun 101 Kas</span>{' '}
              sebesar <strong className="font-mono text-slate-800 tabular-nums">{formatRp(totalCash)}</strong> ke dalam 5
              kantong proporsional (Deposit, Sewa di Muka, Perawatan {rules.maintenanceReservePct}%,
              Pajak {rules.taxReservePct}%, dan Kas Bebas Aman).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="rounded-xl border border-slate-200/75 bg-[#F8FAFC] px-3.5 py-2 font-mono text-xs tabular-nums">
            <span className="block text-[9.5px] uppercase text-slate-500">
              Prive Bulan Ini / Target
            </span>
            <strong
              className={
                monthlyOwnerDrawTarget > 0 && currentMonthOwnerDraw > monthlyOwnerDrawTarget
                  ? 'text-rose-600'
                  : 'text-slate-800'
              }
            >
              {formatRp(currentMonthOwnerDraw)}
            </strong>{' '}
            <span className="text-[10.5px] text-slate-400">
              / {formatRp(monthlyOwnerDrawTarget)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsRulesOpen((v) => !v)}
            className="group inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-2.5 font-mono text-[11px] font-semibold text-slate-700 transition-all duration-200 hover:border-[#00AB6B]/40 hover:bg-[#E8F8F2] hover:text-[#008754] active:scale-95"
          >
            <Settings2
              strokeWidth={2.2}
              className="h-3.5 w-3.5 text-sky-600 transition-transform duration-200 group-hover:scale-110"
            />
            Atur Persentase &amp; Target Prive
          </button>

          <button
            type="button"
            onClick={openPriveModal}
            className="group inline-flex items-center gap-1.5 rounded-xl bg-[#00AB6B] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] active:scale-95"
          >
            <ArrowDownRight
              strokeWidth={2.2}
              className="h-4 w-4 text-white transition-transform duration-200 group-hover:scale-110"
            />
            Catat Tarik Prive (Pribadi)
          </button>
        </div>
      </div>

      {/* Collapsible Settings Bar: Atur Persentase Cadangan & Target Prive Bulanan */}
      {isRulesOpen && (
        <form
          onSubmit={handleSaveRules}
          className="mt-4 rounded-xl border border-[#C8EFE0] bg-[#E8F8F2]/60 p-4 text-xs"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-forest">
              PENGATURAN PERSENTASE CADANGAN OTOMATIS &amp; TARGET PRIVE BULANAN
            </span>
            <span className="font-mono text-[10.5px] text-ink-secondary">
              Basis Persentase: Pendapatan Sewa Diakui (Akun 401)
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                Cadangan Perawatan (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                required
                value={rulesForm.maintenanceReservePct}
                onChange={(e) =>
                  setRulesForm((f) => ({ ...f, maintenanceReservePct: e.target.value }))
                }
                className="w-full rounded border border-hairline-strong bg-white px-3 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                Cadangan Pajak UMKM (%)
              </label>
              <input
                type="number"
                min={0}
                max={30}
                step="0.1"
                required
                value={rulesForm.taxReservePct}
                onChange={(e) => setRulesForm((f) => ({ ...f, taxReservePct: e.target.value }))}
                className="w-full rounded border border-hairline-strong bg-white px-3 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] font-bold uppercase text-ink-secondary">
                Target Prive Bulanan (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                required
                value={rulesForm.monthlyOwnerDrawTarget}
                onChange={(e) =>
                  setRulesForm((f) => ({ ...f, monthlyOwnerDrawTarget: e.target.value }))
                }
                className="w-full rounded border border-hairline-strong bg-white px-3 py-1.5 font-mono text-xs font-bold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
              />
            </div>

            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRulesOpen(false)}
                className="rounded border border-hairline-strong bg-white px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:text-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded bg-emerald-forest px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-hover"
              >
                Simpan Pengaturan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Red Deficit Liquidity Warning Banner (if isCashDeficit === true) */}
      {isCashDeficit && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-md border border-terracotta-border border-l-4 border-l-terracotta bg-terracotta-soft p-4"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
          <div className="text-xs leading-relaxed text-ink">
            <p className="font-display text-sm font-bold text-terracotta">
              Peringatan Defisit Likuiditas: Dana Titipan / Cadangan Terpakai{' '}
              <span className="font-mono">{formatRp(deficitAmount)}</span>
            </p>
            <p className="mt-1 text-ink-secondary">
              Total Kas Anda saat ini (
              <span className="font-mono font-semibold">{formatRp(totalCash)}</span>) lebih rendah
              dibanding total kewajiban &amp; 4 pos cadangan wajib (
              <span className="font-mono font-semibold">{formatRp(totalReserved)}</span>). Tunda
              penarikan pribadi (Prive) dan tutup selisih{' '}
              <strong className="font-mono text-terracotta">{formatRp(deficitAmount)}</strong> dari
              penerimaan sewa bulan berikutnya agar dana deposit penghuni tetap aman.
            </p>
          </div>
        </div>
      )}

      {/* Stacked Progress Bar Visualization (5 Pockets) */}
      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
          <span className="font-semibold text-ink-secondary">
            PROPORSI ALOKASI 5 KANTONG KAS ({formatRp(totalCash)}) • Akumulasi Prive 302:{' '}
            {formatRp(ownerDrawsTotal)}
          </span>
          <span
            className={
              isCashDeficit ? 'font-bold text-terracotta' : 'font-bold text-emerald-forest'
            }
          >
            {isCashDeficit
              ? `Kas Bebas (Pos 5): Rp 0 (Defisit ${formatRp(deficitAmount)})`
              : `Kas Bebas Aman (Pos 5): ${formatRp(safeToSpend)} (${safePocket?.percentOfCash ?? 0}%)`}
          </span>
        </div>

        <div
          className="flex h-3.5 w-full overflow-hidden rounded-full bg-slate-100"
          aria-label="Stacked Progress Bar 5 Kantong Kas Akrual"
        >
          {pockets.map((pocket) => {
            if (pocket.barPercent <= 0) return null;
            const visual = HARMONIOUS_POCKET_THEME[pocket.id];
            return (
              <div
                key={pocket.id}
                style={{ width: `${pocket.barPercent}%` }}
                title={`Pos ${pocket.number}: ${pocket.name} — ${formatRp(pocket.amount)} (${pocket.percentOfCash}%)`}
                className={`h-full border-r border-white/50 transition-all duration-300 last:border-r-0 ${
                  visual?.barClass || 'bg-[#00AB6B]'
                }`}
              />
            );
          })}
        </div>

        {/* Legend Strip */}
        <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[11px] text-slate-600 tabular-nums">
          {pockets.map((p) => {
            const visual = HARMONIOUS_POCKET_THEME[p.id];
            return (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <i
                  className={`h-2.5 w-2.5 rounded-full ${visual?.barClass || 'bg-[#00AB6B]'}`}
                />
                <span>
                  P{p.number} {p.name.split(' ').slice(0, 2).join(' ')} ({p.percentOfCash}%)
                </span>
              </span>
            );
          })}
        </div>
      </div>

      {/* 5 Pocket Cards Grid */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {pockets.map((pocket) => {
          const isSafePocket = pocket.id === 'safe_to_spend';
          const visual = HARMONIOUS_POCKET_THEME[pocket.id];
          return (
            <article
              key={pocket.id}
              className={`flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:border-slate-300/80 ${
                isSafePocket && !isCashDeficit
                  ? 'border-[#C8EFE0] bg-[#E8F8F2]/65'
                  : isSafePocket && isCashDeficit
                  ? 'border-rose-200/90 bg-rose-50/60'
                  : 'border-slate-200/75 bg-[#F8FAFC]'
              }`}
              style={{ borderTopWidth: '3px', borderTopColor: visual?.hex || pocket.colorHex }}
            >
              <div>
                <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-ink-muted">
                  POS {pocket.number} • {pocket.accountCode}
                </span>

                <h3 className="mt-1 font-display text-sm font-bold leading-snug text-ink">
                  {pocket.name}
                </h3>

                <div className="mt-2 flex items-baseline justify-between gap-1 font-mono tabular-nums">
                  <strong
                    className={`text-base font-bold ${
                      isSafePocket
                        ? isCashDeficit
                          ? 'text-terracotta'
                          : 'text-emerald-forest'
                        : 'text-ink'
                    }`}
                  >
                    {formatRp(pocket.amount)}
                  </strong>
                  <span className="text-[10.5px] font-semibold text-ink-secondary">
                    {pocket.percentOfCash}%
                  </span>
                </div>

                <p className="mt-2 text-[11px] leading-relaxed text-ink-secondary">
                  {pocket.description}
                </p>
              </div>

              <div className="mt-3 border-t border-hairline pt-2">
                <span className="block font-mono text-[9px] font-bold uppercase tracking-wider text-ink-muted">
                  SARAN PENYIMPANAN:
                </span>
                <p className="mt-0.5 text-[10.5px] font-semibold text-ink">
                  {pocket.storageAdvice}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* ====================================================================
          MODAL "CATAT TARIK PRIVE (PRIBADI)" — Debit 302 Prive / Kredit 101 Kas
          + Progres Target Prive Bulanan + Guard Konfirmasi Wajib bila > Pos 5
         ==================================================================== */}
      {isPriveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="priveModalTitle"
        >
          <form
            onSubmit={handleConfirmDraw}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-lg border border-ink bg-white"
          >
            <div className="flex items-start justify-between gap-3 border-b border-hairline bg-alabaster px-5 py-4">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-emerald-forest">
                  <Wallet className="h-3.5 w-3.5" />
                  PENARIKAN PRIBADI PEMILIK (AKUN 302)
                </span>
                <h3 id="priveModalTitle" className="mt-0.5 font-display text-lg font-bold text-ink">
                  Catat Tarik Prive (Pribadi)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPriveModalOpen(false)}
                className="rounded border border-hairline-strong bg-white p-1.5 text-ink-secondary hover:text-ink"
                aria-label="Tutup modal prive"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Progres Target Prive Bulan Berjalan */}
              <div className="rounded border border-hairline bg-alabaster p-3 text-xs">
                <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-bold uppercase text-ink">
                    <Target className="h-3.5 w-3.5 text-emerald-forest" />
                    Progres Target Prive Bulan Ini
                  </span>
                  <strong className={exceedsMonthlyTarget ? 'text-terracotta' : 'text-emerald-forest'}>
                    {projectedTargetPct}% dari target
                  </strong>
                </div>

                <div className="mt-2 h-2.5 w-full overflow-hidden rounded bg-white ring-1 ring-hairline">
                  <div className="relative h-full w-full">
                    <div
                      className={`absolute inset-y-0 left-0 transition-all ${
                        exceedsMonthlyTarget ? 'bg-terracotta/50' : 'bg-emerald-forest/35'
                      }`}
                      style={{ width: `${projectedProgressBarWidth}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-emerald-forest transition-all"
                      style={{ width: `${currentProgressBarWidth}%` }}
                    />
                  </div>
                </div>

                <div className="mt-1.5 flex justify-between font-mono text-[10.5px] text-ink-secondary tabular-nums">
                  <span>
                    Sudah ditarik: <strong className="text-ink">{formatRp(currentMonthOwnerDraw)}</strong>
                  </span>
                  <span>
                    Target/bln: <strong className="text-ink">{formatRp(monthlyOwnerDrawTarget)}</strong>
                  </span>
                </div>
                {numericDrawAmount > 0 && (
                  <div className="mt-1 font-mono text-[10.5px] tabular-nums text-ink-secondary">
                    Proyeksi setelah penarikan ini:{' '}
                    <strong className={exceedsMonthlyTarget ? 'text-terracotta' : 'text-ink'}>
                      {formatRp(projectedMonthDraw)}
                    </strong>
                    {exceedsMonthlyTarget && ' (Melampaui target bulanan)'}
                  </div>
                )}
              </div>

              {/* Batas Saldo Kas & Batas Aman Pos 5 */}
              <div className="grid grid-cols-2 gap-3 rounded border border-hairline bg-alabaster p-3 font-mono text-xs tabular-nums">
                <div>
                  <span className="block text-[10px] uppercase text-ink-muted">Total Kas (101)</span>
                  <strong className="text-ink">{formatRp(totalCash)}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-ink-muted">
                    Kas Bebas Aman (Pos 5)
                  </span>
                  <strong className={safeToSpend > 0 ? 'text-emerald-forest' : 'text-terracotta'}>
                    {formatRp(safeToSpend)}
                  </strong>
                </div>
              </div>

              {/* Input Nominal */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label htmlFor="priveAmountInput" className="font-semibold text-ink">
                    Nominal Penarikan Prive (Rp)
                  </label>
                  {safeToSpend > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDrawAmountChange(String(safeToSpend))}
                      className="font-mono text-[10.5px] font-semibold text-emerald-forest hover:underline"
                    >
                      Isi Maks. Aman ({formatRp(safeToSpend)})
                    </button>
                  )}
                </div>
                <input
                  id="priveAmountInput"
                  type="number"
                  required
                  min={1}
                  step={1}
                  placeholder="cth. 2000000"
                  value={drawAmount}
                  onChange={(e) => handleDrawAmountChange(e.target.value)}
                  className="w-full rounded border border-hairline-strong px-3 py-2 font-mono text-sm font-semibold text-ink tabular-nums focus:border-emerald-forest focus:outline-none"
                />
              </div>

              {/* Peringatan jika melebihi Total Kas (101) */}
              {exceedsTotalCash && (
                <div className="flex items-start gap-2 rounded border border-red-300 bg-red-50 p-3 text-xs text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Nominal penarikan melebihi total saldo Kas (Akun 101) sebesar{' '}
                    <strong className="font-mono">{formatRp(totalCash)}</strong>. Transaksi tidak
                    dapat diproses.
                  </span>
                </div>
              )}

              {/* Banner Peringatan Keras Merah + Checkbox Konfirmasi Wajib bila melebihi Pos 5 (Kas Bebas Aman) */}
              {exceedsSafeLimit && (
                <div
                  role="alert"
                  className="space-y-3 rounded-md border-2 border-red-600 bg-red-50 p-3.5 text-xs text-red-800"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    <div className="leading-relaxed">
                      <p className="font-bold text-red-700">
                        Peringatan: Penarikan ini melebihi Kas Bebas Aman dan akan memakai dana
                        titipan deposit/cadangan operasional!
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-red-700/90 tabular-nums">
                        Batas Kas Bebas (Pos 5): {formatRp(safeToSpend)} • Kelebihan penarikan:{' '}
                        <strong>{formatRp(excessOverSafe)}</strong>
                      </p>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2 rounded border border-red-300 bg-white px-3 py-2 font-semibold text-red-900">
                    <input
                      type="checkbox"
                      checked={acknowledgedRiskOverride}
                      onChange={(e) => setAcknowledgedRiskOverride(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-red-600"
                    />
                    <span>Saya paham dan tetap ingin menarik dana ini</span>
                  </label>
                </div>
              )}

              {!exceedsTotalCash && !exceedsSafeLimit && numericDrawAmount > 0 && (
                <div className="flex items-center gap-2 rounded border border-emerald-border bg-emerald-soft px-3 py-2 text-xs font-medium text-emerald-forest">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Nominal berada dalam batas aman Pos 5 (Safe-to-Spend).</span>
                </div>
              )}

              {/* Catatan */}
              <div>
                <label htmlFor="priveNotesInput" className="mb-1 block text-xs font-semibold text-ink">
                  Catatan / Keperluan Penarikan
                </label>
                <input
                  id="priveNotesInput"
                  type="text"
                  placeholder="cth. Penarikan keuntungan pribadi bulan Desember"
                  value={drawNotes}
                  onChange={(e) => setDrawNotes(e.target.value)}
                  className="w-full rounded border border-hairline-strong px-3 py-2 text-xs text-ink focus:border-emerald-forest focus:outline-none"
                />
              </div>

              {/* Live Journal Preview */}
              {numericDrawAmount > 0 && !exceedsTotalCash && (
                <div className="rounded border border-hairline bg-alabaster p-3 font-mono text-[11px] tabular-nums">
                  <div className="mb-1 font-semibold text-ink-muted">
                    PRATINJAU JURNAL OTOMATIS:
                  </div>
                  <div className="flex justify-between text-ink">
                    <span>Dr 302 Prive</span>
                    <strong>{formatRp(numericDrawAmount)}</strong>
                  </div>
                  <div className="flex justify-between pl-3 text-emerald-forest">
                    <span>Cr 101 Kas</span>
                    <span>{formatRp(numericDrawAmount)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-hairline bg-alabaster px-5 py-3.5">
              <button
                type="button"
                onClick={() => setIsPriveModalOpen(false)}
                className="rounded border border-hairline-strong bg-white px-4 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  numericDrawAmount <= 0 ||
                  exceedsTotalCash ||
                  (exceedsSafeLimit && !acknowledgedRiskOverride)
                }
                className="group inline-flex items-center gap-1.5 rounded-xl bg-[#00AB6B] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:bg-[#00945C] active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <CheckCircle2
                  strokeWidth={2.2}
                  className="h-4 w-4 transition-transform duration-200 group-hover:scale-110"
                />
                Konfirmasi Tarik Prive
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
