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
  Plus,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from '../components/IconBadge';
import { formatRp } from '../utils/formatters';

export default function SimulatorPage({ onNavigate }) {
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
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
        <div className="flex items-start gap-3.5 text-left">
          <IconBadge icon={SlidersHorizontal} tone="analytics" size="md" />
          <div>
            <div className="ramp-caption flex items-center gap-1.5 text-[#6d6c6b]">
              <Lock strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
              <span>SIMULASI READ-ONLY</span>
            </div>
            <h1 className="mt-0.5 text-[24px] leading-[1.17] text-[#0c0a08]">
              Lab Simulator What-If
            </h1>
            <p className="mt-1 text-[14px] text-[#6d6c6b]">
              Menggunakan saldo aktual sebagai baseline tanpa mengubah data Laporan Keuangan.
            </p>
          </div>
        </div>
      </section>

      {totalRooms === 0 && (
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4 text-left">
              <IconBadge icon={SlidersHorizontal} tone="analytics" size="md" />
              <div>
                <p className="ramp-caption text-[#6d6c6b]">DATA KAMAR KOSONG</p>
                <h2 className="mt-0.5 text-[20px] leading-[1.3] text-[#0c0a08]">
                  Belum ada kamar untuk disimulasikan
                </h2>
                <p className="mt-1.5 max-w-lg text-[14px] leading-[1.5] text-[#6d6c6b]">
                  Tambahkan kamar terlebih dahulu agar simulator dapat menghitung rata-rata tarif,
                  titik impas (BEP), dan proyeksi arus kas dari data kos Anda.
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('operations', { openAddRoom: true })}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[6px] bg-[#e4f222] px-5 text-[14px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c]"
              >
                <Plus strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>+ Tambah Kamar Pertama Anda</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* ====================================================================
          SKENARIO 1: Elastisitas Tarif & Break-Even Occupancy + LineChart
         ==================================================================== */}
      <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-4">
          <div className="flex items-center gap-3">
            <IconBadge icon={TrendingUp} tone="analytics" size="md" />
            <h3 className="text-[20px] leading-[1.3] text-[#0c0a08]">
              1. Simulator Elastisitas Tarif &amp; Break-Even Occupancy
            </h3>
          </div>
          <span
            className={`rounded-[6px] px-2.5 py-1 text-[10px] uppercase tracking-[0.018em] ${
              tOut.status === 'UNTUNG'
                ? 'bg-[#e4f222] text-[#0c0a08]'
                : 'bg-[#1a1919] text-[#ffffff]'
            }`}
          >
            STATUS: {tOut.status}
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-5 rounded-[12px] bg-[#f4f2f0] p-5 lg:col-span-5">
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
                  {tOut.breakEvenRoomsMin != null ? `${tOut.breakEvenRoomsMin} Kamar` : '-'}
                </p>
                <span className="font-mono text-[10px] text-ink-muted">
                  Exact {tOut.breakEvenRoomsExact ?? '-'} · {tOut.breakEvenOccupancyPercent ?? 0}%
                </span>
              </div>
            </div>

            <div className="h-60 w-full rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-3">
              <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.018em] text-[#6d6c6b]">
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  KURVA TITIK IMPAS (PENDAPATAN VS BEBAN OPERASIONAL)
                </span>
                <span>Sumbu X: Kamar Terisi</span>
              </div>
              <ResponsiveContainer width="100%" height="90%">
                <LineChart data={tCurve} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="occupiedRooms"
                    tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                  />
                  <YAxis
                    tickFormatter={(v) => `${Math.round(v / 1000000)}Jt`}
                    tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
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
                    stroke="#0c0a08"
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#e4f222', stroke: '#0c0a08' }}
                    name="revenue"
                  />
                  <Line
                    type="monotone"
                    dataKey="operatingCost"
                    stroke="#6d6c6b"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={false}
                    name="operatingCost"
                  />
                  {tOut.breakEvenRoomsMin != null && (
                    <ReferenceLine
                      x={tOut.breakEvenRoomsMin}
                      stroke="#0c0a08"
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
        <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 lg:col-span-5">
          <div className="flex items-center gap-3 border-b border-[#e5e7eb] pb-4">
            <IconBadge icon={Hammer} tone="sage" size="md" />
            <h3 className="text-[18px] leading-[1.25] text-[#0c0a08]">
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
        <div className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] pb-4">
            <div className="flex items-center gap-3">
              <IconBadge
                icon={ShieldAlert}
                tone={cOut.hasCashShortfall ? 'danger' : 'finance'}
                size="md"
                ping={cOut.hasCashShortfall}
              />
              <h3 className="text-[18px] leading-[1.25] text-[#0c0a08]">
                3. Stress-Test Arus Kas 6 Bulan &amp; Cash Runway
              </h3>
            </div>
            <span
              className={`rounded-[6px] px-2.5 py-1 text-[10px] uppercase tracking-[0.018em] ${
                cOut.hasCashShortfall
                  ? 'bg-[#1a1919] text-[#ffffff]'
                  : 'bg-[#e4f222] text-[#0c0a08]'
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

          <div className="mt-4 h-52 w-full rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cProj} margin={{ top: 8, right: 14, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000000)}Jt`}
                  tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                />
                <Tooltip formatter={(val) => [formatRp(val), 'Proyeksi Saldo Kas']} />
                <ReferenceLine y={0} stroke="#0c0a08" strokeDasharray="4 4" />
                <Area
                  type="monotone"
                  dataKey="endingCash"
                  stroke="#0c0a08"
                  fill="#f4f2f0"
                  strokeWidth={2}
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
