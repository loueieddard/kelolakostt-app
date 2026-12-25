import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  CheckCircle2,
  Hammer,
  Lock,
  Plus,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import { useKost } from '../context/KostContext';
import IconBadge from '../components/IconBadge';
import { formatNumber, formatRp } from '../utils/formatters';

const SIMULATOR_TABS = [
  { id: 'price', label: 'Naikkan Harga', icon: TrendingUp },
  { id: 'renovation', label: 'Balik Modal Renovasi', icon: Hammer },
  { id: 'emergency', label: 'Dana Darurat', icon: ShieldAlert },
];

const RENOVATION_PRESETS = [
  {
    id: 'ac',
    label: 'Pasang AC',
    costShort: 'Rp 4,5 jt',
    gainShort: '+300 rb/bln',
    renovationCostPerRoom: 4500000,
    rateIncreasePerRoom: 300000,
    extraMonthlyUtilityPerRoom: 75000,
  },
  {
    id: 'springbed',
    label: 'Ganti Springbed',
    costShort: 'Rp 1,8 jt',
    gainShort: '+100 rb/bln',
    renovationCostPerRoom: 1800000,
    rateIncreasePerRoom: 100000,
    extraMonthlyUtilityPerRoom: 0,
  },
  {
    id: 'water_heater',
    label: 'Water Heater',
    costShort: 'Rp 2,5 jt',
    gainShort: '+150 rb/bln',
    renovationCostPerRoom: 2500000,
    rateIncreasePerRoom: 150000,
    extraMonthlyUtilityPerRoom: 40000,
  },
  {
    id: 'makeover',
    label: 'Cat Ulang & Makeover',
    costShort: 'Rp 800 rb',
    gainShort: '+50 rb/bln',
    renovationCostPerRoom: 800000,
    rateIncreasePerRoom: 50000,
    extraMonthlyUtilityPerRoom: 0,
  },
  {
    id: 'furniture',
    label: 'Meja & Lemari Baru',
    costShort: 'Rp 2 jt',
    gainShort: '+100 rb/bln',
    renovationCostPerRoom: 2000000,
    rateIncreasePerRoom: 100000,
    extraMonthlyUtilityPerRoom: 0,
  },
  {
    id: 'ensuite',
    label: 'Kamar Mandi Dalam',
    costShort: 'Rp 8 jt',
    gainShort: '+400 rb/bln',
    renovationCostPerRoom: 8000000,
    rateIncreasePerRoom: 400000,
    extraMonthlyUtilityPerRoom: 25000,
  },
];

function formatDecimalId(value, maxDecimals = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

function formatCompactIdrAxis(value) {
  const num = Number(value || 0);
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs === 0) return '0';
  if (abs >= 1000000) {
    const jt = abs / 1000000;
    const formatted = Number.isInteger(jt) ? String(jt) : jt.toFixed(1).replace('.', ',');
    return `${sign}${formatted}Jt`;
  }
  if (abs >= 1000) {
    return `${sign}${Math.round(abs / 1000)}rb`;
  }
  return `${sign}${Math.round(abs)}`;
}

function formatPaybackHuman(months) {
  if (months === null || months === undefined) {
    return 'Tidak balik modal';
  }
  const numeric = Number(months);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 'Belum ada biaya renovasi';
  }
  if (numeric < 1) {
    return 'Kurang dari 1 bulan balik modal';
  }
  const roundedMonths = Math.round(numeric);
  const years = Math.floor(roundedMonths / 12);
  const remainingMonths = roundedMonths % 12;

  if (years > 0 && remainingMonths > 0) {
    return `${years} tahun ${remainingMonths} bulan balik modal`;
  }
  if (years > 0) {
    return `${years} tahun balik modal`;
  }
  return `${remainingMonths} bulan balik modal`;
}

