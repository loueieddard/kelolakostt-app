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

const MONOCHROME_POCKET_THEME = {
  deposit: { barClass: 'bg-[#0c0a08]', dotClass: 'bg-[#0c0a08]' },
  unearned: { barClass: 'bg-[#403f3e]', dotClass: 'bg-[#403f3e]' },
  maintenance_asset: { barClass: 'bg-[#6d6c6b]', dotClass: 'bg-[#6d6c6b]' },
  tax_reserve: { barClass: 'bg-[#a3a2a1]', dotClass: 'bg-[#a3a2a1]' },
  safe_to_spend: { barClass: 'bg-[#e4f222]', dotClass: 'bg-[#e4f222]' },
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

  useEffect(() => {
    if (!isPriveModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsPriveModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPriveModalOpen]);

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
    pockets,
  } = cashAllocation;

  const safePocket = pockets.find((p) => p.id === 'safe_to_spend') || pockets[pockets.length - 1];

  const numericDrawAmount = Math.max(0, Math.round(Number(drawAmount || 0)));
  const exceedsTotalCash = numericDrawAmount > totalCash;
  const exceedsSafeLimit = numericDrawAmount > safeToSpend && !exceedsTotalCash;
  const excessOverSafe = Math.max(0, numericDrawAmount - safeToSpend);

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
    <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#e5e7eb] pb-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-3.5 text-left">
          <IconBadge
            icon={Landmark}
            tone={isCashDeficit ? 'danger' : 'finance'}
            size="md"
          />
          <div>
            <p className="ramp-caption text-[#6d6c6b]">ALOKASI LIKUIDITAS</p>
            <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
              5 Kantong Alokasi Kas Akrual
            </h2>
            <p className="mt-1 text-[13px] text-[#6d6c6b]">
              Total Kas (Akun 101):{' '}
              <span className="text-[#0c0a08] tabular-nums">{formatRp(totalCash)}</span> · Prive
              bulan ini:{' '}
              <span className="text-[#0c0a08] tabular-nums">{formatRp(currentMonthOwnerDraw)}</span>{' '}
              / {formatRp(monthlyOwnerDrawTarget)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsRulesOpen((v) => !v)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] px-3.5 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
          >
            <Settings2 strokeWidth={1.75} className="h-4 w-4 text-[#6d6c6b]" aria-hidden="true" />
            <span>Atur Persentase</span>
          </button>

          <button
            type="button"
            onClick={openPriveModal}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#f4f2f0]"
          >
            <ArrowDownRight strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
            <span>Catat Tarik Prive</span>
          </button>
        </div>
      </div>

      {/* Collapsible Rules Form */}
      {isRulesOpen && (
        <form
          onSubmit={handleSaveRules}
          className="mt-5 rounded-[12px] bg-[#f4f2f0] p-5 text-[13px]"
        >
          <p className="ramp-caption text-[#6d6c6b]">
            PENGATURAN CADANGAN OTOMATIS &amp; TARGET PRIVE BULANAN
          </p>

          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="maintPctInput" className="mb-1.5 block text-[12px] text-[#6d6c6b]">
                Cadangan Perawatan (%)
              </label>
              <input
                id="maintPctInput"
                type="number"
                min={0}
                max={50}
                step="0.5"
                required
                value={rulesForm.maintenanceReservePct}
                onChange={(e) =>
                  setRulesForm((f) => ({ ...f, maintenanceReservePct: e.target.value }))
                }
                className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="taxPctInput" className="mb-1.5 block text-[12px] text-[#6d6c6b]">
                Cadangan Pajak UMKM (%)
              </label>
              <input
                id="taxPctInput"
                type="number"
                min={0}
                max={30}
                step="0.1"
                required
                value={rulesForm.taxReservePct}
                onChange={(e) => setRulesForm((f) => ({ ...f, taxReservePct: e.target.value }))}
                className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="priveTargetInput" className="mb-1.5 block text-[12px] text-[#6d6c6b]">
                Target Prive Bulanan (Rp)
              </label>
              <input
                id="priveTargetInput"
                type="number"
                min={0}
                step={1}
                required
                value={rulesForm.monthlyOwnerDrawTarget}
                onChange={(e) =>
                  setRulesForm((f) => ({ ...f, monthlyOwnerDrawTarget: e.target.value }))
                }
                className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
              />
            </div>

            <div className="flex items-end justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRulesOpen(false)}
                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-3.5 text-[13px] text-[#0c0a08] hover:bg-[#ffffff]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
              >
                Simpan
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Deficit Liquidity Warning Banner */}
      {isCashDeficit && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-[12px] border border-[#0c0a08] bg-[#1a1919] p-4 text-[13px] text-[#ffffff]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#e4f222]"
            aria-hidden="true"
          />
          <div>
            <p className="text-[14px] text-[#e4f222]">
              Peringatan Defisit Likuiditas: Kekurangan {formatRp(deficitAmount)}
            </p>
            <p className="mt-1 leading-relaxed text-[#ffffff]/85">
              Saldo Kas ({formatRp(totalCash)}) lebih kecil dibanding kewajiban &amp; 4 pos cadangan
              wajib ({formatRp(totalReserved)}). Tunda penarikan pribadi hingga kas mencukupi.
            </p>
          </div>
        </div>
      )}

      {/* Monochrome Stacked Progress Bar */}
      <div className="mt-6">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px] tabular-nums">
          <span className="text-[#6d6c6b]">
            Akumulasi Prive (302):{' '}
            <span className="text-[#0c0a08]">{formatRp(ownerDrawsTotal)}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-[6px] bg-[#f4f2f0] px-2.5 py-1 text-[12px] text-[#0c0a08]">
            <span
              className={`h-2 w-2 rounded-[2px] ${
                isCashDeficit ? 'bg-[#0c0a08]' : 'border border-[#0c0a08]/30 bg-[#e4f222]'
              }`}
              aria-hidden="true"
            />
            {isCashDeficit
              ? `Kas Bebas Aman: Rp 0 (Defisit ${formatRp(deficitAmount)})`
              : `Kas Bebas Aman: ${formatRp(safeToSpend)} (${safePocket?.percentOfCash ?? 0}%)`}
          </span>
        </div>

        <div
          className="flex h-3 w-full overflow-hidden rounded-[6px] border border-[#e5e7eb] bg-[#f4f2f0]"
          aria-label="Proporsi 5 Kantong Kas Akrual"
        >
          {pockets.map((pocket) => {
            if (pocket.barPercent <= 0) return null;
            const visual = MONOCHROME_POCKET_THEME[pocket.id];
            return (
              <div
                key={pocket.id}
                style={{ width: `${pocket.barPercent}%` }}
                title={`Pos ${pocket.number}: ${pocket.name} (${formatRp(pocket.amount)}, ${pocket.percentOfCash}%)`}
                className={`h-full border-r border-[#ffffff] transition-all duration-300 last:border-r-0 ${
                  visual?.barClass || 'bg-[#0c0a08]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* 5 Pocket Cards Grid: Clean Monochrome Wash Cards (12px radius) */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {pockets.map((pocket) => {
          const isSafePocket = pocket.id === 'safe_to_spend';
          const visual = MONOCHROME_POCKET_THEME[pocket.id];
          return (
            <article
              key={pocket.id}
              className={`flex flex-col justify-between rounded-[12px] border p-4 text-left ${
                isSafePocket
                  ? 'border-[#0c0a08] bg-[#ffffff]'
                  : 'border-[#e5e7eb] bg-[#f4f2f0]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="ramp-caption inline-flex items-center gap-1.5 text-[#6d6c6b]">
                    <span
                      className={`h-2.5 w-2.5 rounded-[2px] border border-[#0c0a08]/20 ${
                        visual?.dotClass || 'bg-[#0c0a08]'
                      }`}
                      aria-hidden="true"
                    />
                    POS {pocket.number}
                  </span>
                  <span className="text-[12px] text-[#6d6c6b] tabular-nums">
                    {pocket.percentOfCash}%
                  </span>
                </div>

                <h3 className="mt-2 text-[14px] leading-snug text-[#0c0a08]">{pocket.name}</h3>

                <p className="mt-2.5 text-[18px] leading-[1.2] text-[#0c0a08] tabular-nums">
                  {formatRp(pocket.amount)}
                </p>
              </div>

              <p className="mt-3 border-t border-[#e5e7eb] pt-2.5 text-[11px] leading-relaxed text-[#6d6c6b]">
                {pocket.accountCode}
              </p>
            </article>
          );
        })}
      </div>

      {/* Modal "Catat Tarik Prive (Pribadi)" */}
      {isPriveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0a08]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="priveModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsPriveModalOpen(false);
          }}
        >
          <form
            onSubmit={handleConfirmDraw}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-[16px] border border-[#e5e7eb] bg-[#ffffff]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e5e7eb] bg-[#f4f2f0] px-6 py-4">
              <div className="flex items-center gap-3">
                <IconBadge icon={Wallet} tone="finance" size="md" />
                <div>
                  <p className="ramp-caption text-[#6d6c6b]">AKUN 302 PRIVE</p>
                  <h3 id="priveModalTitle" className="text-[20px] leading-[1.3] text-[#0c0a08]">
                    Catat Tarik Prive
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPriveModalOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-[#e5e7eb] bg-[#ffffff] text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]"
                aria-label="Tutup modal prive"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {/* Progres Target Prive Bulan Berjalan */}
              <div className="rounded-[12px] bg-[#f4f2f0] p-4 text-[13px]">
                <div className="flex items-center justify-between gap-2 tabular-nums">
                  <span className="inline-flex items-center gap-1.5 text-[#0c0a08]">
                    <Target className="h-3.5 w-3.5 text-[#0c0a08]" aria-hidden="true" />
                    Target Prive Bulan Ini
                  </span>
                  <span className="text-[#0c0a08]">{projectedTargetPct}%</span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-[6px] bg-[#d3d3d3]">
                  <div className="relative h-full w-full">
                    <div
                      className={`absolute inset-y-0 left-0 transition-all ${
                        exceedsMonthlyTarget ? 'bg-[#6d6c6b]' : 'bg-[#6d6c6b]/50'
                      }`}
                      style={{ width: `${projectedProgressBarWidth}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-[#0c0a08] transition-all"
                      style={{ width: `${currentProgressBarWidth}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2 flex justify-between text-[12px] text-[#6d6c6b] tabular-nums">
                  <span>Sudah ditarik: {formatRp(currentMonthOwnerDraw)}</span>
                  <span>Target: {formatRp(monthlyOwnerDrawTarget)}</span>
                </div>
              </div>

              {/* Ringkasan Batas Kas */}
              <div className="grid grid-cols-2 gap-3 rounded-[12px] bg-[#f4f2f0] p-4 text-[13px] tabular-nums">
                <div>
                  <span className="ramp-caption block text-[#6d6c6b]">TOTAL KAS (101)</span>
                  <span className="block text-[16px] text-[#0c0a08]">{formatRp(totalCash)}</span>
                </div>
                <div>
                  <span className="ramp-caption block text-[#6d6c6b]">KAS BEBAS (POS 5)</span>
                  <span className="block text-[16px] text-[#0c0a08]">{formatRp(safeToSpend)}</span>
                </div>
              </div>

              {/* Input Nominal */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <label htmlFor="priveAmountInput" className="ramp-caption text-[#6d6c6b]">
                    Nominal Penarikan (Rp)
                  </label>
                  {safeToSpend > 0 && (
                    <button
                      type="button"
                      onClick={() => handleDrawAmountChange(String(safeToSpend))}
                      className="text-[12px] text-[#0c0a08] underline decoration-[#d3d3d3] underline-offset-4 hover:decoration-[#0c0a08]"
                    >
                      Maks. Aman ({formatRp(safeToSpend)})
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
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              {exceedsTotalCash && (
                <div className="flex items-start gap-2 rounded-[12px] border border-[#0c0a08] bg-[#1a1919] p-3 text-[13px] text-[#ffffff]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e4f222]" aria-hidden="true" />
                  <span>
                    Nominal melebihi total saldo Kas ({formatRp(totalCash)}). Transaksi tidak dapat
                    diproses.
                  </span>
                </div>
              )}

              {exceedsSafeLimit && (
                <div
                  role="alert"
                  className="space-y-3 rounded-[12px] border border-[#0c0a08] bg-[#1a1919] p-4 text-[13px] text-[#ffffff]"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e4f222]" aria-hidden="true" />
                    <div className="leading-relaxed">
                      <p className="text-[#e4f222]">
                        Penarikan melebihi Kas Bebas Aman sebesar {formatRp(excessOverSafe)}.
                      </p>
                      <p className="mt-1 text-[#ffffff]/80">
                        Dana titipan deposit atau cadangan operasional akan terpakai.
                      </p>
                    </div>
                  </div>

                  <label className="flex min-h-[44px] items-center gap-2.5 rounded-[6px] border border-[#ffffff]/20 bg-[#ffffff]/10 px-3 py-2 text-[#ffffff]">
                    <input
                      type="checkbox"
                      checked={acknowledgedRiskOverride}
                      onChange={(e) => setAcknowledgedRiskOverride(e.target.checked)}
                      className="h-4 w-4 shrink-0 accent-[#e4f222]"
                    />
                    <span>Saya paham dan tetap ingin menarik dana ini</span>
                  </label>
                </div>
              )}

              {!exceedsTotalCash && !exceedsSafeLimit && numericDrawAmount > 0 && (
                <div className="flex items-center gap-2 rounded-[12px] bg-[#f4f2f0] px-3 py-2.5 text-[13px] text-[#0c0a08]">
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Nominal berada dalam batas aman Pos 5.</span>
                </div>
              )}

              <div>
                <label htmlFor="priveNotesInput" className="ramp-caption mb-1 block text-[#6d6c6b]">
                  Catatan Penarikan
                </label>
                <input
                  id="priveNotesInput"
                  type="text"
                  placeholder="cth. Penarikan keuntungan pribadi bulan ini"
                  value={drawNotes}
                  onChange={(e) => setDrawNotes(e.target.value)}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#d3d3d3] bg-[#ffffff] px-3.5 py-2 text-[14px] text-[#0c0a08] focus:border-[#0c0a08] focus:outline-none"
                />
              </div>

              {numericDrawAmount > 0 && !exceedsTotalCash && (
                <div className="rounded-[12px] bg-[#f4f2f0] p-3.5 text-[13px] tabular-nums">
                  <div className="ramp-caption mb-1 text-[#6d6c6b]">PRATINJAU JURNAL</div>
                  <div className="flex justify-between text-[#0c0a08]">
                    <span>Dr 302 Prive</span>
                    <span>{formatRp(numericDrawAmount)}</span>
                  </div>
                  <div className="flex justify-between pl-3 text-[#6d6c6b]">
                    <span>Cr 101 Kas</span>
                    <span>{formatRp(numericDrawAmount)}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-[#e5e7eb] bg-[#f4f2f0] px-6 py-4">
              <button
                type="button"
                onClick={() => setIsPriveModalOpen(false)}
                className="inline-flex min-h-[44px] items-center rounded-[6px] border border-[#0c0a08] bg-transparent px-4 text-[13px] text-[#0c0a08] hover:bg-[#ffffff]"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] disabled:opacity-45"
              >
                <CheckCircle2 strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>Konfirmasi Tarik Prive</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
