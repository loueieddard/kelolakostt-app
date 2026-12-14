import React, { useEffect, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  SlidersHorizontal,
  TrendingUp,
  Hammer,
  ShieldAlert,
  Loader2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import { formatRp } from '../utils/formatters';

export default function SimulatorPage() {
  const { dashboard, runWhatIfSimulation } = useKost();

  // Parameter state untuk 3 skenario PRD
  const [params, setParams] = useState({
    tariffElasticity: {
      tariffChangePercent: 10,
      simulatedOccupiedRooms: 8,
      utilityIncreasePercent: 5,
    },
    roomUpgrade: {
      upgradeRoomCount: 2,
      renovationCostPerRoom: 4500000,
      rateIncreasePerRoom: 300000,
      extraMonthlyUtilityPerRoom: 75000,
    },
    cashStressTest: {
      crisisOccupancyRate: 50,
      unexpectedCapex: 5000000,
      capexMonth: 2,
      months: 6,
    },
  });

  const [simResult, setSimResult] = useState(null);
  const [isSimLoading, setIsSimLoading] = useState(true);
  const [simError, setSimError] = useState(null);
  const abortRef = useRef(null);

  // Sync default occupied rooms once dashboard loads initially
  const hasSyncedBaseline = useRef(false);
  useEffect(() => {
    if (!hasSyncedBaseline.current && dashboard?.kpis?.occupiedRooms !== undefined) {
      hasSyncedBaseline.current = true;
      setParams((prev) => ({
        ...prev,
        tariffElasticity: {
          ...prev.tariffElasticity,
          simulatedOccupiedRooms: dashboard.kpis.occupiedRooms,
        },
      }));
    }
  }, [dashboard]);

  // Debounce 300ms setiap kali parameter slider diubah -> POST /api/simulator/what-if
  useEffect(() => {
    setIsSimLoading(true);
    setSimError(null);

    const timer = setTimeout(async () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const res = await runWhatIfSimulation(params, controller.signal);
      if (res.aborted) return;

      if (res.ok) {
        setSimResult(res.data);
        setSimError(null);
      } else {
        setSimError(res.error || 'Gagal menjalankan simulasi What-If.');
      }
      setIsSimLoading(false);
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [params, runWhatIfSimulation]);

  // Cleanup abort controller on unmount
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const updateSection = (section, key, value) => {
    setParams((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
  };

  const tOut = simResult?.scenarios?.tariffElasticity?.outputs;
  const tCurve = simResult?.scenarios?.tariffElasticity?.breakEvenCurve || [];
  const uOut = simResult?.scenarios?.roomUpgrade?.outputs;
  const cOut = simResult?.scenarios?.cashStressTest?.outputs;
  const cProj = simResult?.scenarios?.cashStressTest?.projections || [];
  const totalRooms = simResult?.baseline?.totalRooms || 10;

  return (
    <div className="space-y-6">
      {/* Header Banner Read-Only Sandbox */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-hairline bg-white p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-forest">
            <Lock className="h-3.5 w-3.5" />
            LAB SIMULATOR WHAT-IF (READ-ONLY SANDBOX • DEBOUNCE 300ms)
          </div>
          <h2 className="mt-1 font-display text-xl font-bold text-ink">
            Simulasi Tarif, Capital Budgeting Renovasi, &amp; Stress-Test Arus Kas
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Menggunakan saldo aktual dari database sebagai baseline tanpa mengubah data transaksi asli di Laporan Keuangan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSimLoading ? (
            <span className="inline-flex items-center gap-1.5 rounded border border-emerald-border bg-emerald-soft px-3 py-1.5 font-mono text-xs font-semibold text-emerald-forest">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Menghitung API...
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded border border-hairline bg-alabaster px-3 py-1.5 font-mono text-xs text-ink-secondary">
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-forest" />
              Tersinkronisasi dengan Backend
            </span>
          )}
        </div>
      </section>

      {simError && (
        <div className="flex items-start gap-2.5 rounded-md border border-terracotta-border bg-terracotta-soft p-4 text-xs text-terracotta">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong className="font-semibold">Gagal Memanggil Simulator API:</strong> {simError}
          </div>
        </div>
      )}

      {/* ====================================================================
          SKENARIO 1: Elastisitas Tarif & Break-Even Occupancy + LineChart
         ==================================================================== */}
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-forest" />
            <h3 className="font-display text-lg font-bold text-ink">
              1. Simulator Elastisitas Tarif &amp; Break-Even Occupancy
            </h3>
          </div>
          {tOut && (
            <span
              className={`rounded px-2.5 py-1 font-mono text-xs font-bold ${
                tOut.status === 'UNTUNG'
                  ? 'bg-emerald-forest text-white'
                  : tOut.status === 'RUGI'
                  ? 'bg-terracotta text-white'
                  : 'bg-ink text-white'
              }`}
            >
              STATUS: {tOut.status}
            </span>
          )}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 rounded border border-hairline bg-alabaster p-5 lg:col-span-5">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label className="font-semibold text-ink">Penyesuaian Tarif Sewa</label>
                <span className="font-mono font-bold text-emerald-forest tabular-nums">
                  {params.tariffElasticity.tariffChangePercent > 0 ? '+' : ''}
                  {params.tariffElasticity.tariffChangePercent}%{' '}
                  {tOut ? `(${formatRp(tOut.simulatedAverageRate)})` : ''}
                </span>
              </div>
              <input
                type="range"
                min={-20}
                max={40}
                step={1}
                value={params.tariffElasticity.tariffChangePercent}
                onChange={(e) =>
                  updateSection('tariffElasticity', 'tariffChangePercent', Number(e.target.value))
                }
                className="kost-slider w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
                <span>-20%</span>
                <span>0%</span>
                <span>+40%</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label className="font-semibold text-ink">Jumlah Kamar Terisi</label>
                <span className="font-mono font-bold text-emerald-forest tabular-nums">
                  {params.tariffElasticity.simulatedOccupiedRooms} / {totalRooms} Kamar
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={totalRooms}
                step={1}
                value={params.tariffElasticity.simulatedOccupiedRooms}
                onChange={(e) =>
                  updateSection(
                    'tariffElasticity',
                    'simulatedOccupiedRooms',
                    Number(e.target.value)
                  )
                }
                className="kost-slider w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
                <span>0 kamar</span>
                <span>{Math.round(totalRooms / 2)} kamar</span>
                <span>{totalRooms} kamar</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label className="font-semibold text-ink">Kenaikan Biaya Utilitas</label>
                <span className="font-mono font-bold text-terracotta tabular-nums">
                  +{params.tariffElasticity.utilityIncreasePercent}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={params.tariffElasticity.utilityIncreasePercent}
                onChange={(e) =>
                  updateSection(
                    'tariffElasticity',
                    'utilityIncreasePercent',
                    Number(e.target.value)
                  )
                }
                className="kost-slider w-full"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
                <span>0%</span>
                <span>+25%</span>
                <span>+50%</span>
              </div>
            </div>

            {tOut && (
              <p className="rounded border border-hairline bg-white p-3 text-xs leading-relaxed text-ink-secondary">
                {tOut.advisoryNote}
              </p>
            )}
          </div>

          {/* Outputs & Recharts LineChart */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
            {tOut && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded border border-hairline bg-alabaster p-3.5">
                  <span className="text-[11px] text-ink-muted">Estimasi Pendapatan</span>
                  <p className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                    {formatRp(tOut.simulatedMonthlyRevenue)}
                  </p>
                </div>
                <div className="rounded border border-hairline-strong bg-white p-3.5">
                  <span className="text-[11px] text-ink-muted">Laba Operasional Bersih</span>
                  <p
                    className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                      tOut.simulatedOperatingProfit >= 0
                        ? 'text-emerald-forest'
                        : 'text-terracotta'
                    }`}
                  >
                    {formatRp(tOut.simulatedOperatingProfit, true)}
                  </p>
                </div>
                <div className="rounded border border-hairline bg-alabaster p-3.5">
                  <span className="text-[11px] text-ink-muted">Break-Even Occupancy</span>
                  <p className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                    {tOut.breakEvenRoomsMin !== null ? `${tOut.breakEvenRoomsMin} Kamar` : '—'}
                  </p>
                  <span className="font-mono text-[10px] text-ink-muted">
                    Exact {tOut.breakEvenRoomsExact ?? '—'} • {tOut.breakEvenOccupancyPercent ?? 0}%
                  </span>
                </div>
              </div>
            )}

            <div className="h-60 w-full rounded border border-hairline bg-white p-3">
              <div className="mb-1 flex items-center justify-between font-mono text-[10.5px] text-ink-muted">
                <span>KURVA TITIK IMPAS (PENDAPATAN VS BEBAN OPERASIONAL)</span>
                <span>Sumbu X: Kamar Terisi</span>
              </div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={tCurve} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E0D8" />
                  <XAxis
                    dataKey="occupiedRooms"
                    tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  />
                  <YAxis
                    tickFormatter={(v) => `${Math.round(v / 1000000)}Jt`}
                    tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      formatRp(val),
                      name === 'revenue' ? 'Pendapatan' : 'Biaya Operasional',
                    ]}
                    labelFormatter={(l) => `${l} Kamar Terisi`}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#0F5132"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    name="revenue"
                  />
                  <Line
                    type="monotone"
                    dataKey="operatingCost"
                    stroke="#C2410C"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                    name="operatingCost"
                  />
                  {tOut && tOut.breakEvenRoomsMin != null && (
                    <ReferenceLine
                      x={tOut.breakEvenRoomsMin}
                      stroke="#141514"
                      strokeDasharray="3 3"
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SKENARIO 2 & 3 SIDE-BY-SIDE (Capital Budgeting + Cash Stress-Test)
         ==================================================================== */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* SKENARIO 2: Capital Budgeting Upgrade Kamar */}
        <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-hairline pb-3">
            <Hammer className="h-4 w-4 text-emerald-forest" />
            <h3 className="font-display text-base font-bold text-ink">
              2. Capital Budgeting: Upgrade Kamar ke VIP/AC
            </h3>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <label className="block">
              <span className="mb-1 block font-medium text-ink-secondary">Jumlah Kamar Upgrade</span>
              <input
                type="number"
                min={0}
                max={totalRooms}
                value={params.roomUpgrade.upgradeRoomCount}
                onChange={(e) =>
                  updateSection('roomUpgrade', 'upgradeRoomCount', Number(e.target.value))
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-ink-secondary">Biaya Renovasi/Kamar</span>
              <input
                type="number"
                min={0}
                step={250000}
                value={params.roomUpgrade.renovationCostPerRoom}
                onChange={(e) =>
                  updateSection('roomUpgrade', 'renovationCostPerRoom', Number(e.target.value))
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-ink-secondary">Kenaikan Tarif/Bln</span>
              <input
                type="number"
                min={0}
                step={25000}
                value={params.roomUpgrade.rateIncreasePerRoom}
                onChange={(e) =>
                  updateSection('roomUpgrade', 'rateIncreasePerRoom', Number(e.target.value))
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono tabular-nums"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-medium text-ink-secondary">Tambahan Listrik/Bln</span>
              <input
                type="number"
                min={0}
                step={15000}
                value={params.roomUpgrade.extraMonthlyUtilityPerRoom}
                onChange={(e) =>
                  updateSection(
                    'roomUpgrade',
                    'extraMonthlyUtilityPerRoom',
                    Number(e.target.value)
                  )
                }
                className="w-full rounded border border-hairline-strong px-3 py-2 font-mono tabular-nums"
              />
            </label>
          </div>

          {uOut && (
            <div className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
                <div className="rounded border border-hairline bg-alabaster p-3">
                  <span className="text-[10.5px] text-ink-muted">Total Investasi</span>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    {formatRp(uOut.totalInvestment)}
                  </p>
                </div>
                <div className="rounded border border-hairline bg-alabaster p-3">
                  <span className="text-[10.5px] text-ink-muted">Tambahan Laba/Bln</span>
                  <p
                    className={`mt-0.5 text-sm font-bold ${
                      uOut.additionalMonthlyNetProfit > 0
                        ? 'text-emerald-forest'
                        : 'text-terracotta'
                    }`}
                  >
                    {formatRp(uOut.additionalMonthlyNetProfit, true)}
                  </p>
                </div>
                <div className="rounded border border-hairline-strong bg-white p-3">
                  <span className="text-[10.5px] text-ink-muted">Payback Period</span>
                  <p className="mt-0.5 text-base font-bold text-ink">
                    {uOut.paybackPeriodMonths !== null
                      ? `${uOut.paybackPeriodMonths} Bulan`
                      : 'Tidak Balik Modal'}
                  </p>
                </div>
                <div className="rounded border border-hairline-strong bg-white p-3">
                  <span className="text-[10.5px] text-ink-muted">ROI Tahunan</span>
                  <p
                    className={`mt-0.5 text-base font-bold ${
                      (uOut.annualRoiPercent || 0) > 0
                        ? 'text-emerald-forest'
                        : 'text-terracotta'
                    }`}
                  >
                    {uOut.annualRoiPercent !== null ? `${uOut.annualRoiPercent}%` : '—'}
                  </p>
                </div>
              </div>

              <div
                className={`rounded border p-3 text-xs leading-relaxed ${
                  uOut.feasibility === 'NOT_FEASIBLE'
                    ? 'border-terracotta-border bg-terracotta-soft text-terracotta'
                    : 'border-emerald-border bg-emerald-soft text-emerald-forest'
                }`}
              >
                {uOut.advisoryNote}
              </div>
            </div>
          )}
        </div>

        {/* SKENARIO 3: Stress-Test Arus Kas 6 Bulan + AreaChart */}
        <div className="rounded-md border border-hairline bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-terracotta" />
              <h3 className="font-display text-base font-bold text-ink">
                3. Stress-Test Arus Kas 6 Bulan &amp; Cash Runway
              </h3>
            </div>
            {cOut && (
              <span
                className={`rounded px-2.5 py-1 font-mono text-[11px] font-bold ${
                  cOut.hasCashShortfall
                    ? 'bg-terracotta-soft text-terracotta border border-terracotta-border'
                    : 'bg-emerald-soft text-emerald-forest border border-emerald-border'
                }`}
              >
                RUNWAY: {cOut.cashRunwayLabel}
              </span>
            )}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <label className="font-medium text-ink">Okupansi Krisis (Libur Semester)</label>
                <span className="font-mono font-bold text-terracotta tabular-nums">
                  {params.cashStressTest.crisisOccupancyRate}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={10}
                value={params.cashStressTest.crisisOccupancyRate}
                onChange={(e) =>
                  updateSection('cashStressTest', 'crisisOccupancyRate', Number(e.target.value))
                }
                className="kost-slider w-full"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <label className="font-medium text-ink">Pengeluaran Mendadak (Bln ke-2)</label>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {formatRp(params.cashStressTest.unexpectedCapex)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={25000000}
                step={1000000}
                value={params.cashStressTest.unexpectedCapex}
                onChange={(e) =>
                  updateSection('cashStressTest', 'unexpectedCapex', Number(e.target.value))
                }
                className="kost-slider w-full"
              />
            </div>
          </div>

          <div className="mt-4 h-52 w-full rounded border border-hairline bg-white p-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cProj} margin={{ top: 8, right: 14, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E0D8" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000000)}Jt`}
                  tick={{ fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip formatter={(val) => [formatRp(val), 'Proyeksi Saldo Kas']} />
                <ReferenceLine y={0} stroke="#C2410C" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="endingCash"
                  stroke="#0F5132"
                  fill="#ECF4F0"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {cOut && (
            <p className="mt-3 rounded border border-hairline bg-alabaster p-3 text-xs text-ink-secondary">
              {cOut.advisoryNote}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
