import React, { useEffect, useMemo, useState } from 'react';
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
  Lock,
  Zap,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from '../components/IconBadge';
import { formatRp } from '../utils/formatters';

export default function SimulatorPage() {
  const { dashboard, runWhatIfSimulation } = useKost();

  // Parameter state untuk 3 skenario PRD — dieksekusi langsung secara instan (0ms) di memori browser
  const [params, setParams] = useState(() => ({
    tariffElasticity: {
      tariffChangePercent: 10,
      simulatedOccupiedRooms: dashboard?.kpis?.occupiedRooms ?? 8,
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
  }));

  // Kalkulasi real-time tanpa delay & tanpa mengubah data asli
  const simResult = useMemo(
    () => runWhatIfSimulation(params),
    [params, runWhatIfSimulation]
  );

  const updateSection = (section, key, value) => {
    setParams((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [key]: value,
      },
    }));
  };

  const tOut = simResult.scenarios.tariffElasticity.outputs;
  const tCurve = simResult.scenarios.tariffElasticity.breakEvenCurve;
  const uOut = simResult.scenarios.roomUpgrade.outputs;
  const cOut = simResult.scenarios.cashStressTest.outputs;
  const cProj = simResult.scenarios.cashStressTest.projections;
  const totalRooms = simResult.baseline.totalRooms;
  const sliderMaxRooms = Math.max(1, totalRooms);

  useEffect(() => {
    setParams((prev) => {
      if (prev.tariffElasticity.simulatedOccupiedRooms <= totalRooms) return prev;
      return {
        ...prev,
        tariffElasticity: {
          ...prev.tariffElasticity,
          simulatedOccupiedRooms: totalRooms,
        },
      };
    });
  }, [totalRooms]);

  return (
    <div className="space-y-6">
      {/* Header Banner Read-Only Sandbox */}
      <section className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C8EFE0] bg-[#E8F8F2] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex items-start gap-3.5">
          <IconBadge icon={SlidersHorizontal} tone="analytics" size="lg" />
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#008754]">
              <Lock strokeWidth={2.2} className="h-3.5 w-3.5" />
              LAB SIMULATOR WHAT-IF (READ-ONLY IN-MEMORY ENGINE)
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-slate-800">
              Simulasi Tarif, Capital Budgeting Renovasi, &amp; Stress-Test Arus Kas
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Menggunakan saldo aktual dari Local Storage sebagai baseline dan menghitung proyeksi secara real-time tanpa mengubah data Laporan Keuangan.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8EFE0] bg-white px-3.5 py-2 font-mono text-xs font-bold text-[#008754] shadow-sm">
          <Zap strokeWidth={2.2} className="h-3.5 w-3.5 text-amber-500" />
          Real-Time Instant Engine (0ms)
        </span>
      </section>

      {/* ====================================================================
          SKENARIO 1: Elastisitas Tarif & Break-Even Occupancy + LineChart
         ==================================================================== */}
      <section className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-3">
            <IconBadge icon={TrendingUp} tone="analytics" size="md" />
            <h3 className="font-display text-lg font-bold text-ink">
              1. Simulator Elastisitas Tarif &amp; Break-Even Occupancy
            </h3>
          </div>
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
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 rounded border border-hairline bg-alabaster p-5 lg:col-span-5">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label className="font-semibold text-ink">Penyesuaian Tarif Sewa</label>
                <span className="font-mono font-bold text-emerald-forest tabular-nums">
                  {params.tariffElasticity.tariffChangePercent > 0 ? '+' : ''}
                  {params.tariffElasticity.tariffChangePercent}% ({formatRp(tOut.simulatedAverageRate)})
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
                max={sliderMaxRooms}
                step={1}
                value={Math.min(params.tariffElasticity.simulatedOccupiedRooms, sliderMaxRooms)}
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

            <p className="rounded border border-hairline bg-white p-3 text-xs leading-relaxed text-ink-secondary">
              {tOut.advisoryNote}
            </p>
          </div>

          {/* Outputs & Recharts LineChart */}
          <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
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
                  {tOut.breakEvenRoomsMin != null ? `${tOut.breakEvenRoomsMin} Kamar` : '—'}
                </p>
                <span className="font-mono text-[10px] text-ink-muted">
                  Exact {tOut.breakEvenRoomsExact ?? '—'} • {tOut.breakEvenOccupancyPercent ?? 0}%
                </span>
              </div>
            </div>

            <div className="h-60 w-full rounded border border-hairline bg-white p-3">
              <div className="mb-1 flex items-center justify-between font-mono text-[10.5px] text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3 w-3" />
                  KURVA TITIK IMPAS (PENDAPATAN VS BEBAN OPERASIONAL)
                </span>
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
                  {tOut.breakEvenRoomsMin != null && (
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
        <div className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] lg:col-span-5">
          <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3">
            <IconBadge icon={Hammer} tone="sage" size="md" />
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
                  {uOut.paybackPeriodMonths != null
                    ? `${uOut.paybackPeriodMonths} Bulan`
                    : 'Tidak Balik Modal'}
                </p>
              </div>
              <div className="rounded border border-hairline-strong bg-white p-3">
                <span className="text-[10.5px] text-ink-muted">ROI Tahunan</span>
                <p
                  className={`mt-0.5 text-base font-bold ${
                    uOut.annualRoiPercent > 0 ? 'text-emerald-forest' : 'text-terracotta'
                  }`}
                >
                  {uOut.annualRoiPercent}%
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
        </div>

        {/* SKENARIO 3: Stress-Test Arus Kas 6 Bulan + AreaChart */}
        <div className="group rounded-2xl border border-slate-200/75 bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
            <div className="flex items-center gap-3">
              <IconBadge
                icon={ShieldAlert}
                tone={cOut.hasCashShortfall ? 'danger' : 'finance'}
                size="md"
                ping={cOut.hasCashShortfall}
              />
              <h3 className="font-display text-base font-bold text-ink">
                3. Stress-Test Arus Kas 6 Bulan &amp; Cash Runway
              </h3>
            </div>
            <span
              className={`rounded border px-2.5 py-1 font-mono text-[11px] font-bold ${
                cOut.hasCashShortfall
                  ? 'border-terracotta-border bg-terracotta-soft text-terracotta'
                  : 'border-emerald-border bg-emerald-soft text-emerald-forest'
              }`}
            >
              RUNWAY: {cOut.cashRunwayLabel}
            </span>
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

          <p className="mt-3 rounded border border-hairline bg-alabaster p-3 text-xs text-ink-secondary">
            {cOut.advisoryNote}
          </p>
        </div>
      </section>
    </div>
  );
}