function RupiahField({ id, label, value, onChange, helperText }) {
  const [isEmpty, setIsEmpty] = useState(false);

  useEffect(() => {
    if (value > 0 && isEmpty) {
      setIsEmpty(false);
    }
  }, [value, isEmpty]);

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
    if (digits === '') {
      setIsEmpty(true);
      onChange(0);
      return;
    }
    setIsEmpty(false);
    onChange(Number(digits));
  };

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[12px] text-[#0c0a08]">
        {label}
      </label>
      <div className="flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3 focus-within:border-[#0c0a08] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0c0a08]">
        <span className="shrink-0 text-[13px] text-[#6d6c6b]" aria-hidden="true">
          Rp
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={isEmpty ? '' : formatNumber(value)}
          onChange={handleChange}
          onBlur={() => setIsEmpty(false)}
          className="w-full bg-transparent text-right text-[14px] text-[#0c0a08] tabular-nums focus:outline-none"
        />
      </div>
      {helperText && <p className="mt-1 text-[11px] text-[#6d6c6b]">{helperText}</p>}
    </div>
  );
}

export default function SimulatorPage({ onNavigate }) {
  const { dashboard, runWhatIfSimulation } = useKost();

  const [activeSubTab, setActiveSubTab] = useState('price');
  const tabRefs = useRef({});

  const [params, setParams] = useState(() => ({
    tariffElasticity: {
      tariffChangeAmount: 100000,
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

  const applyRenovationPreset = (preset) => {
    setParams((prev) => ({
      ...prev,
      roomUpgrade: {
        ...prev.roomUpgrade,
        upgradeRoomCount: Math.max(1, prev.roomUpgrade.upgradeRoomCount || 1),
        renovationCostPerRoom: preset.renovationCostPerRoom,
        rateIncreasePerRoom: preset.rateIncreasePerRoom,
        extraMonthlyUtilityPerRoom: preset.extraMonthlyUtilityPerRoom,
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

  const handleTabKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const idx = SIMULATOR_TABS.findIndex((t) => t.id === activeSubTab);
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % SIMULATOR_TABS.length
        : (idx - 1 + SIMULATOR_TABS.length) % SIMULATOR_TABS.length;
    const nextId = SIMULATOR_TABS[nextIdx].id;
    setActiveSubTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleResetPriceSliders = () => {
    setParams((prev) => ({
      ...prev,
      tariffElasticity: {
        tariffChangeAmount: 0,
        simulatedOccupiedRooms: simResult.baseline.currentOccupiedRooms,
        utilityIncreasePercent: 0,
      },
    }));
  };

  const isPriceAtDefault =
    params.tariffElasticity.tariffChangeAmount === 0 &&
    params.tariffElasticity.simulatedOccupiedRooms === simResult.baseline.currentOccupiedRooms &&
    params.tariffElasticity.utilityIncreasePercent === 0;

  const tariffDeltaAmount = params.tariffElasticity.tariffChangeAmount;
  const isZeroOccupied = totalRooms === 0 || params.tariffElasticity.simulatedOccupiedRooms === 0;
  const hasOperatingCostData = tOut.simulatedTotalOperatingCost > 0;

  const priceStatusBadge = useMemo(() => {
    if (isZeroOccupied || tOut.status === 'PERLU_PENGHUNI') {
      return {
        label: 'BELUM ADA PEMASUKAN · PERLU PENGHUNI',
        className: 'bg-[#1a1919] text-[#ffffff]',
      };
    }
    if (tOut.status === 'UNTUNG') {
      return {
        label: 'UNTUNG',
        className: 'bg-[#e4f222] text-[#0c0a08]',
      };
    }
    if (tOut.status === 'RUGI') {
      return {
        label: 'RUGI',
        className: 'bg-[#1a1919] text-[#ffffff]',
      };
    }
    return {
      label: 'IMPAS',
      className: 'border border-[#0c0a08] bg-[#f4f2f0] text-[#0c0a08]',
    };
  }, [isZeroOccupied, tOut.status]);

  const activePresetId = useMemo(() => {
    const u = params.roomUpgrade;
    const match = RENOVATION_PRESETS.find(
      (p) =>
        p.renovationCostPerRoom === u.renovationCostPerRoom &&
        p.rateIncreasePerRoom === u.rateIncreasePerRoom &&
        p.extraMonthlyUtilityPerRoom === u.extraMonthlyUtilityPerRoom
    );
    return match ? match.id : null;
  }, [params.roomUpgrade]);

  const emergencyBadge = useMemo(() => {
    if (cOut.emergencyStatus === 'KURANG' || cOut.lowestCashBalance < 0) {
      return {
        label: `Kurang ${formatRp(Math.abs(cOut.lowestCashBalance))}`,
        className: 'bg-[#1a1919] text-[#ffffff]',
        isWarning: true,
      };
    }
    if (cOut.emergencyStatus === 'PAS_PASAN') {
      return {
        label: 'Pas-pasan',
        className: 'border border-[#0c0a08] bg-[#f4f2f0] text-[#0c0a08]',
        isWarning: true,
      };
    }
    return {
      label: 'Cukup',
      className: 'bg-[#e4f222] text-[#0c0a08]',
      isWarning: false,
    };
  }, [cOut.emergencyStatus, cOut.lowestCashBalance]);

  const crisisOccupiedRoomsCount = simResult.scenarios.cashStressTest.inputs.crisisOccupiedRooms;

  return (
    <div className="space-y-5 pb-24">
      {/* Header Ringkas Kalkulator Rencana */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6">
        <div className="flex items-start gap-3.5 text-left">
          <IconBadge icon={SlidersHorizontal} tone="analytics" size="md" />
          <div>
            <div className="ramp-caption flex items-center gap-1.5 text-[#6d6c6b]">
              <Lock strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
              <span>SIMULASI AMAN</span>
            </div>
            <h1 className="mt-0.5 text-[24px] leading-[1.17] text-[#0c0a08]">
              Kalkulator Rencana
            </h1>
            <p className="mt-1 text-[14px] text-[#6d6c6b]">
              Hitung-hitungan cepat tanpa mengubah laporan keuangan asli.
            </p>
          </div>
        </div>
      </section>

      {/* Strip 3 Sub-Tab Horizontal Bergaya Ramp */}
      <div
        role="tablist"
        aria-label="Pilih skenario Kalkulator Rencana"
        onKeyDown={handleTabKeyDown}
        className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-1.5 sm:inline-flex"
      >
        {SIMULATOR_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`sim-tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={isActive}
              aria-controls={`sim-panel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-3.5 text-[13px] transition-colors ${
                isActive
                  ? 'bg-[#e4f222] text-[#0c0a08]'
                  : 'text-[#6d6c6b] hover:bg-[#f4f2f0] hover:text-[#0c0a08]'
              }`}
            >
              <Icon
                strokeWidth={1.75}
                className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0c0a08]' : 'text-[#6d6c6b]'}`}
                aria-hidden="true"
              />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Peringatan Ramah bila Belum Ada Kamar Terdaftar */}
      {totalRooms === 0 && (
        <section className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5 text-left">
              <IconBadge icon={Plus} tone="property" size="md" />
              <div>
                <p className="ramp-caption text-[#6d6c6b]">BELUM ADA DATA KAMAR</p>
                <h2 className="mt-0.5 text-[18px] leading-[1.3] text-[#0c0a08]">
                  Tambahkan kamar dulu agar hitungan sesuai kondisi kos Anda
                </h2>
                <p className="mt-1 max-w-lg text-[13px] leading-[1.5] text-[#6d6c6b]">
                  Anda tetap bisa mencoba tab Balik Modal Renovasi, atau tambahkan kamar pertama
                  agar rata-rata tarif dan dana darurat terhitung otomatis.
                </p>
              </div>
            </div>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('operations', { openAddRoom: true })}
                className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-[6px] bg-[#e4f222] px-4 text-[13px] text-[#0c0a08] transition-colors hover:bg-[#d6e41c] sm:w-auto"
              >
                <Plus strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Kamar Pertama</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* ====================================================================
          TAB 1: NAIKKAN HARGA
         ==================================================================== */}
      {activeSubTab === 'price' && (
        <section
          id="sim-panel-price"
          role="tabpanel"
          aria-labelledby="sim-tab-price"
          className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4">
            <div className="flex items-start gap-3">
              <IconBadge icon={TrendingUp} tone="analytics" size="md" />
              <div>
                <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
                  Cek Rencana Naikkan Harga Sewa
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6d6c6b]">
                  Lihat apakah kenaikan harga sewa tetap menguntungkan meski sebagian kamar kosong.
                </p>
                <p className="mt-1 text-[12px] text-[#6d6c6b] tabular-nums">
                  Data aktif: {totalRooms} kamar
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center rounded-[6px] px-3 py-1.5 text-[11px] tracking-[0.018em] ${priceStatusBadge.className}`}
            >
              {priceStatusBadge.label}
            </span>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Panel Kontrol */}
            <div className="space-y-5 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 sm:p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-[#e5e7eb] pb-3">
                <span className="ramp-caption text-[#6d6c6b]">ATUR SKENARIO HARGA</span>
                <button
                  type="button"
                  onClick={handleResetPriceSliders}
                  disabled={isPriceAtDefault}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#8c8b89] bg-[#ffffff] px-3 text-[12px] text-[#0c0a08] transition-colors hover:border-[#0c0a08] hover:bg-[#f4f2f0] disabled:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
                  <label htmlFor="tariffNominalSlider" className="text-[#0c0a08]">
                    Ubah Harga Sewa / Bln
                  </label>
                  <span className="text-[#0c0a08] tabular-nums">
                    {tariffDeltaAmount > 0 ? '+' : ''}
                    {formatRp(tariffDeltaAmount)}
                  </span>
                </div>
                <input
                  id="tariffNominalSlider"
                  type="range"
                  min={-200000}
                  max={200000}
                  step={25000}
                  value={Math.max(-200000, Math.min(200000, tariffDeltaAmount))}
                  onChange={(e) =>
                    updateSection('tariffElasticity', 'tariffChangeAmount', Number(e.target.value))
                  }
                  className="kost-slider w-full"
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-[#6d6c6b] tabular-nums">
                  <span>-Rp 200 rb</span>
                  <span>Tetap (Rp 0)</span>
                  <span>+Rp 200 rb</span>
                </div>
                <p className="mt-1.5 text-[12px] text-[#6d6c6b] tabular-nums">
                  Rata-rata tarif baru:{' '}
                  <span className="text-[#0c0a08]">{formatRp(tOut.simulatedAverageRate)}/bln</span>
                </p>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
                  <label htmlFor="occupiedRoomsSlider" className="text-[#0c0a08]">
                    Perkiraan Kamar Terisi
                  </label>
                  <span className="text-[#0c0a08] tabular-nums">
                    {params.tariffElasticity.simulatedOccupiedRooms} dari {totalRooms} kamar
                  </span>
                </div>
                <input
                  id="occupiedRoomsSlider"
                  type="range"
                  min={0}
                  max={sliderMaxRooms}
                  step={1}
                  disabled={totalRooms === 0}
                  value={Math.min(params.tariffElasticity.simulatedOccupiedRooms, sliderMaxRooms)}
                  onChange={(e) =>
                    updateSection(
                      'tariffElasticity',
                      'simulatedOccupiedRooms',
                      Number(e.target.value)
                    )
                  }
                  className="kost-slider w-full disabled:opacity-50"
                />
                <div className="mt-1.5 flex justify-between text-[11px] text-[#6d6c6b] tabular-nums">
                  <span>0 kamar</span>
                  <span>{Math.round(totalRooms / 2)} kamar</span>
                  <span>{totalRooms} kamar</span>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
                  <label htmlFor="utilityIncreaseSlider" className="text-[#0c0a08]">
                    Perkiraan Naik Listrik &amp; Air
                  </label>
                  <span className="text-[#0c0a08] tabular-nums">
                    +{params.tariffElasticity.utilityIncreasePercent}%
                  </span>
                </div>
                <input
                  id="utilityIncreaseSlider"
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
                <div className="mt-1.5 flex justify-between text-[11px] text-[#6d6c6b] tabular-nums">
                  <span>0%</span>
                  <span>+25%</span>
                  <span>+50%</span>
                </div>
              </div>

              {/* Narasi Hasil Sehari-hari */}
              <div
                className={`rounded-[10px] border p-3.5 text-[13px] leading-[1.5] ${
                  isZeroOccupied || tOut.status === 'RUGI'
                    ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                    : 'border-[#e5e7eb] bg-[#ffffff] text-[#0c0a08]'
                }`}
              >
                {tOut.advisoryNote}
              </div>
            </div>

            {/* Ringkasan Angka & Grafik 2 Garis */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4">
                  <span className="block text-[12px] text-[#6d6c6b]">Perkiraan Pemasukan/Bln</span>
                  <p className="mt-1 text-[18px] leading-[1.25] text-[#0c0a08] tabular-nums">
                    {formatRp(tOut.simulatedMonthlyRevenue)}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#0c0a08] bg-[#ffffff] p-4">
                  <span className="block text-[12px] text-[#6d6c6b]">Sisa Bersih / Bln</span>
                  <p className="mt-1 text-[18px] leading-[1.25] text-[#0c0a08] tabular-nums">
                    {formatRp(tOut.simulatedOperatingProfit, true)}
                  </p>
                </div>

                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4">
                  <span className="block text-[12px] text-[#6d6c6b]">Minimal Kamar Balik Biaya</span>
                  <p className="mt-1 text-[18px] leading-[1.25] text-[#0c0a08] tabular-nums">
                    {totalRooms > 0 && hasOperatingCostData && tOut.breakEvenRoomsMin != null
                      ? `${tOut.breakEvenRoomsMin} kamar`
                      : '-'}
                  </p>
                </div>
              </div>

              {/* Grafik Perbandingan 2 Garis atau Empty State Rapi */}
              {totalRooms === 0 ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#8c8b89] bg-[#f4f2f0] p-6 text-center">
                  <p className="text-[14px] text-[#0c0a08]">Grafik perbandingan belum tersedia</p>
                  <p className="mt-1 max-w-md text-[12px] leading-[1.5] text-[#6d6c6b]">
                    Tambahkan kamar kos terlebih dahulu untuk melihat garis perbandingan Pemasukan
                    dan Total Biaya.
                  </p>
                </div>
              ) : !hasOperatingCostData ? (
                <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#8c8b89] bg-[#f4f2f0] p-6 text-center">
                  <p className="text-[14px] text-[#0c0a08]">Data biaya bulanan belum tercatat</p>
                  <p className="mt-1 max-w-md text-[12px] leading-[1.5] text-[#6d6c6b]">
                    Total biaya operasional kos saat ini Rp 0, sehingga garis perbandingan Total
                    Biaya belum muncul. Catat pengeluaran listrik atau operasional di menu
                    Operasional &amp; Kamar agar grafik perbandingan tampil lengkap.
                  </p>
                </div>
              ) : (
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                    <span className="text-[#0c0a08]">Perbandingan Pemasukan vs Total Biaya</span>
                    <div className="flex items-center gap-4 text-[11px] text-[#6d6c6b]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-0.5 w-4 bg-[#0c0a08]" aria-hidden="true" />
                        Pemasukan
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#6d6c6b]"
                          aria-hidden="true"
                        />
                        Total Biaya
                      </span>
                    </div>
                  </div>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={tCurve} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                        <XAxis
                          dataKey="occupiedRooms"
                          tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                          tickFormatter={(v) => `${v} kmr`}
                        />
                        <YAxis
                          width={52}
                          tickFormatter={formatCompactIdrAxis}
                          tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                        />
                        <Tooltip
                          formatter={(val, name) => [
                            formatRp(val),
                            name === 'revenue' ? 'Pemasukan' : 'Total Biaya',
                          ]}
                          labelFormatter={(l) => `${l} kamar terisi`}
                        />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          stroke="#0c0a08"
                          strokeWidth={2.5}
                          dot={{ r: 3, fill: '#e4f222', stroke: '#0c0a08' }}
                          name="revenue"
                        />
                        <Line
                          type="monotone"
                          dataKey="operatingCost"
                          stroke="#6d6c6b"
                          strokeWidth={2}
                          strokeDasharray="6 4"
                          dot={false}
                          name="operatingCost"
                        />
                        {tOut.breakEvenRoomsMin != null &&
                          tOut.breakEvenRoomsMin <= totalRooms && (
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
              )}

              <p className="text-[11px] leading-[1.5] text-[#6d6c6b]">
                Catatan istilah: simulasi ini menghitung Elastisitas Tarif dan Break-Even Occupancy
                (minimal jumlah kamar terisi agar pemasukan menutup biaya tetap bulanan).
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ====================================================================
          TAB 2: BALIK MODAL RENOVASI
         ==================================================================== */}
      {activeSubTab === 'renovation' && (
        <section
          id="sim-panel-renovation"
          role="tabpanel"
          aria-labelledby="sim-tab-renovation"
          className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4">
            <div className="flex items-start gap-3">
              <IconBadge icon={Hammer} tone="sage" size="md" />
              <div>
                <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
                  Hitung Balik Modal Renovasi Kamar
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6d6c6b]">
                  Pilih contoh renovasi atau isi nominal sendiri untuk melihat kapan modal kembali.
                </p>
              </div>
            </div>
          </div>

          {/* Preset Cepat (6 Kartu Ringkas) */}
          <div className="mt-4">
            <span className="ramp-caption mb-2 block text-[#6d6c6b]">PILIH CONTOH CEPAT</span>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {RENOVATION_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyRenovationPreset(preset)}
                    className={`flex min-h-[44px] flex-col items-start justify-center rounded-[6px] border px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0c0a08] bg-[#0c0a08] text-[#ffffff]'
                        : 'border-[#8c8b89] bg-[#ffffff] text-[#0c0a08] hover:border-[#0c0a08] hover:bg-[#f4f2f0]'
                    }`}
                  >
                    <span className="text-[13px] leading-[1.3]">{preset.label}</span>
                    <span
                      className={`mt-0.5 text-[11px] leading-[1.35] tabular-nums ${
                        isSelected ? 'text-[#d4d3d1]' : 'text-[#6d6c6b]'
                      }`}
                    >
                      {preset.costShort} · {preset.gainShort}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Form Input Berformat Rupiah */}
            <div className="grid grid-cols-1 gap-4 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 sm:grid-cols-2 sm:p-5 lg:col-span-7">
              <div>
                <label
                  htmlFor="upgradeRoomCountInput"
                  className="mb-1.5 block text-[12px] text-[#0c0a08]"
                >
                  Jumlah Kamar Direnovasi
                </label>
                <input
                  id="upgradeRoomCountInput"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={params.roomUpgrade.upgradeRoomCount}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                    const maxCap = totalRooms > 0 ? totalRooms : 100;
                    const parsed = digits === '' ? 0 : Math.min(maxCap, Number(digits));
                    updateSection('roomUpgrade', 'upgradeRoomCount', parsed);
                  }}
                  className="min-h-[44px] w-full rounded-[10px] border border-[#8c8b89] bg-[#ffffff] px-3.5 py-2 text-right text-[14px] text-[#0c0a08] tabular-nums focus:border-[#0c0a08]"
                />
                {totalRooms > 0 && (
                  <p className="mt-1 text-[11px] text-[#6d6c6b] tabular-nums">
                    Maksimal {totalRooms} kamar sesuai data kos
                  </p>
                )}
              </div>

              <RupiahField
                id="renovationCostInput"
                label="Biaya Renovasi / Kamar"
                value={params.roomUpgrade.renovationCostPerRoom}
                onChange={(val) => updateSection('roomUpgrade', 'renovationCostPerRoom', val)}
              />

              <RupiahField
                id="rateIncreaseInput"
                label="Kenaikan Harga Sewa / Bln"
                value={params.roomUpgrade.rateIncreasePerRoom}
                onChange={(val) => updateSection('roomUpgrade', 'rateIncreasePerRoom', val)}
              />

              <RupiahField
                id="extraUtilityInput"
                label="Tambahan Listrik & Air / Bln"
                value={params.roomUpgrade.extraMonthlyUtilityPerRoom}
                onChange={(val) => updateSection('roomUpgrade', 'extraMonthlyUtilityPerRoom', val)}
              />
            </div>

            {/* Ringkasan Hasil Balik Modal */}
            <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
              {/* Kartu Fokus Utama: Waktu Balik Modal */}
              <div className="rounded-[12px] border border-[#0c0a08] bg-[#ffffff] p-5">
                <span className="ramp-caption block text-[#6d6c6b]">PERKIRAAN BALIK MODAL</span>
                <p className="mt-1 text-[22px] leading-[1.25] text-[#0c0a08] tabular-nums">
                  {formatPaybackHuman(uOut.paybackPeriodMonths)}
                </p>
                <p className="mt-1.5 text-[12px] text-[#6d6c6b] tabular-nums">
                  ROI Tahunan:{' '}
                  <span className="text-[#0c0a08]">
                    {formatDecimalId(uOut.annualRoiPercent, 1)}%/tahun
                  </span>
                  {uOut.paybackPeriodMonths > 0
                    ? ` · Sekitar ${formatDecimalId(uOut.paybackPeriodMonths, 1)} bulan`
                    : ''}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5">
                  <span className="block text-[12px] text-[#6d6c6b]">Total Biaya Renovasi</span>
                  <p className="mt-1 text-[16px] text-[#0c0a08]">
                    {formatRp(uOut.totalInvestment)}
                  </p>
                </div>
                <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-3.5">
                  <span className="block text-[12px] text-[#6d6c6b]">Tambahan Untung/Bln</span>
                  <p className="mt-1 text-[16px] text-[#0c0a08]">
                    {formatRp(uOut.additionalMonthlyNetProfit, true)}
                  </p>
                </div>
              </div>

              <div
                className={`rounded-[10px] border p-3.5 text-[13px] leading-[1.5] ${
                  uOut.feasibility === 'NOT_FEASIBLE'
                    ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                    : 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]'
                }`}
              >
                {uOut.feasibility === 'NO_INVESTMENT'
                  ? 'Masukkan minimal 1 kamar dan biaya renovasi untuk menghitung waktu balik modal.'
                  : uOut.feasibility === 'NOT_FEASIBLE'
                  ? 'Tambahan biaya listrik dan air menyamai atau melebihi kenaikan harga sewa, sehingga modal renovasi tidak akan kembali.'
                  : uOut.feasibility === 'HIGHLY_FEASIBLE'
                  ? `Rencana ini cepat balik modal (${formatPaybackHuman(
                      uOut.paybackPeriodMonths
                    )}) dengan tambahan untung bersih ${formatRp(
                      uOut.additionalMonthlyNetProfit
                    )}/bulan.`
                  : uOut.feasibility === 'MODERATE'
                  ? `Cukup wajar (${formatPaybackHuman(
                      uOut.paybackPeriodMonths
                    )}). Pastikan kamar hasil renovasi tetap diminati penghuni.`
                  : `Waktu balik modal cukup panjang (${formatPaybackHuman(
                      uOut.paybackPeriodMonths
                    )}). Coba tekan biaya renovasi atau sesuaikan kenaikan harga sewa.`}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ====================================================================
          TAB 3: DANA DARURAT
         ==================================================================== */}
      {activeSubTab === 'emergency' && (
        <section
          id="sim-panel-emergency"
          role="tabpanel"
          aria-labelledby="sim-tab-emergency"
          className="rounded-[16px] border border-[#e5e7eb] bg-[#ffffff] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e5e7eb] pb-4">
            <div className="flex items-start gap-3">
              <IconBadge
                icon={emergencyBadge.isWarning ? AlertTriangle : CheckCircle2}
                tone={cOut.lowestCashBalance < 0 ? 'danger' : 'finance'}
                size="md"
                ping={cOut.lowestCashBalance < 0}
              />
              <div>
                <h2 className="text-[20px] leading-[1.3] text-[#0c0a08]">
                  Cek Kesiapan Dana Darurat 6 Bulan
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6d6c6b]">
                  Cek apakah uang kas cukup jika musim libur (kamar terisi separuh) dan ada
                  pengeluaran mendadak.
                </p>
                <p className="mt-1 text-[12px] text-[#6d6c6b] tabular-nums">
                  Saldo kas saat ini: {formatRp(cOut.startingCashBalance)}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center rounded-[6px] px-3 py-1.5 text-[12px] tabular-nums ${emergencyBadge.className}`}
            >
              Status Kas: {emergencyBadge.label}
            </span>
          </div>

          <div className="mt-5 grid gap-4 rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
                <label htmlFor="crisisOccupancySlider" className="text-[#0c0a08]">
                  Kamar Terisi Saat Musim Sepi
                </label>
                <span className="text-[#0c0a08] tabular-nums">
                  {params.cashStressTest.crisisOccupancyRate}% ({crisisOccupiedRoomsCount}/
                  {totalRooms} kamar)
                </span>
              </div>
              <input
                id="crisisOccupancySlider"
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
              <div className="mt-1.5 flex justify-between text-[11px] text-[#6d6c6b] tabular-nums">
                <span>0% (Kosong)</span>
                <span>50% (Separuh)</span>
                <span>100% (Penuh)</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[13px]">
                <label htmlFor="unexpectedCapexSlider" className="text-[#0c0a08]">
                  Pengeluaran Mendadak (Bulan ke-2)
                </label>
                <span className="text-[#0c0a08] tabular-nums">
                  {formatRp(params.cashStressTest.unexpectedCapex)}
                </span>
              </div>
              <input
                id="unexpectedCapexSlider"
                type="range"
                min={0}
                max={25000000}
                step={500000}
                value={params.cashStressTest.unexpectedCapex}
                onChange={(e) =>
                  updateSection('cashStressTest', 'unexpectedCapex', Number(e.target.value))
                }
                className="kost-slider w-full"
              />
              <div className="mt-1.5 flex justify-between text-[11px] text-[#6d6c6b] tabular-nums">
                <span>Rp 0</span>
                <span>Rp 12,5 jt</span>
                <span>Rp 25 jt</span>
              </div>
            </div>
          </div>

          {/* 3 Ringkasan Saldo */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3 tabular-nums">
            <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4">
              <span className="block text-[12px] text-[#6d6c6b]">Uang Kas Saat Ini</span>
              <p className="mt-1 text-[18px] text-[#0c0a08]">
                {formatRp(cOut.startingCashBalance)}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#0c0a08] bg-[#ffffff] p-4">
              <span className="block text-[12px] text-[#6d6c6b]">
                Titik Terendah (Bulan ke-{cOut.lowestCashMonth ?? 1})
              </span>
              <p className="mt-1 text-[18px] text-[#0c0a08]">
                {formatRp(cOut.lowestCashBalance)}
              </p>
            </div>
            <div className="rounded-[12px] border border-[#e5e7eb] bg-[#f4f2f0] p-4">
              <span className="block text-[12px] text-[#6d6c6b]">Perkiraan Kas Bulan ke-6</span>
              <p className="mt-1 text-[18px] text-[#0c0a08]">
                {formatRp(cOut.endingCashAfterPeriod)}
              </p>
            </div>
          </div>

          {/* Grafik Proyeksi Saldo Kas 6 Bulan */}
          <div className="mt-4 rounded-[12px] border border-[#e5e7eb] bg-[#ffffff] p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-[#0c0a08]">Perkiraan Saldo Uang Kas 6 Bulan ke Depan</span>
              <span className="text-[11px] text-[#6d6c6b] tabular-nums">
                Pengeluaran rutin: {formatRp(cOut.monthlyRecurringOutflow)}/bln
              </span>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={cProj} margin={{ top: 8, right: 14, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                  />
                  <YAxis
                    width={56}
                    tickFormatter={formatCompactIdrAxis}
                    tick={{ fontSize: 11, fontFamily: 'Inter', fill: '#6d6c6b' }}
                  />
                  <Tooltip formatter={(val) => [formatRp(val), 'Perkiraan Saldo Kas']} />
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
          </div>

          {/* Narasi Bawah yang 100% Konsisten dengan Titik Terendah Grafik */}
          <div
            className={`mt-4 rounded-[10px] border p-3.5 text-[13px] leading-[1.5] ${
              cOut.lowestCashBalance < 0
                ? 'border-[#0c0a08] bg-[#1a1919] text-[#ffffff]'
                : 'border-[#e5e7eb] bg-[#f4f2f0] text-[#0c0a08]'
            }`}
          >
            {cOut.advisoryNote}
          </div>
        </section>
      )}
    </div>
  );
}
